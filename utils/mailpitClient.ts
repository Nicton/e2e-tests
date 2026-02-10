export type MailpitAddress = { Name: string; Address: string };

export type MailpitMessageSummary = {
  ID: string;
  MessageID: string;
  Read: boolean;
  From: MailpitAddress;
  To: MailpitAddress[];
  Cc: MailpitAddress[] | null;
  Bcc: MailpitAddress[] | null;
  ReplyTo: MailpitAddress[];
  Subject: string;
  Created: string; // ISO
  Username: string;
  Tags: string[];
  Size: number;
  Attachments: number;
  Snippet: string;
};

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

export type MailpitMessageDetails = {
  ID: string;
  MessageID: string;
  From: MailpitAddress;
  To: MailpitAddress[];
  Cc: MailpitAddress[];
  Bcc: MailpitAddress[];
  ReplyTo: MailpitAddress[];
  ReturnPath: string;
  Subject: string;
  Date: string; // ISO
  Tags: string[];
  Username: string;
  Text: string;
  HTML: string;
  Size: number;
  Inline: unknown[];
  Attachments: unknown[];
};

export type GetLatestEmailOptions = {
  subjectIncludes?: string;
  fromAddress?: string;
  unreadOnly?: boolean;
  tagsAny?: string[];
  prefer?: "text" | "html";
};

export type WaitForEmailOptions = GetLatestEmailOptions & {
  timeoutMs?: number;
  pollIntervalMs?: number;
  limit?: number;
};

export class MailpitClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;

  constructor(params?: { baseUrl?: string; headers?: Record<string, string> }) {
    this.baseUrl = (params?.baseUrl ?? "http://65.108.33.53:8025").replace(/\/+$/, "");
    this.defaultHeaders = {
      accept: "application/json, text/plain, */*",
      ...(params?.headers ?? {}),
    };
  }

  async listMessages(params?: { limit?: number; start?: number }, timeoutMs = 15_000): Promise<MailpitListResponse> {
    const limit = params?.limit ?? 50;
    const start = params?.start ?? 0;
    const url = `${this.baseUrl}/api/v1/messages?limit=${encodeURIComponent(limit)}&start=${encodeURIComponent(start)}`;
    return this.requestJson<MailpitListResponse>(url, { method: "GET" }, timeoutMs);
  }

  async getMessage(id: string, timeoutMs = 15_000): Promise<MailpitMessageDetails> {
    const url = `${this.baseUrl}/api/v1/message/${encodeURIComponent(id)}`;
    return this.requestJson<MailpitMessageDetails>(url, { method: "GET" }, timeoutMs);
  }

  /**
   * Находит самый свежий message-summary для конкретного email (по полю To[].Address).
   * Возвращает summary (без Text/HTML). Для контента вызови getMessage(summary.ID).
   */
  async findLatestMessageTo(
    toEmail: string,
    options?: Omit<GetLatestEmailOptions, "prefer"> & { limit?: number },
    timeoutMs = 15_000
  ): Promise<MailpitMessageSummary | null> {
    const limit = options?.limit ?? 50;
    const list = await this.listMessages({ limit }, timeoutMs);

    const normalizedTo = toEmail.trim().toLowerCase();

    const filtered = list.messages
      .filter((m) => m.To?.some((x) => (x.Address ?? "").toLowerCase() === normalizedTo))
      .filter((m) => (options?.unreadOnly ? m.Read === false : true))
      .filter((m) =>
        options?.fromAddress ? (m.From?.Address ?? "").toLowerCase() === options.fromAddress.toLowerCase() : true
      )
      .filter((m) => (options?.subjectIncludes ? (m.Subject ?? "").includes(options.subjectIncludes) : true))
      .filter((m) =>
        options?.tagsAny && options.tagsAny.length > 0
          ? (m.Tags ?? []).some((t) => options.tagsAny!.includes(t))
          : true
      )
      .sort((a, b) => Date.parse(b.Created) - Date.parse(a.Created));

    return filtered[0] ?? null;
  }

  /**
   * Возвращает полный message (с Text/HTML) для самого свежего письма на указанный email.
   */
  async getLatestEmailTo(toEmail: string, options?: GetLatestEmailOptions): Promise<MailpitMessageDetails | null> {
    const summary = await this.findLatestMessageTo(toEmail, options);
    if (!summary) return null;
    return this.getMessage(summary.ID);
  }

  /**
   * Короткий метод под твой кейс: “по имейлу получить содержимое письма”.
   * prefer="text" по умолчанию; если текста нет — отдаст HTML.
   */
  async getLatestEmailContentTo(toEmail: string, options?: GetLatestEmailOptions): Promise<{
    subject: string;
    date: string;
    text: string;
    html: string;
    content: string;
    messageId: string;
    id: string;
  } | null> {
    const msg = await this.getLatestEmailTo(toEmail, options);
    if (!msg) return null;

    const prefer = options?.prefer ?? "text";
    const text = msg.Text ?? "";
    const html = msg.HTML ?? "";
    const content = (prefer === "text" ? text : html) || (text || html);

    return {
      subject: msg.Subject ?? "",
      date: msg.Date,
      text,
      html,
      content,
      messageId: msg.MessageID,
      id: msg.ID,
    };
  }

  /**
   * Поллинг до появления письма (частый сценарий для E2E).
   */
  async waitForLatestEmailTo(toEmail: string, options?: WaitForEmailOptions): Promise<MailpitMessageDetails> {
    const timeoutMs = options?.timeoutMs ?? 30_000;
    const pollIntervalMs = options?.pollIntervalMs ?? 1_250;
    const limit = options?.limit ?? 50;

    const startedAt = Date.now();
    let lastError: unknown;

    while (Date.now() - startedAt < timeoutMs) {
      try {
        const summary = await this.findLatestMessageTo(
          toEmail,
          {
            subjectIncludes: options?.subjectIncludes,
            fromAddress: options?.fromAddress,
            unreadOnly: options?.unreadOnly,
            tagsAny: options?.tagsAny,
            limit,
          },
          Math.min(10_000, timeoutMs)
        );

        if (summary) {
          return await this.getMessage(summary.ID, Math.min(10_000, timeoutMs));
        }
      } catch (e) {
        lastError = e;
      }

      await new Promise((r) => setTimeout(r, pollIntervalMs));
    }

    throw new Error(
      `Mailpit: email to "${toEmail}" not found within ${timeoutMs}ms.${lastError ? ` Last error: ${String(lastError)}` : ""}`
    );
  }

  /**
   * Утилита: достать 6-значный verification code из Text/HTML (если он есть).
   */
  static extractFirst6DigitCode(input: string): string | null {
    const m = input.match(/\b(\d{6})\b/);
    return m?.[1] ?? null;
  }

  // ----------------- internal -----------------

  private async requestJson<T>(url: string, init: RequestInit, timeoutMs: number): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(url, {
        ...init,
        headers: { ...this.defaultHeaders, ...(init.headers ?? {}) },
        signal: controller.signal,
      });

      if (!res.ok) {
        const body = await safeReadText(res);
        throw new Error(`Mailpit HTTP ${res.status} ${res.statusText} for ${url}. Body: ${body}`);
      }

      return (await res.json()) as T;
    } finally {
      clearTimeout(timer);
    }
  }
}

async function safeReadText(res: Response): Promise<string> {
  try {
    return await res.text();
  } catch {
    return "(failed to read response body)";
  }
}
