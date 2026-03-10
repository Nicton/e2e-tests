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
  readonly popupCards: Locator;

  constructor(page: Page) {
    this.page = page;

    // Найстабільніше: dialog + title text
    this.modal = page.locator('div[role="dialog"][aria-modal="true"]');
    this.title = this.modal.getByText("For you", { exact: true });

    this.closeButton = this.modal.getByTestId("modal-close-button");

    this.scrollWrapper = this.modal.locator(".scroll-wrapper");
    this.cardsGrid = this.modal.locator(".grid");
    this.cards = this.cardsGrid.locator("> div");
    this.popupCards = this.modal
      .locator('a[href^="/@"]')
      .locator('xpath=ancestor::div[contains(@class,"border-borderGray")][1]');

    this.channelLinks = this.modal.locator('a[href^="/@"]');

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

  private channelPageCategories(): Locator {
    return this.page.getByTestId("channelCategory");
  }

  private channelPageFollowersBlock(): Locator {
    return this.page.getByTestId("followButtonAndSubscriberCount");
  }

  private channelPageBio(): Locator {
    return this.channelPageFollowersBlock()
      .locator("xpath=following-sibling::div[1]//p")
     .first();
  }

  private recNameLink(card: Locator): Locator {
    return card.locator("a.main-btn-text").first();
  }
  private recAvatar(card: Locator): Locator {
    return card.locator('img[alt*="channel"]').first();
  }
  private recNickname(card: Locator): Locator {
    return card.locator('span.font-bold', { hasText: /^@/ }).first();
  }
  private recCategories(card: Locator): Locator {
    return card.locator("span.bg-grayTag");
  }
  private recFollowers(card: Locator): Locator {
    return card.locator("span.micro-text", { hasText: /followers/i }).first();
  }
  private recBio(card: Locator): Locator {
    return card.locator("p.line-clamp-2").first();
  }
  private recFollowButton(card: Locator): Locator {
    return card.locator("button").first();
  }

  async expectPopupRecommendedCardAttributesByIndex(index = 0, timeout = 10_000): 
  Promise<void> {
    const card = this.popupCards.nth(index);
    await expect(card).toBeVisible({ timeout });

    // required
    await expect(this.recAvatar(card)).toBeVisible({ timeout });
    await expect(this.recNameLink(card)).toBeVisible({ timeout });
    await expect(this.recNickname(card)).toBeVisible({ timeout });
    await expect(this.recFollowers(card)).toBeVisible({ timeout });
    await expect(this.recFollowButton(card)).toBeVisible({ timeout });

    // optional
    const hasCats = (await this.recCategories(card).count()) > 0;
    const hasBio = (await this.recBio(card).count()) > 0;

    if (hasCats) await expect(this.recCategories(card).first()).toBeVisible({ timeout });
    if (hasBio) {
      await expect(this.recBio(card)).toBeVisible({ timeout });
      await expect(this.recBio(card)).not.toHaveText("", { timeout });
    }

    if (!hasCats || !hasBio) {
      await this.recNameLink(card).click();

      if (!hasCats) await expect(this.channelPageCategories()).toHaveCount(0);
      if (!hasBio) await expect(this.channelPageBio()).toHaveCount(0);

      await this.page.goBack();
      await this.waitForOpen(); 
    }
  }
  
  private async expectNavigatedToChannelByHref(href: string | null, timeout = 15_000): Promise<void> {
    if (!href) throw new Error("Channel link href is null");
    const expectedPath = href.split("?")[0];
    await expect(this.page).toHaveURL(new RegExp(`${expectedPath.replace("/", "\\/")}(\\?.*)?$`, "i"), { timeout });
  }

  private popupCardByIndex(index: number): Locator {
    const link = this.modal.locator('a[href^="/@"]').nth(index);
    return link.locator('xpath=ancestor::div[contains(@class,"border-borderGray")][1]');
  }

  private popupNameLink(card: Locator): Locator {
    return card.locator("a.main-btn-text").first();
  }

  private popupAvatarLink(card: Locator): Locator {
   return card.locator('a[href^="/@"]').first();
  }

  async openChannelFromPopupByName(index = 0): Promise<void> {
    const card = this.popupCardByIndex(index);
    const href = await this.popupNameLink(card).getAttribute("href");
    await this.popupNameLink(card).click();
    await this.expectNavigatedToChannelByHref(href);
  }

  async openChannelFromPopupByAvatar(index = 0): Promise<void> {
    const card = this.popupCardByIndex(index);
    const href = await this.popupAvatarLink(card).getAttribute("href");
    await this.popupAvatarLink(card).click();
    await this.expectNavigatedToChannelByHref(href);
  }

  async openChannelFromPopupByCardClick(index = 0): Promise<void> {
    const card = this.popupCardByIndex(index);

    const href = await card.locator('a[href^="/@"]').first().getAttribute("href");
    if (!href) throw new Error("Popup card click: channel href is null");

    await card.click({ position: { x: 10, y: 10 } });

    await this.expectNavigatedToChannelByHref(href);
  }
}