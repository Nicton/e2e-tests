import { expect, Locator, Page } from "@playwright/test";

export class ChannelsPage {
  readonly page: Page;

  // Header / main actions
  readonly createChannelButton: Locator;
  readonly joinedChannelsNavLink: Locator;
  readonly myChannelsNavLink: Locator;

  // Inner tabs
  readonly channelsTabButton: Locator;
  readonly pendingTabButton: Locator;
  readonly listCards: Locator;


  // Search + counters + empty state
  readonly searchInput: Locator;
  readonly channelsCounter: Locator;
  readonly pendingCounter: Locator;
  readonly emptyStateTitle: Locator;
  readonly emptyStateTitlePending: Locator;
  readonly emptyStateTitleMyChannels: Locator;
  readonly seeAllChannelsButton: Locator;

  // Recommended block
  readonly recommendedSectionTitle: Locator;
  readonly seeAllRecommendedButton: Locator;
  readonly forYouSection: Locator;
  readonly forYouCards: Locator;


  constructor(page: Page) {
    this.page = page;

    this.createChannelButton = page.getByTestId("create-channel-button");
    this.joinedChannelsNavLink = page.getByRole("link", { name: "Joined channels" });
    this.myChannelsNavLink = page.getByRole("link", { name: "My channels" });
    this.channelsTabButton = page.getByTestId("joined-channels-tab-button");
    this.pendingTabButton = page.getByRole("button", { name: "Pending" });
    this.listCards = page
      .locator('main a[href^="/@"]')
      .locator("xpath=ancestor::div[contains(@class,'flex')][1]");

    this.searchInput = page.getByPlaceholder("Search");
    this.channelsCounter = page.getByText(/^Channels\s+\d+$/);
    this.pendingCounter = page.getByText(/^Pending\s+\d+$/);
    this.emptyStateTitle = page.getByText("No subscribed channels yet", { exact: true });
    this.emptyStateTitlePending = page.getByText("No requests yet", { exact: true });
    this.emptyStateTitleMyChannels = page.getByText("No channels yet", { exact: true });
    this.seeAllChannelsButton = page.getByTestId("see-all-channels-button");
    this.recommendedSectionTitle = page.getByText("For you", { exact: true });
    this.seeAllRecommendedButton = page.getByTestId("see-all-recommended-channels-button");

    this.forYouSection = page
      .locator("div")
      .filter({ has: page.getByText("For you", { exact: true }) })
      .first();

    this.forYouCards = this.forYouSection
      .locator("div.flex.flex-col.w-full.border.border-borderGray")
      .filter({ has: page.locator('a[href^="/@"]') });
  }

  async goto(): Promise<void> {
    await this.page.goto("/channel?dk=yf");
    await this.waitUntilLoaded();
  }

  async waitUntilLoaded(): Promise<void> {
    await expect(this.joinedChannelsNavLink).toBeVisible({ timeout: 15_000 });
    await expect(this.channelsTabButton).toBeVisible({ timeout: 15_000 });
    await expect(this.recommendedSectionTitle).toBeVisible({ timeout: 15_000 });
  }

  async openMyChannels(): Promise<void> {
    await this.myChannelsNavLink.click();
  }

  async openJoinedChannels(): Promise<void> {
    await this.joinedChannelsNavLink.click();
  }

  async switchToPendingTab(): Promise<void> {
    await expect(this.pendingTabButton).toBeVisible();
    await this.pendingTabButton.click();
  }

  async switchToChannelsTab(): Promise<void> {
    await this.channelsTabButton.click();
  }

  async clickCreateChannel(): Promise<void> {
    await this.createChannelButton.first().click();
  }

  async clickSeeAllChannels(): Promise<void> {
    await this.seeAllChannelsButton.click();
  }

  async clickCreateChannelButtonEmptyStateMyChannels(): Promise<void> {
    await this.page
      .locator("div", { hasText: "No channels yet" })
      .getByTestId("create-channel-button")
      .last()
     .click();
  }

  async clickSeeAllRecommended(): Promise<void> {
    await this.seeAllRecommendedButton.click();
  }

  private channelCardByChannelName(name: string): Locator {
    return this.page
      .locator("div.flex.items-center")
      .filter({
      has: this.page.getByTestId("channel-name").filter({ hasText: name }),
    })
    .first();
  }

  async expectPaidIconInChannelCard(channelName: string): Promise<void> {
    const card = this.channelCardByChannelName(channelName);
    await expect(card).toBeVisible({ timeout: 15000 });

    await expect(card.getByTestId("paid-icon")).toBeVisible();
    await expect(card.getByTestId("lock-icon")).toHaveCount(0);
  }

  async expectLockIconInChannelCard(channelName: string): Promise<void> {
    const card = this.channelCardByChannelName(channelName);
    await expect(card).toBeVisible({ timeout: 15000 });

    await expect(card.getByTestId("lock-icon")).toBeVisible();
    await expect(card.getByTestId("paid-icon")).toHaveCount(0);
  }

  async expectNoTypeIconsInChannelCard(channelName: string): Promise<void> {
    const card = this.channelCardByChannelName(channelName);
    await expect(card).toBeVisible({ timeout: 15000 });

    await expect(card.getByTestId("paid-icon")).toHaveCount(0);
    await expect(card.getByTestId("lock-icon")).toHaveCount(0);
  }

  async followFromForYouByIndex(index: number): Promise<string> {
    const card = this.forYouCardByIndex(index);

    const href = await card.locator('a[href^="/@"]').first().getAttribute("href");
    const nickname = (href ?? "").split("?")[0].replace("/@", "");

    await card.getByTestId("declined-follow-status-button").click();
    return nickname;
  }

  async expectChannelInJoinedByNickname(nickname: string, timeout = 10_000): Promise<void> {
    await this.openJoinedChannels();
    await this.search(nickname);

    await expect(
      this.page
        .getByTestId("channel-link-and-categories")
        .filter({ hasText: `@${nickname}` })
        .first()
    ).toBeVisible({ timeout });
  }

  async expectChannelsInJoinedByNicknames(nicknames: string[], timeout = 10_000): Promise<void> {
    for (const nickname of nicknames) {
      await this.expectChannelInJoinedByNickname(nickname, timeout);
    }
  }

  private forYouCardByNickname(nickname: string): Locator {
    return this.forYouCards
      .filter({ has: this.page.locator(`a[href^="/@${nickname}"]`) })
      .first();
  }

  async expectForYouCardFollowingByNickname(nickname: string, timeout = 10_000): Promise<void> {
    const card = this.forYouCardByNickname(nickname);
    const approvedBtn = card.getByTestId("approved-follow-status-button");

    await expect(card).toBeVisible({ timeout });
    await expect(approvedBtn).toBeVisible({ timeout });
    await expect(approvedBtn).toContainText("Following");
  }

  private resultByNickname(nickname: string): Locator {
    return this.page
      .getByTestId("channel-link-and-categories")
      .filter({ hasText: `@${nickname}` })
      .first();
  }

  private resultByName(name: string): Locator {
    return this.page
      .getByTestId("channel-name")
      .filter({ hasText: name })
      .first();
  }

  async getFirstChannelData(): Promise<{ name: string; nickname: string }> {
    const nameLocator = this.page.getByTestId("channel-name").first();
    const nicknameLocator = this.page
      .getByTestId("channel-link-and-categories")
      .first();

    await expect(nameLocator).toBeVisible();

    const name = (await nameLocator.textContent())?.trim() ?? "";
    const nicknameText = (await nicknameLocator.textContent()) ?? "";

    const nickname = nicknameText.match(/@([\w.]+)/)?.[1] ?? "";

    return { name, nickname };
  }

  async expectSearchFindsByNickname(
    nickname: string,
    timeout = 10000
  ): Promise<void> {
    await this.search(nickname);
    await expect(this.resultByNickname(nickname)).toBeVisible({ timeout });
  }

  async expectSearchFindsByName(
    name: string,
    timeout = 10000
  ): Promise<void> {
    await this.search(name);
    await expect(this.resultByName(name)).toBeVisible({ timeout });
  }

  async expectSearchWorksOnJoined(): Promise<void> {
    await this.openJoinedChannels();

    const { name, nickname } = await this.getFirstChannelData();

    await this.expectSearchFindsByName(name);
    await this.expectSearchFindsByNickname(nickname);
  }

  async expectSearchWorksOnPending(): Promise<void> {
    await this.switchToPendingTab();

    const { name, nickname } = await this.getFirstChannelData();

    await this.expectSearchFindsByName(name);
    await this.expectSearchFindsByNickname(nickname);
  }

  async expectSearchWorksOnMyChannels(): Promise<void> {
    await this.openMyChannels();

    const { name, nickname } = await this.getFirstChannelData();

    await this.expectSearchFindsByName(name);
    await this.expectSearchFindsByNickname(nickname);
  }

  async search(value: string): Promise<void> {
    await this.searchInput.clear();
    await this.searchInput.fill(value);
  }

  async expectChannelInPendingByNickname(nickname: string, timeout = 10_000): Promise<void> {
    await this.switchToPendingTab();
    await this.search(nickname);

    const channelLocator = this.page
      .getByTestId("channel-link-and-categories")
      .filter({ hasText: `@${nickname}` })
      .first();

    await expect(channelLocator).toBeVisible({ timeout });
  }

  // ========== Recommended (For you section) card checks ==========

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

  // --- Recommended card internals (relative to card) ---
  private recAvatar(card: Locator): Locator {
    return card.locator('img[alt*="channel"]').first();
  }

  private recNameLink(card: Locator): Locator {
    return card.locator("a.main-btn-text").first();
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

  private recFollowButtonAnyState(card: Locator): Locator {
    return card
      .getByTestId("declined-follow-status-button")
      .or(card.getByTestId("approved-follow-status-button"))
      .or(card.getByTestId("pending-follow-button"));
  }

  async expectRecommendedCardAttributesByIndex(index = 0, timeout = 10_000): Promise<void> {
    const card = this.forYouCards.nth(index);
    await expect(card).toBeVisible({ timeout });

    // required fields
    await expect(this.recAvatar(card)).toBeVisible({ timeout });
    await expect(this.recNameLink(card)).toBeVisible({ timeout });
    await expect(this.recNameLink(card)).not.toHaveText("", { timeout });

    await expect(this.recNickname(card)).toBeVisible({ timeout });
    await expect(this.recFollowers(card)).toBeVisible({ timeout });
    await expect(this.recFollowButtonAnyState(card).first()).toBeVisible({ timeout });

    // optional fields on card
    const hasCategoriesOnCard = (await this.recCategories(card).count()) > 0;
    const hasBioOnCard = (await this.recBio(card).count()) > 0;

    if (hasCategoriesOnCard) {
      await expect(this.recCategories(card).first()).toBeVisible({ timeout });
    }

    if (hasBioOnCard) {
      await expect(this.recBio(card)).toBeVisible({ timeout });
      await expect(this.recBio(card)).not.toHaveText("", { timeout });
    }

    // fallback: if not shown on card -> open channel page and ensure also not shown there
    if (!hasCategoriesOnCard || !hasBioOnCard) {
      await this.recNameLink(card).click();

      if (!hasCategoriesOnCard) {
        await expect(this.channelPageCategories()).toHaveCount(0);
      }
      if (!hasBioOnCard) {
        await expect(this.channelPageBio()).toHaveCount(0);
      }

      await this.page.goBack();
    }
  }

  // ---------- Navigation helpers ----------
  private async expectNavigatedToChannelByHref(href: string | null, timeout = 15_000): Promise<void> {
    if (!href) throw new Error("Channel link href is null");

    const expectedPath = href.split("?")[0]; // "/@nickname"
    const escaped = expectedPath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    await expect(this.page).toHaveURL(new RegExp(`${escaped}(\\?.*)?$`, "i"), { timeout });
  }

  // ---------- List cards (Joined/Pending/My) ----------
  private listCardByIndex(index: number): Locator {
    return this.listCards.nth(index);
  }

  private listCardNameLink(card: Locator): Locator {
    // name link inside card
    return card.locator('a[href^="/@"]').filter({ hasText: /.+/ }).first();
  }

  private listCardAvatarLink(card: Locator): Locator {
    return card.locator('a[href^="/@"]').first();
  }

  async openChannelFromListByName(index = 0): Promise<void> {
    const card = this.listCardByIndex(index);
    const link = this.listCardNameLink(card);

    await expect(link).toBeVisible({ timeout: 15_000 });
    const href = await link.getAttribute("href");

    await link.click();
    await this.expectNavigatedToChannelByHref(href);
  }

  async openChannelFromListByAvatar(index = 0): Promise<void> {
    const card = this.listCardByIndex(index);
    const link = this.listCardAvatarLink(card);

    await expect(link).toBeVisible({ timeout: 15_000 });
    const href = await link.getAttribute("href");

    await link.click();
    await this.expectNavigatedToChannelByHref(href);
  }

  // ---------- For You section cards ----------
  private forYouCardByIndex(index: number): Locator {
    return this.forYouCards.nth(index);
  }

  private forYouNameLink(card: Locator): Locator {
    return card.locator("a.main-btn-text").first();
  }

  private forYouAvatarImg(card: Locator): Locator {
    return card.locator('img[alt*="channel"]').first();
  }
  
  async openChannelFromForYouSectionByName(index = 0): Promise<void> { 
    const card = this.forYouCardByIndex(index);
    const link = this.forYouNameLink(card);

    await expect(link).toBeVisible({ timeout: 15_000 });
    const href = await link.getAttribute("href");

    await link.click();
    await this.expectNavigatedToChannelByHref(href);
  }

  async openChannelFromForYouSectionByAvatar(index = 0): Promise<void> {
    const card = this.forYouCardByIndex(index);

    const href = await card.locator('a[href^="/@"]').first().getAttribute("href");
    const avatarImg = this.forYouAvatarImg(card);

    await expect(avatarImg).toBeVisible({ timeout: 15_000 });
    await avatarImg.click();

    await this.expectNavigatedToChannelByHref(href);
  }

  async openChannelFromForYouSectionByCardClick(index = 0): Promise<void> {
    const card = this.forYouCardByIndex(index);

    const href = await card.locator('a[href^="/@"]').first().getAttribute("href");
    await card.click({ position: { x: 10, y: 10 } });

    await this.expectNavigatedToChannelByHref(href);
  }

  async expectListCardHasAvatarAndLinksByIndex(index = 0, timeout = 15_000): Promise<void> {
    const card = this.listCards.nth(index);
    await expect(card).toBeVisible({ timeout });

    // avatar img
    await expect(card.locator("img").first()).toBeVisible({ timeout });

    // at least one channel link
    await expect(card.locator('a[href^="/@"]').first()).toBeVisible({ timeout });
  }

  async expectListCardsOnCurrentTab(count = 1, timeout = 15_000): Promise<void> {
    await expect(this.listCards.first()).toBeVisible({ timeout });
    const toCheck = Math.min(count, await this.listCards.count());
    for (let i = 0; i < toCheck; i++) {
      await this.expectListCardHasAvatarAndLinksByIndex(i, timeout);
    }
  }
}