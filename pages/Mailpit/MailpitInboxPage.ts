// pages/mailpit/MailpitInboxPage.ts
import { Page, Locator } from "@playwright/test";

export type MailpitMessageCriteria = {
  to?: string;                 // точное совпадение email
  from?: string;               // точное совпадение email
  subjectIncludes?: string;    // подстрока в subject
  tag?: string;                // наличие тега (badge)
  unreadOnly?: boolean;        // только непрочитанные
};

export type MailpitMessageSummary = {
  id: string;
  href: string;
  from?: string;
  to?: string;
  subject?: string;
  snippet?: string;
  tags: string[];
  isRead?: boolean;
};

function norm(s: string): string {
  return s.trim().toLowerCase();
}

function parsePrefixedValue(text: string, prefix: string): string | undefined {
  const t = text.trim();
  if (!t.toLowerCase().startsWith(prefix.toLowerCase())) return undefined;
  return t.slice(prefix.length).trim();
}

export class MailpitInboxPage {
  readonly page: Page;
  readonly baseUrl: string;

  // Top bar
  readonly searchInput: Locator;
  readonly searchSubmitButton: Locator;
  readonly pageSizeSelect: Locator;
  readonly rangeText: Locator;
  readonly prevPageButton: Locator;
  readonly nextPageButton: Locator;

  // Left sidebar actions
  readonly inboxButton: Locator;
  readonly inboxUnreadBadge: Locator;
  readonly markAllReadButton: Locator;
  readonly deleteAllButton: Locator;

  // Modals
  readonly markAllReadModal: Locator;
  readonly markAllReadConfirm: Locator;

  readonly deleteAllModal: Locator;
  readonly deleteAllConfirm: Locator;

  // Message list
  readonly messageRows: Locator;

  constructor(page: Page, baseUrl: string) {
    this.page = page;
    this.baseUrl = baseUrl.replace(/\/+$/, "");

    this.searchInput = page.locator('input[aria-label="Search"]');
    this.searchSubmitButton = page.locator('form button[type="submit"]');
    this.pageSizeSelect = page.locator('select[title*="number of messages"]');
    this.rangeText = page.locator(".navbar small").first(); // "1-28 of 28"
    this.prevPageButton = page.locator('button[title^="View previous"]');
    this.nextPageButton = page.locator('button[title^="View next"]');

    this.inboxButton = page.locator(".list-group").first().getByRole("button", { name: /Inbox/i });
    this.inboxUnreadBadge = this.inboxButton.locator('.badge[title="Unread messages"]');
    this.markAllReadButton = page.getByRole("button", { name: /Mark all read/i });
    this.deleteAllButton = page.getByRole("button", { name: /Delete all/i });

    this.markAllReadModal = page.locator("#MarkAllReadModal");
    this.markAllReadConfirm = this.markAllReadModal.getByRole("button", { name: /Confirm/i });

    this.deleteAllModal = page.locator("#DeleteAllModal");
    this.deleteAllConfirm = this.deleteAllModal.getByRole("button", { name: /^Delete$/i });

    this.messageRows = page.locator("#message-page a.message");
  }

  async open(): Promise<void> {
    await this.page.goto(`${this.baseUrl}/`, { waitUntil: "domcontentloaded" });
    await this.messageRows.first().or(this.page.locator("#message-page")).waitFor({ state: "visible" });
  }

  async reload(): Promise<void> {
    await this.page.reload({ waitUntil: "domcontentloaded" });
    await this.page.locator("#message-page").waitFor({ state: "visible" });
  }

  async setPageSize(size: 25 | 50 | 100 | 200): Promise<void> {
    await this.pageSizeSelect.selectOption(String(size));
    // обычно перерендер происходит сам, но подстрахуемся
    await this.page.waitForTimeout(150);
  }

  async searchMailbox(query: string): Promise<void> {
    await this.searchInput.fill(query);
    await this.searchSubmitButton.click();
    await this.page.locator("#message-page").waitFor({ state: "visible" });
  }

  async getUnreadCount(): Promise<number> {
    if (!(await this.inboxUnreadBadge.isVisible().catch(() => false))) return 0;
    const t = await this.inboxUnreadBadge.innerText();
    const n = Number(t.trim());
    return Number.isFinite(n) ? n : 0;
  }

  async openMarkAllReadAndConfirm(): Promise<void> {
    await this.markAllReadButton.click();
    await this.markAllReadModal.waitFor({ state: "visible" });
    await this.markAllReadConfirm.click();
    await this.markAllReadModal.waitFor({ state: "hidden" });
  }

  async openDeleteAllAndConfirm(): Promise<void> {
    await this.deleteAllButton.click();
    await this.deleteAllModal.waitFor({ state: "visible" });
    await this.deleteAllConfirm.click();
    await this.deleteAllModal.waitFor({ state: "hidden" });
  }

  /**
   * Считывает текущий список писем на странице как массив объектов.
   * Порядок — как в UI (обычно: самые новые сверху).
   */
  async listMessages(): Promise<MailpitMessageSummary[]> {
    const rows = this.messageRows;
    const count = await rows.count();
    const result: MailpitMessageSummary[] = [];

    for (let i = 0; i < count; i++) {
      const row = rows.nth(i);

      const id = (await row.getAttribute("id")) ?? "";
      const href = (await row.getAttribute("href")) ?? "";

      const classAttr = (await row.getAttribute("class")) ?? "";
      const isRead = classAttr.split(/\s+/).includes("read");

      // From: в title="From: xxx"
      const fromTitle = await row.locator('.privacy b[title^="From:"]').first().getAttribute("title").catch(() => null);
      const from = fromTitle ? parsePrefixedValue(fromTitle, "From:") : undefined;

      // To: в тексте "To: xxx"
      const toText = await row.locator(".text-truncate.text-muted.small.privacy").first().innerText().catch(() => "");
      const to = parsePrefixedValue(toText, "To:") ?? undefined;

      const subject = await row.locator(".subject b").first().innerText().catch(() => undefined);
      const snippet = await row.locator("div.col-lg-6 div.small.text-muted.text-truncate").first().innerText().catch(() => undefined);

      const tags = await row.locator("a.badge").allInnerTexts().catch(() => []);
      const tagNames = tags.map(t => t.trim()).filter(Boolean);

      result.push({
        id,
        href,
        from: from?.trim(),
        to: to?.trim(),
        subject: subject?.trim(),
        snippet: snippet?.trim(),
        tags: tagNames,
        isRead,
      });
    }

    return result;
  }

  /**
   * Находит первое письмо (сверху вниз), которое удовлетворяет критериям.
   */
  async findMessage(criteria: MailpitMessageCriteria): Promise<MailpitMessageSummary | null> {
    const messages = await this.listMessages();

    for (const m of messages) {
      if (criteria.unreadOnly && m.isRead) continue;

      if (criteria.from && (!m.from || norm(m.from) !== norm(criteria.from))) continue;
      if (criteria.to && (!m.to || norm(m.to) !== norm(criteria.to))) continue;

      if (criteria.subjectIncludes) {
        const subj = m.subject ?? "";
        if (!norm(subj).includes(norm(criteria.subjectIncludes))) continue;
      }

      if (criteria.tag) {
        const wanted = norm(criteria.tag);
        if (!m.tags.some(t => norm(t) === wanted)) continue;
      }

      return m;
    }

    return null;
  }

  /**
   * Ждёт появления письма. По умолчанию делает polling через reload().
   */
  async waitForMessage(
    criteria: MailpitMessageCriteria,
    opts?: { timeoutMs?: number; pollIntervalMs?: number; reloadEachPoll?: boolean }
  ): Promise<MailpitMessageSummary> {
    const timeoutMs = opts?.timeoutMs ?? 30_000;
    const pollIntervalMs = opts?.pollIntervalMs ?? 1_000;
    const reloadEachPoll = opts?.reloadEachPoll ?? true;

    const deadline = Date.now() + timeoutMs;
    let lastSeenCount = -1;

    while (Date.now() < deadline) {
      if (reloadEachPoll) await this.reload();

      const messages = await this.listMessages();
      lastSeenCount = messages.length;

      const found = await this.findMessage(criteria);
      if (found) return found;

      await this.page.waitForTimeout(pollIntervalMs);
    }

    throw new Error(
      `Mailpit: message not found within ${timeoutMs}ms. Criteria=${JSON.stringify(criteria)}. VisibleMessages=${lastSeenCount}`
    );
  }

  /**
   * Открывает письмо кликом по строке (по id/href из summary).
   */
  async openMessage(message: Pick<MailpitMessageSummary, "id" | "href">): Promise<void> {
    // Надёжнее кликать по #id (он есть в DOM), чем по href.
    if (message.id) {
      await this.page.locator(`#message-page a.message#${CSS.escape(message.id)}`).click();
    } else if (message.href) {
      await this.page.locator(`#message-page a.message[href="${message.href}"]`).click();
    } else {
      throw new Error("openMessage: message.id or message.href is required");
    }
    await this.page.waitForURL(/\/view\//);
  }
}
