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

    this.root = page.getByRole('banner').or(page.locator('header')).first();

    // Balance widget has no stable testid/aria; best available: scope to header + "$" marker.
    this.balanceWidget = this.root.locator('.user-balance');

    this.balanceUsd = this.page.locator('.user-balance__item--val').or(this.page.locator('.font-bold.text-base')).first();
    this.balanceTokens = this.page.locator('.user-balance__item--val').or(this.page.locator('.font-bold.text-base')).last();

    this.notificationsButton = this.root.locator('[aria-controls="notification"]').first();
    this.seeAllNotificationsButton = this.root.locator('[href*="/notification"]').first();    
    this.messagesButton = this.root.getByRole('button', { name: 'Messages' }).first();
    this.userMenuButton = this.root.locator('[aria-controls="user-menu"]').first();
    this.myProfileButton = this.page.locator('.z-popover a').first();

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
