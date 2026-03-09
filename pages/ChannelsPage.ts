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
  readonly recommendedCards: Locator;
  readonly followButtons: Locator;
  readonly forYouSection: Locator;
  readonly forYouCards: Locator;


  constructor(page: Page) {
    this.page = page;

    this.createChannelButton = page.getByTestId("create-channel-button");
    this.joinedChannelsNavLink = page.getByRole("link", { name: "Joined channels" });
    this.myChannelsNavLink = page.getByRole("link", { name: "My channels" });

    this.channelsTabButton = page.getByTestId("joined-channels-tab-button");
    this.pendingTabButton = page.getByTestId("pending-channels-tab-button");

    this.searchInput = page.getByPlaceholder("Search");
    this.channelsCounter = page.getByText(/^Channels\s+\d+$/);
    this.pendingCounter = page.getByText(/^Pending\s+\d+$/);

    this.emptyStateTitle = page.getByText("No subscribed channels yet", { exact: true });
    this.emptyStateTitlePending = page.getByText("No requests yet", { exact: true });
    this.emptyStateTitleMyChannels = page.getByText("No channels yet", { exact: true });

    this.seeAllChannelsButton = page.getByTestId("see-all-channels-button");

    this.recommendedSectionTitle = page.getByText("For you", { exact: true });
    this.seeAllRecommendedButton = page.getByTestId("see-all-recommended-channels-button");

    this.recommendedCards = page.locator("div").filter({
      has: page.locator('a[href^="/@"]'),
      hasText: /followers/i,
    });

    this.followButtons = page.getByTestId("declined-follow-status-button");

    this.forYouSection = page
      .locator("div")
      .filter({ has: page.getByText("For you", { exact: true }) })
      .first();

    this.forYouCards = page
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
    await this.pendingTabButton.click();
  }

  async switchToChannelsTab(): Promise<void> {
    await this.channelsTabButton.click();
  }

  async search(query: string): Promise<void> {
    await this.searchInput.fill(query);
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

  async followRecommendedByIndex(index: number): Promise<void> {
    await this.followButtons.nth(index).click();
  }

   private channelCardByChannelName(name: string): Locator {
  return this.page
    .locator("div.flex.items-center")
    .filter({
      has: this.page.getByTestId("channel-name").filter({ hasText: name }),
    })
    .first();
  }

  async expectPaidIconInChannelCard(nickname: string): Promise<void> {
    const card = this.channelCardByChannelName(nickname);
    await expect(card).toBeVisible({ timeout: 15000 });

    await expect(card.getByTestId("paid-icon")).toBeVisible();
    await expect(card.getByTestId("lock-icon")).toHaveCount(0);
  }

  async expectLockIconInChannelCard(nickname: string): Promise<void> {
    const card = this.channelCardByChannelName(nickname);
    await expect(card).toBeVisible({ timeout: 15000 });

    await expect(card.getByTestId("lock-icon")).toBeVisible();
    await expect(card.getByTestId("paid-icon")).toHaveCount(0);
  }

  async expectNoTypeIconsInChannelCard(nickname: string): Promise<void> {
    const card = this.channelCardByChannelName(nickname);
    await expect(card).toBeVisible({ timeout: 15000 });

    await expect(card.getByTestId("paid-icon")).toHaveCount(0);
    await expect(card.getByTestId("lock-icon")).toHaveCount(0);
  }

  private forYouCardByIndex(index: number): Locator {
    return this.forYouCards.nth(index);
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
}