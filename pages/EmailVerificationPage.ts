import type { Page, Locator } from '@playwright/test';
import { expect } from '@playwright/test';

export class EmailVerificationPage {
  readonly page: Page;

  readonly codeInput: Locator;
  readonly title: Locator;

  constructor(page: Page) {
    this.page = page;

    this.title = page.getByRole('heading', { name: /verify|verification|confirm/i }).or(
      page.locator('[data-testid="verification-title"], [data-test="verification-title"]')
    );
    this.codeInput = page
      .locator('input[name="code"], input[name="otp"], input[name="verificationCode"]')
      .or(page.getByLabel(/code|otp|verification/i))
      .or(page.locator('input[autocomplete="one-time-code"]'))
      .or(page.locator('[data-testid="verification-code"], [data-test="verification-code"]'));
  }

  async assertDisplayed(): Promise<void> {
    const hasTitle = (await this.title.count()) > 0;
    const hasCode = (await this.codeInput.count()) > 0;

    if (!hasTitle && !hasCode) {
      throw new Error('Email verification page not detected: no title and no code input found.');
    }

    if (hasTitle) await expect.soft(this.title.first()).toBeVisible();
    if (hasCode) await expect.soft(this.codeInput.first()).toBeVisible();
  }
}
