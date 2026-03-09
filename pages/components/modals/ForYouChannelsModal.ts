import { expect, Locator, Page } from "@playwright/test";

export class ForYouChannelsModal {
  readonly page: Page;

  // Modal root
  readonly modal: Locator;
  readonly title: Locator;
  readonly closeButton: Locator;

  // Scroll/content
  readonly scrollWrapper: Locator;
  readonly cardsGrid: Locator;
  readonly cards: Locator;

  // Card internals
  readonly channelLinks: Locator;
  readonly followButtons: Locator;

  constructor(page: Page) {
    this.page = page;

    // Найстабільніше: dialog + title text
    this.modal = page.locator('div[role="dialog"][aria-modal="true"]');
    this.title = this.modal.getByText("For you", { exact: true });

    this.closeButton = this.modal.getByTestId("modal-close-button");

    this.scrollWrapper = this.modal.locator(".scroll-wrapper");
    this.cardsGrid = this.modal.locator(".grid");
    this.cards = this.cardsGrid.locator("> div");

    // Канал в картці
    this.channelLinks = this.modal.locator('a[href^="/@"]');

    // Якщо кнопки follow мають testid (як на сторінці) — використовуємо його
    this.followButtons = this.modal.getByTestId("declined-follow-status-button");
  }

  async waitForOpen() {
    await expect(this.modal).toBeVisible();
    await expect(this.title).toBeVisible();
  }

  async close() {
    await this.closeButton.click();
    await expect(this.modal).toBeHidden();
  }

  async assertHasCards(minCount = 1) {
    await expect(this.cards).toHaveCount(minCount);
  }

  async openChannelByIndex(index: number) {
    await this.channelLinks.nth(index).click();
  }

  async followByIndex(index: number) {
    await this.followButtons.nth(index).click();
  }

  async scrollToBottom() {
    await this.scrollWrapper.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
  }

  async followAndGetNicknameByIndex(index: number): Promise<string> {
    const card = this.cards.nth(index);

    await expect(card).toBeVisible();

    const href = await card.locator('a[href^="/@"]').first().getAttribute("href");
    const nickname = (href ?? "").split("?")[0].replace("/@", "");

    await card.getByTestId("declined-follow-status-button").click();

    return nickname;
  }

  // ForYouChannelsModal.ts
async followCardAndAssertApprovedByIndex(index: number): Promise<{ nickname: string; index: number }> {
  const card = this.cards.nth(index);
  await expect(card).toBeVisible();

  const href = await card.locator('a[href^="/@"]').first().getAttribute("href");
  const nickname = (href ?? "").split("?")[0].replace("/@", "");

  await card.getByTestId("declined-follow-status-button").click();

  await expect(card.getByTestId("approved-follow-status-button")).toBeVisible({ timeout: 10_000 });
  await expect(card.getByTestId("approved-follow-status-button")).toContainText("Following");

  return { nickname, index };
}

async expectForYouSectionButtonApprovedAndCompare(
  page: Page,
  params: { nickname: string; index: number }
  ): Promise<void> {
  // verify popup card by SAME index (stable)
  const popupCard = this.cards.nth(params.index);
  const popupApproved = popupCard.getByTestId("approved-follow-status-button");
  await expect(popupApproved).toBeVisible({ timeout: 10_000 });

  await this.close();

  // verify section card by nickname
  const sectionCard = page
    .locator("div.flex.flex-col.w-full.border.border-borderGray")
    .filter({ has: page.locator(`a[href^="/@${params.nickname}"]`) })
    .first();

  const sectionApproved = sectionCard.getByTestId("approved-follow-status-button");
  await expect(sectionCard).toBeVisible({ timeout: 10_000 });
  await expect(sectionApproved).toBeVisible({ timeout: 10_000 });
  await expect(sectionApproved).toContainText("Following");
  }

  async expectPopupCardFollowingByNickname(nickname: string, timeout = 10_000): Promise<void> {
    const card = this.cards
      .filter({ has: this.page.locator(`a[href^="/@${nickname}"]`) })
      .first();

    const approvedBtn = card.getByTestId("approved-follow-status-button");
    await expect(card).toBeVisible({ timeout });
    await expect(approvedBtn).toBeVisible({ timeout });
    await expect(approvedBtn).toContainText("Following");
  }
}