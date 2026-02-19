import type { Locator, Page } from '@playwright/test';
import { expect } from '@playwright/test';

export class Header {
  readonly page: Page;
  readonly root: Locator;

  // Balance widget (contains "$0" and tokens count)
  readonly balanceWidget: Locator;
  readonly balanceUsd: Locator;
  readonly balanceTokens: Locator;

  // Controls (stable via aria-*; do NOT use duplicated id="avatar-button")
  readonly notificationsButton: Locator; // opens notifications (aria-controls="notification")
  readonly seeAllNotificationsButton: Locator; // opens notifications (aria-controls="notification")
  readonly messagesButton: Locator; // aria-label="Messages"
  readonly userMenuButton: Locator; // opens user menu (aria-controls="user-menu")
  readonly myProfileButton: Locator; // opens user menu (aria-controls="user-menu")

  // Status indicator inside user avatar
  readonly statusIndicator: Locator;

  constructor(page: Page) {
    this.page = page;

    this.root = page.locator('[data-testid="header"], header, [role="banner"]').first();

    this.balanceWidget = this.root.locator('[data-testid="user-balance"], .user-balance');

    this.balanceUsd = this.page.locator('[data-testid="balance-usd"], .user-balance__item--val, .font-bold.text-base').first();
    this.balanceTokens = this.page.locator('[data-testid="balance-tokens"], .user-balance__item--val, .font-bold.text-base').last();

    this.notificationsButton = this.root.locator('[data-testid="notifications-button"], [aria-controls="notification"]').first();
    this.seeAllNotificationsButton = this.root.locator('[data-testid="see-all-notifications"], [href*="/notification"]').first();
    this.messagesButton = this.root.locator('[data-testid="messages-button"]').or(this.root.getByRole('button', { name: 'Messages' })).first();
    this.userMenuButton = this.root.locator('[data-testid="user-menu-button"], [aria-controls="user-menu"]').first();
    this.myProfileButton = this.page.locator('[data-testid="my-profile-link"], .z-popover a').first();

    this.statusIndicator = this.root.getByTestId('status-indicator').first();
  }

  async expectVisible(): Promise<void> {
    await expect.soft(this.root).toBeVisible();
  }

  async openNotifications(): Promise<void> {
    await expect.soft(this.notificationsButton).toBeVisible();
    await this.notificationsButton.click();
  }

  async openUserMenu(): Promise<void> {
    await expect.soft(this.userMenuButton).toBeVisible();
    await this.userMenuButton.click();
  }

  async clickMessages(): Promise<void> {
    await expect.soft(this.messagesButton).toBeVisible();
    await this.messagesButton.click();
  }

  async getUsdText(): Promise<string> {
    await expect.soft(this.balanceUsd).toBeVisible();
    return (await this.balanceUsd.innerText()).trim().replace('$', '');
  }

  async getTokensText(): Promise<string> {
    await expect.soft(this.balanceTokens).toBeVisible();
    return (await this.balanceTokens.innerText()).trim();
  }
}
