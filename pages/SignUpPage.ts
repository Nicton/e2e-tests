import type { Page, Locator } from '@playwright/test';
import { expect } from '@playwright/test';
import { fieldByLabelOrName } from '../utils/selectors';

export class SignUpPage {
  readonly page: Page;

  readonly submitButton: Locator;

  constructor(page: Page) {
    this.page = page;

    this.submitButton = page.getByText('Next');
  }

  async assertOpened(): Promise<void> {
    await expect.soft(this.submitButton).toBeVisible();
  }

  async submit(): Promise<void> {
    await expect.soft(this.submitButton).toBeEnabled();
    await this.submitButton.click();
    await this.page.waitForTimeout(10_000);
  }
}
