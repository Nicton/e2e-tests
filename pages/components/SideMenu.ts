import type { Locator, Page } from '@playwright/test';
import { expect } from '@playwright/test';

export class SideMenu {
  readonly page: Page;
  readonly root: Locator;

  // Left slim column
  readonly toggleButton: Locator; // no aria-label in markup, fallback to "first button"
  readonly supportLink: Locator;  // stable by href

  // Main column
  readonly logoLink: Locator;     // href="/"
  readonly createButton: Locator; // text "Create" (role=button)

  // Navigation links (stable by accessible name)
  readonly newsfeedLink: Locator;
  readonly channelsLink: Locator;
  readonly referralLink: Locator;
  readonly walletLink: Locator;
  readonly connectionsLink: Locator;

  constructor(page: Page) {
    this.page = page;

    // Prefer landmark role if present; fallback to tag selector.
    this.root = page.getByRole('complementary').or(page.locator('aside')).first();

    // Toggle button has no accessible name; best we can do without adding testid/aria-label.
    this.toggleButton = this.root.locator('button').first();

    this.supportLink = this.root.locator('a[href^="https://support.sociala.com"]').first();
    this.logoLink = this.root.locator('a[href="/"]').first();

    this.createButton = this.root.locator('nav button').first();

    // Links: do NOT bind to dk query params; bind to accessible text.
    this.newsfeedLink = this.root.locator('a[href="/"]').first();
    this.channelsLink = this.root.locator('a[href*="channel"]').first();
    this.referralLink = this.root.locator('a[href*="referrals"]').first();
    this.walletLink = this.root.locator('a[href*="wallet"]').first();
    this.connectionsLink = this.root.locator('a[href*="connections"]').first();
  }

  async expectVisible(): Promise<void> {
    await expect(this.root).toBeVisible();
  }

  async toggle(): Promise<void> {
    await expect(this.toggleButton).toBeVisible();
    await this.toggleButton.click();
  }

  async openSupport(): Promise<void> {
    await expect(this.supportLink).toBeVisible();
    await this.supportLink.click();
  }

  async clickCreate(): Promise<void> {
    await expect(this.createButton).toBeVisible();
    await this.createButton.click();
  }

  async open(): Promise<void> {
    await this.page.goto('https://delta.sociala.online/', { waitUntil: 'domcontentloaded' });
  }

  async openCreateNew(value: 'Paid post' | 'Free post' | 'New channel'): Promise<void> {
    await expect(this.createButton).toBeVisible();
    await this.createButton.click();
    await this.page.getByRole('dialog').getByText(value).click();
  }


  async goToNewsfeed(): Promise<void> {
    if(!this.newsfeedLink.isVisible()){
      this.toggle();
    }
    await expect(this.newsfeedLink).toBeVisible();
    await this.newsfeedLink.click();
  }

  async goToChannels(): Promise<void> {
    await expect(this.channelsLink).toBeVisible();
    await this.channelsLink.click();
  }

  async goToReferral(): Promise<void> {
    await expect(this.referralLink).toBeVisible();
    await this.referralLink.click();
  }

  async goToWallet(): Promise<void> {
    await expect(this.walletLink).toBeVisible();
    await this.walletLink.click();
  }

  async goToConnections(): Promise<void> {
    await expect(this.connectionsLink).toBeVisible();
    await this.connectionsLink.click();
  }
}
