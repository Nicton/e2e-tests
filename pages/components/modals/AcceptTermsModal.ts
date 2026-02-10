import { expect, Locator, Page } from '@playwright/test';

export class AcceptTermsModal {
  private readonly page: Page;

  // Root
  readonly dialog: Locator;

  // Content
  readonly title: Locator;
  readonly acceptTermsAndPrivacyCheckbox: Locator;

  // Actions
  readonly acceptButton: Locator;
  readonly readMoreButton: Locator;

  constructor(page: Page) {
    this.page = page;

    this.dialog = page.getByRole('dialog');
    this.title = this.dialog.locator('.font-open.text-darkGreen');

    this.acceptTermsAndPrivacyCheckbox = this.dialog.locator('#accept_terms_and_privacy');

    this.acceptButton = this.dialog.getByRole('button', { name: 'Accept' });
    this.readMoreButton = this.dialog.getByRole('button', { name: 'Read more' });
  }

  async expectVisible(timeout = 10_000): Promise<void> {
    await expect.soft(this.dialog).toBeVisible({ timeout });
  }

  async expectHidden(timeout = 10_000): Promise<void> {
    await expect.soft(this.dialog).toBeHidden({ timeout });
  }

  async isVisible(timeout = 1_000): Promise<boolean> {
    try {
      await this.dialog.waitFor({ state: 'visible', timeout });
      return true;
    } catch {
      return false;
    }
  }

  async acceptTermsCheckbox(timeout = 10_000): Promise<void> {
    if (await this.acceptTermsAndPrivacyCheckbox.isVisible({timeout: 2000})) {
      await this.expectVisible(timeout);
      await this.acceptTermsAndPrivacyCheckbox.scrollIntoViewIfNeeded();
      await this.acceptTermsAndPrivacyCheckbox.click({ timeout });
      await expect.soft(this.acceptTermsAndPrivacyCheckbox).toBeChecked({ timeout });
    }
  }

  /**
   * Нажать Accept и дождаться закрытия модалки.
   */
  async clickAcceptAndWaitClose(timeout = 10_000): Promise<void> {
    await this.expectVisible(timeout);

    // На некоторых реализациях Accept disabled до checked
    if (!(await this.acceptTermsAndPrivacyCheckbox.isChecked())) {
      await this.acceptTermsCheckbox(timeout);
    }

    await expect.soft(this.acceptButton).toBeEnabled({ timeout });
    await this.acceptButton.click({ timeout });

    // Ожидаем закрытия
    await this.expectHidden(timeout);
  }

  /**
   * "One-liner": отметить галочку и нажать Accept.
   */
  async acceptAndContinue(timeout = 10_000): Promise<void> {
    await this.acceptTermsCheckbox(timeout);
    await this.acceptButton.click({ timeout });
  }
}
