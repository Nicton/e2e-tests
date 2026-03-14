import type { Locator, Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { NewPaidPostOriginsPage } from '../NewPaidPostOriginsPage';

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
    this.root = page.getByTestId('left-sidebar');

    // Toggle button has no accessible name; best we can do without adding testid/aria-label.
    this.toggleButton = this.root.locator('[data-testid="sidebar-toggle"], button').first();

    this.supportLink = this.root.locator('[data-testid="support-link"], a[href^="https://support.sociala.com"]').first();
    this.logoLink = this.root.locator('[data-testid="sidebar-logo"], a[href="/"]').first();

    this.createButton = this.page.getByTestId('create-button')
      .or(this.page.getByRole('button', { name: /^Create$/i }))
      .first();

    // Links: prefer data-testid; keep href fallback.
    this.newsfeedLink = this.page.locator('[data-testid="menu-newsfeed"], a[href="/"]').first();
    this.channelsLink = this.page.locator('[data-testid="menu-channels"], a[href*="channel"]').first();
    this.referralLink = this.page.locator('[data-testid="menu-referrals"], a[href*="referrals"]').first();
    this.walletLink = this.page.locator('[data-testid="menu-wallet"], a[href*="wallet"]').first();
    this.connectionsLink = this.page.locator('[data-testid="menu-connections"], a[href*="connections"]').first();
  }

  async expectVisible(): Promise<void> {
    await expect.soft(this.root).toBeVisible();
  }

  async toggle(): Promise<void> {
    await expect.soft(this.toggleButton).toBeVisible();
    await this.toggleButton.click();
  }

  async openSupport(): Promise<void> {
    await expect.soft(this.supportLink).toBeVisible();
    await this.supportLink.click();
  }

  async clickCreate(): Promise<void> {
    await expect.soft(this.createButton).toBeVisible();
    await this.createButton.click();
  }

  async open(): Promise<void> {
    await this.page.goto(`https://${process.env.ENVIRONMENT}.sociala.online/`, { waitUntil: 'domcontentloaded' });
    await this.closeSidebar();
  }

  async closeSidebar(): Promise<void> {
    const navNotCollapsed = this.page.getByTestId('navNotCollapsed');
    if (await navNotCollapsed.isVisible({ timeout: 2_000 })) {
      await navNotCollapsed.click();
    }
  }

  async openCreateNew(value: 'Paid post' | 'Free post' | 'New channel'): Promise<void> {
    await expect(this.createButton).toBeVisible({ timeout: 15_000 });
    await expect(this.createButton).toBeEnabled({ timeout: 15_000 });

    const optionPattern = value === 'New channel'
      ? /^New\s+channel$/i
      : value === 'Free post'
        ? /^Free\s+post$/i
        : /^Paid\s+post$/i;

    for (let attempt = 1; attempt <= 3; attempt++) {
      await this.createButton.click({ timeout: 15_000, force: true });

      // Variant A: rendered inside a dialog
      const dialog = this.page.getByRole('dialog');
      const optionInDialog = dialog.getByText(optionPattern).first();

      // Variant B: rendered as a popover/portal
      const optionGlobal = this.page.getByText(optionPattern).first();

      const which = await Promise.race([
        optionInDialog.waitFor({ state: 'visible', timeout: 5_000 }).then(() => 'dialog').catch(() => 'none'),
        optionGlobal.waitFor({ state: 'visible', timeout: 5_000 }).then(() => 'global').catch(() => 'none'),
      ]);

      if (which === 'dialog' && await optionInDialog.isVisible().catch(() => false)) {
        await optionInDialog.click({ timeout: 15_000 });
        return;
      }
      if (which === 'global' && await optionGlobal.isVisible().catch(() => false)) {
        await optionGlobal.click({ timeout: 15_000 });
        return;
      }

      await this.page.keyboard.press('Escape').catch(() => {});
      await this.page.waitForTimeout(300);
    }

    throw new Error(`Create menu item not found: ${value}`);
  }

  async openCreateNewPaidPostInProfile(): Promise<void> {
    const origins = new NewPaidPostOriginsPage(this.page);

    // 1) Кнопка Create
    await expect(this.createButton).toBeVisible({ timeout: 15_000 });
    await expect(this.createButton).toBeEnabled({ timeout: 15_000 });
    await this.createButton.click({ timeout: 15_000 });

    // 2) Диалог выбора типа поста
    const dialog = this.page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 15_000 });

    const paidPost = dialog.getByText('Paid post', { exact: true });
    await expect(paidPost).toBeVisible({ timeout: 15_000 });
    await paidPost.click({ timeout: 15_000 });

    await this.page.waitForTimeout(1000);

    const myProfileRow = await this.page
      .locator('button, [role="button"], a')
      .filter({ hasText: /^My profile$/ })
      .all();

    if (myProfileRow.length > 0) {
      // 3) Ждём экран "Choose where to post"
      await expect(myProfileRow[0]).toBeVisible({ timeout: 15_000 });

      // 4) Кликаем "My profile" и ЖДЁМ появления Post title (якорь следующего экрана)
      await Promise.all([
        expect(this.page.getByPlaceholder('Post title')).toBeVisible({ timeout: 15_000 }),
        myProfileRow[0].click({ timeout: 15_000 }),
      ]);
    }
  }



  async goToNewsfeed(): Promise<void> {
    if (!this.newsfeedLink.isVisible()) {
      this.toggle();
    }
    await expect.soft(this.newsfeedLink).toBeVisible();
    await this.newsfeedLink.click();
  }

  async goToChannels(): Promise<void> {
    await expect.soft(this.channelsLink).toBeVisible();
    await this.channelsLink.click();
  }

  async goToReferral(): Promise<void> {
    await expect.soft(this.referralLink).toBeVisible();
    await this.referralLink.click();
  }

  async goToWallet(): Promise<void> {
    await expect.soft(this.walletLink).toBeVisible({ timeout: 5000 });
    await this.walletLink.click({ timeout: 5000 });
  }

  async goToConnections(): Promise<void> {
    await expect.soft(this.connectionsLink).toBeVisible();
    await this.connectionsLink.click();
  }
}
