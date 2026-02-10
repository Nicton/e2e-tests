import type { Page, Locator } from '@playwright/test';
import { expect } from '@playwright/test';

export class HomePage  {
  readonly page: Page;
  readonly signUpButton: Locator;
  readonly headerWalletValuesTag: string = 'header .group span';


 readonly loader: Locator;
  constructor(page: Page) {
    this.page = page;

    this.loader = page.getByTestId('loaderTag').or(page.getByTestId('global-loader'));
    this.signUpButton = page.getByTestId('status-indicator-guest');
  }

  async open(): Promise<void> {
    await this.page.goto(`https://${process.env.ENVIROMENT}.sociala.online/auth/login`, { waitUntil: 'domcontentloaded' });
  }

  async goToSignUp(): Promise<void> {
    await expect.soft(this.signUpButton).toBeVisible();
    await this.signUpButton.click();
  }

  async getWalletAmount(): Promise<string> {
    return await this.page.locator(this.headerWalletValuesTag).first().textContent.toString();
  }

  async getLightningAmount(): Promise<string> {
    return await this.page.locator(this.headerWalletValuesTag).last().textContent.toString();
  }
  
  async waitForLoaderToDisappear(timeoutMs = 15_000): Promise<void> {
    await this.loader.first().waitFor({ state: 'hidden', timeout: timeoutMs });
  }
}
