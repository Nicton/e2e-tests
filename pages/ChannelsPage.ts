import { expect, Locator, Page } from '@playwright/test';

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

  constructor(page: Page) {
    this.page = page;

    this.createChannelButton = page.getByTestId('create-channel-button');
    this.joinedChannelsNavLink = page.getByRole('link', { name: 'Joined channels' });
    this.myChannelsNavLink = page.getByRole('link', { name: 'My channels' });

    this.channelsTabButton = page.getByTestId('joined-channels-tab-button');
    this.pendingTabButton = page.getByTestId('pending-channels-tab-button');

    this.searchInput = page.getByPlaceholder('Search');
    this.channelsCounter = page.getByText(/^Channels\s+\d+$/);
    this.pendingCounter = page.getByText(/^Pending\s+\d+$/);
    this.emptyStateTitle = page.getByText('No subscribed channels yet', { exact: true });
    this.emptyStateTitlePending = page.getByText('No requests yet', { exact: true });
    this.emptyStateTitleMyChannels = page.getByText('No channels yet', { exact: true });
    this.seeAllChannelsButton = page.getByTestId('see-all-channels-button');

    this.recommendedSectionTitle = page.getByText('For you', { exact: true });
    this.seeAllRecommendedButton = page.getByTestId('see-all-recommended-channels-button');

    this.recommendedCards = page.locator('div').filter({
      has: page.locator('a[href^="/@"]'),
      hasText: /followers/i,
    });

    this.followButtons = page.getByTestId('declined-follow-status-button');
  }

  async goto() {
    await this.page.goto('/channel?dk=yf');
    await this.waitUntilLoaded();
  }

  async waitUntilLoaded() {
    await expect(this.createChannelButton).toBeVisible();
    await expect(this.channelsTabButton).toBeVisible();
    await expect(this.recommendedSectionTitle).toBeVisible();
  }

  async openMyChannels() {
    await this.myChannelsNavLink.click();
  }

  async openJoinedChannels() {
    await this.joinedChannelsNavLink.click();
  }

  async switchToPendingTab() {
    await this.pendingTabButton.click();
  }

  async switchToChannelsTab() {
    await this.channelsTabButton.click();
  }

  async search(query: string) {
    await this.searchInput.fill(query);
  }

  async clickCreateChannel() {
    await this.createChannelButton.click();
  }

  async clickSeeAllChannels() {
    await this.seeAllChannelsButton.click();
  }

  async clickSeeAllRecommended() {
    await this.seeAllRecommendedButton.click();
  }

  async followRecommendedByIndex(index: number) {
    await this.followButtons.nth(index).click();
  }

  async assertEmptyStateVisible() {
    await expect(this.emptyStateTitle).toBeVisible();
  }

  async assertChannelsCount(expected: number) {
    await expect(this.channelsCounter).toHaveText(new RegExp(`^Channels\\s+${expected}$`));
  }

  async assertPendingCount(expected: number) {
    await expect(this.pendingCounter).toHaveText(new RegExp(`^Pending\\s+${expected}$`));
  }
}
