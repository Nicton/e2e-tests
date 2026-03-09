import type { Locator, Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { CreateChannelPage } from '../../CreateChannelPage';

export class NewChannelModal {
  readonly page: Page;
  readonly root: Locator;

  // Top controls
  readonly closeButton: Locator;
  readonly title: Locator;

  // Unlock toggles
  readonly freeToggle: Locator; // checkbox id="free"
  readonly paidToggle: Locator; // checkbox id="paid"

  // Free options (radio name="type")
  readonly publicRadio: Locator;
  readonly privateRadio: Locator;

  // Paid options (radio name="type")
  readonly oneTimePaymentRadio: Locator;
  readonly subscriptionRadio: Locator;

  // Footer options
  readonly dontShowAgainCheckbox: Locator;

  // Action buttons
  readonly createButton: Locator;

  constructor(page: Page) {
    this.page = page;

    // Корень модалки: role + aria-label (самый стабильный якорь из того, что есть)
    this.root = page.getByRole('dialog', { name: 'modal' }).first();

    this.closeButton = this.root.getByRole('button', { name: 'Close' }).first();
    this.title = this.root.getByRole('heading', { name: /^New channel$/i }).first();

    // Toggle checkboxes по id + label(for=...)
    this.freeToggle = this.page.locator('//input[@id="free"]/..');
    this.paidToggle = this.page.locator('//input[@id="paid"]/..');

    // Радио-кнопки берём по роли и отображаемому тексту (label даёт accessible name)
    this.publicRadio = this.page.locator('//span[normalize-space(.)="Public"]');
    this.privateRadio = this.page.locator('//span[normalize-space(.)="Private"]');

    this.oneTimePaymentRadio = this.page.getByText(/^One-time payment$/i).first();
    this.subscriptionRadio = this.page.getByText(/^Subscription$/i).first();

    this.dontShowAgainCheckbox = this.root.locator('#show_again');

    this.createButton = this.root.getByRole('button', { name: /^Create$/ }).first();
  }

  async close(): Promise<void> {
    await expect.soft(this.closeButton).toBeVisible();
    await this.closeButton.click();
    await expect.soft(this.root).toBeHidden();
  }

  async setDontShowAgain(checked: boolean): Promise<void> {
    await expect.soft(this.dontShowAgainCheckbox).toBeVisible();
    if (checked) await this.dontShowAgainCheckbox.check();
    else await this.dontShowAgainCheckbox.uncheck();
  }

  /**
   * Включить "free" и выбрать Public/Private
   */
  async chooseFree(kind: 'public' | 'private'): Promise<void> {
    await expect.soft(this.freeToggle).toBeVisible();
    await this.freeToggle.click();

    // В некоторых UI при переключении free/paid может быть анимация/перерисовка
    if (kind === 'public') {
      await expect.soft(this.publicRadio).toBeVisible();
      await this.publicRadio.click();
    } else {
      await expect.soft(this.privateRadio).toBeVisible();
      await this.privateRadio.click();
    }
  }

  /**
   * Включить "paid" и выбрать One-time payment / Subscription
   */
  async choosePaid(kind: 'One-time payment' | 'Subscription'): Promise<void> {
    await expect.soft(this.paidToggle).toBeVisible();
    await this.paidToggle.click(); // включает paid

    if (kind === 'One-time payment') {
      await expect.soft(this.oneTimePaymentRadio).toBeVisible();
      await this.oneTimePaymentRadio.click();
    } else {
      await expect.soft(this.subscriptionRadio).toBeVisible();
      await this.subscriptionRadio.click();
    }
  }

  async submitCreate(): Promise<void> {
    await expect.soft(this.createButton).toBeEnabled();
    await this.createButton.click();
  }
}
