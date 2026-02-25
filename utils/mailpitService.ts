import { expect } from '@playwright/test';

export type MailpitAddress = { Name?: string; Address?: string };

export type MailpitMessageSummary = {
  ID: string;
  MessageID?: string;
  Read?: boolean;
  From?: MailpitAddress;
  To?: MailpitAddress[];
  Cc?: MailpitAddress[] | null;
  Bcc?: MailpitAddress[] | null;
  ReplyTo?: MailpitAddress[] | null;
  Subject?: string;
  Created?: string;
  Username?: string;
  Tags?: string[];
  Size?: number;
  Attachments?: number;
  Snippet?: string;
};

export type MailpitMessagePart = {
  PartID: string;
  FileName?: string;
  ContentType?: string;
  ContentID?: string;
  Size?: number;
};

export type MailpitMessageDetails = {
  ID: string;
  MessageID?: string;
  From?: MailpitAddress;
  To?: MailpitAddress[];
  Cc?: MailpitAddress[];
  Bcc?: MailpitAddress[];
  ReplyTo?: MailpitAddress[];
  ReturnPath?: string;
  Subject?: string;
  Date?: string;
  Tags?: string[];
  Username?: string;
  Text?: string;
  HTML?: string;
  Size?: number;
  Inline?: MailpitMessagePart[];
  Attachments?: MailpitMessagePart[];
};

export type MailpitHeaders = Record<string, string[]>;

export type MailpitListResponse = {
  total: number;
  unread: number;
  count: number;
  messages_count: number;
  messages_unread: number;
  start: number;
  tags: string[];
  messages: MailpitMessageSummary[];
};

export type MailSearchCriteria = {
  to?: string;
  from?: string;
  subjectIncludes?: string;
  environment?: string; // e.g. alpha/bravo -> checks [alpha] in subject or header values
  headerContains?: string; // substring in key/value of headers
  unreadOnly?: boolean;
  tagsAny?: string[];
};

export type WaitForMailOptions = MailSearchCriteria & {
  timeoutMs?: number;
  pollIntervalMs?: number;
  listLimit?: number;
};

export type ResolvedMail = {
  summary: MailpitMessageSummary;
  message: MailpitMessageDetails;
  headers: MailpitHeaders;
  text: string;
  html: string;
  content: string;
  attachments: MailpitMessagePart[];
  inline: MailpitMessagePart[];
};

export type DownloadAttachmentOptions = {
  as?: 'arrayBuffer' | 'text' | 'base64';
  timeoutMs?: number;
};

function normalize(s?: string): string {
  return (s ?? '').trim().toLowerCase();
}

function toRegExp(input: RegExp | string, flags?: string): RegExp {
  if (input instanceof RegExp) return input;
  return new RegExp(input, flags);
}

export class MailpitService {
  readonly baseUrl: string;
  readonly defaultHeaders: Record<string, string>;

  constructor(params?: { baseUrl?: string; headers?: Record<string, string> }) {
    this.baseUrl = (params?.baseUrl ?? process.env.MAILPIT_BASE_URL ?? 'http://65.108.33.53:8025').replace(/\/+$/, '');
    this.defaultHeaders = {
      accept: 'application/json, text/plain, */*',
      ...(params?.headers ?? {}),
    };
  }

  async listMessages(params?: { limit?: number; start?: number }, timeoutMs = 15_000): Promise<MailpitListResponse> {
    const limit = params?.limit ?? 50;
    const start = params?.start ?? 0;
    const url = `${this.baseUrl}/api/v1/messages?limit=${encodeURIComponent(limit)}&start=${encodeURIComponent(start)}`;
    return this.requestJson<MailpitListResponse>(url, { method: 'GET' }, timeoutMs);
  }

  async getMessage(id: string, timeoutMs = 15_000): Promise<MailpitMessageDetails> {
    const url = `${this.baseUrl}/api/v1/message/${encodeURIComponent(id)}`;
    return this.requestJson<MailpitMessageDetails>(url, { method: 'GET' }, timeoutMs);
  }

  async getMessageHeaders(id: string, timeoutMs = 15_000): Promise<MailpitHeaders> {
    const url = `${this.baseUrl}/api/v1/message/${encodeURIComponent(id)}/headers`;
    return this.requestJson<MailpitHeaders>(url, { method: 'GET' }, timeoutMs);
  }

  async getMessageRaw(id: string, timeoutMs = 20_000): Promise<string> {
    const url = `${this.baseUrl}/api/v1/message/${encodeURIComponent(id)}/raw`;
    return this.requestText(url, { method: 'GET' }, timeoutMs);
  }

  attachmentUrl(messageId: string, partId: string): string {
    return `${this.baseUrl}/api/v1/message/${encodeURIComponent(messageId)}/part/${encodeURIComponent(partId)}`;
  }

  attachmentThumbUrl(messageId: string, partId: string): string {
    return `${this.baseUrl}/api/v1/message/${encodeURIComponent(messageId)}/part/${encodeURIComponent(partId)}/thumb`;
  }

  async downloadAttachment(
    messageId: string,
    partId: string,
    options?: DownloadAttachmentOptions,
  ): Promise<ArrayBuffer | string> {
    const as = options?.as ?? 'arrayBuffer';
    const timeoutMs = options?.timeoutMs ?? 20_000;
    const url = this.attachmentUrl(messageId, partId);

    const res = await this.request(url, { method: 'GET' }, timeoutMs);

    if (as === 'arrayBuffer') return await res.arrayBuffer();

    if (as === 'text') {
      return await res.text();
    }

    const ab = await res.arrayBuffer();
    const uint = new Uint8Array(ab);
    const chunkSize = 0x8000;
    let binary = '';
    for (let i = 0; i < uint.length; i += chunkSize) {
      const chunk = uint.subarray(i, i + chunkSize);
      binary += String.fromCharCode(...chunk);
    }
    return Buffer.from(binary, 'binary').toString('base64');
  }

  async findLatestMessage(criteria: MailSearchCriteria, options?: { listLimit?: number; timeoutMs?: number }): Promise<MailpitMessageSummary | null> {
    const listLimit = options?.listLimit ?? 100;
    const timeoutMs = options?.timeoutMs ?? 15_000;

    const list = await this.listMessages({ limit: listLimit }, timeoutMs);
    const candidates = [...list.messages].sort(
      (a, b) => Date.parse(b.Created ?? '') - Date.parse(a.Created ?? ''),
    );

    for (const message of candidates) {
      if (!this.quickMatchSummary(message, criteria)) continue;

      if (criteria.headerContains || criteria.environment) {
        const headers = await this.getMessageHeaders(message.ID, timeoutMs);
        if (!this.matchHeaders(headers, criteria)) continue;
      }

      return message;
    }

    return null;
  }

  async waitForLatestMessage(criteria: WaitForMailOptions): Promise<ResolvedMail> {
    const timeoutMs = criteria.timeoutMs ?? 60_000;
    const pollIntervalMs = criteria.pollIntervalMs ?? 1_200;
    const listLimit = criteria.listLimit ?? 100;

    const startedAt = Date.now();
    let lastError: unknown;

    while (Date.now() - startedAt < timeoutMs) {
      try {
        const summary = await this.findLatestMessage(criteria, { listLimit, timeoutMs: Math.min(timeoutMs, 15_000) });
        if (summary) {
          return this.resolveMail(summary.ID);
        }
      } catch (error) {
        lastError = error;
      }

      await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
    }

    throw new Error(
      `Mailpit: message not found within ${timeoutMs}ms for criteria=${JSON.stringify(criteria)}${lastError ? `; lastError=${String(lastError)}` : ''}`,
    );
  }

  async resolveMail(messageId: string): Promise<ResolvedMail> {
    const [message, headers] = await Promise.all([
      this.getMessage(messageId),
      this.getMessageHeaders(messageId),
    ]);

    const summary: MailpitMessageSummary = {
      ID: message.ID,
      MessageID: message.MessageID,
      From: message.From,
      To: message.To,
      Cc: message.Cc,
      Bcc: message.Bcc,
      ReplyTo: message.ReplyTo,
      Subject: message.Subject,
      Created: message.Date,
      Username: message.Username,
      Tags: message.Tags,
      Size: message.Size,
      Attachments: message.Attachments?.length ?? 0,
      Snippet: undefined,
    };

    const text = message.Text ?? '';
    const html = message.HTML ?? '';

    return {
      summary,
      message,
      headers,
      text,
      html,
      content: text || html,
      attachments: message.Attachments ?? [],
      inline: message.Inline ?? [],
    };
  }

  extractByRegex(input: string, pattern: RegExp | string, group = 1, flags?: string): string | null {
    const re = toRegExp(pattern, flags);
    const match = input.match(re);
    if (!match) return null;

    if (group === 0) return match[0] ?? null;
    return match[group] ?? null;
  }

  extractAuthCode6(input: string): string | null {
    return this.extractByRegex(input, /\b(\d{6})\b/);
  }

  extractFirstUrl(input: string): string | null {
    return this.extractByRegex(input, /(https?:\/\/[^\s"'<>]+)/, 1, 'i');
  }

  extractResetPasswordUrl(input: string): string | null {
    // Generic password reset/recovery link catcher
    return (
      this.extractByRegex(input, /(https?:\/\/[^\s"'<>]*(?:reset|recover|restore|password)[^\s"'<>]*)/, 1, 'i') ??
      this.extractFirstUrl(input)
    );
  }

  // Playwright-friendly helpers
  async expectAuthCode6(criteria: WaitForMailOptions): Promise<string> {
    const mail = await this.waitForLatestMessage(criteria);
    const code = this.extractAuthCode6(`${mail.text}\n${mail.html}`);
    expect(code, 'Expected 6-digit auth code in mail content').toBeTruthy();
    return code as string;
  }

  async expectResetLink(criteria: WaitForMailOptions): Promise<string> {
    const mail = await this.waitForLatestMessage(criteria);
    const url = this.extractResetPasswordUrl(`${mail.text}\n${mail.html}`);
    expect(url, 'Expected reset-password URL in mail content').toBeTruthy();
    return url as string;
  }

  private quickMatchSummary(message: MailpitMessageSummary, criteria: MailSearchCriteria): boolean {
    if (criteria.unreadOnly && message.Read) return false;

    if (criteria.to) {
      const target = normalize(criteria.to);
      const found = (message.To ?? []).some((x) => normalize(x.Address) === target);
      if (!found) return false;
    }

    if (criteria.from && normalize(message.From?.Address) !== normalize(criteria.from)) return false;

    if (criteria.subjectIncludes) {
      const subject = message.Subject ?? '';
      if (!normalize(subject).includes(normalize(criteria.subjectIncludes))) return false;
    }

    if (criteria.environment) {
      const env = normalize(criteria.environment);
      const subject = normalize(message.Subject);
      // Typical format in Sociala emails: [alpha], [delta], etc.
      if (!subject.includes(`[${env}]`) && !subject.includes(`${env}`)) return false;
    }

    if (criteria.tagsAny && criteria.tagsAny.length > 0) {
      const tags = (message.Tags ?? []).map((x) => normalize(x));
      const wanted = criteria.tagsAny.map((x) => normalize(x));
      if (!wanted.some((x) => tags.includes(x))) return false;
    }

    return true;
  }

  private matchHeaders(headers: MailpitHeaders, criteria: MailSearchCriteria): boolean {
    const entries = Object.entries(headers);

    if (criteria.environment) {
      const env = normalize(criteria.environment);
      const hasEnv = entries.some(([k, vals]) => {
        const hay = `${k} ${(vals ?? []).join(' ')}`.toLowerCase();
        return hay.includes(`[${env}]`) || hay.includes(env);
      });
      if (!hasEnv) return false;
    }

    if (criteria.headerContains) {
      const needle = normalize(criteria.headerContains);
      const found = entries.some(([k, vals]) => `${k} ${(vals ?? []).join(' ')}`.toLowerCase().includes(needle));
      if (!found) return false;
    }

    return true;
  }

  private async request(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(url, {
        ...init,
        headers: {
          ...this.defaultHeaders,
          ...(init.headers ?? {}),
        },
        signal: controller.signal,
      });

      if (!res.ok) {
        const body = await safeReadText(res);
        throw new Error(`Mailpit HTTP ${res.status} ${res.statusText} for ${url}. Body: ${body}`);
      }

      return res;
    } finally {
      clearTimeout(timer);
    }
  }

  private async requestJson<T>(url: string, init: RequestInit, timeoutMs: number): Promise<T> {
    const res = await this.request(url, init, timeoutMs);
    return (await res.json()) as T;
  }

  private async requestText(url: string, init: RequestInit, timeoutMs: number): Promise<string> {
    const res = await this.request(url, init, timeoutMs);
    return await res.text();
  }
}

export class MailpitPlaywright {
  constructor(private readonly mailpit: MailpitService) {}

  async waitMail(criteria: WaitForMailOptions): Promise<ResolvedMail> {
    return this.mailpit.waitForLatestMessage(criteria);
  }

  async getAuthCode6(criteria: WaitForMailOptions): Promise<string> {
    return this.mailpit.expectAuthCode6(criteria);
  }

  async getResetUrl(criteria: WaitForMailOptions): Promise<string> {
    return this.mailpit.expectResetLink(criteria);
  }

  extract(input: string, pattern: RegExp | string, group = 1, flags?: string): string | null {
    return this.mailpit.extractByRegex(input, pattern, group, flags);
  }
}

async function safeReadText(res: Response): Promise<string> {
  try {
    return await res.text();
  } catch {
    return '(failed to read response body)';
  }
}
