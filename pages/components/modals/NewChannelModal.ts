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
    this.freeToggle = this.root.locator('//input[@id="free"]/..');
    this.paidToggle = this.root.locator('//input[@id="paid"]/..');

    // Радио-кнопки берём по роли и отображаемому тексту (label даёт accessible name)
    this.publicRadio = this.root.locator('//span[normalize-space(.)="Public"]');
    this.privateRadio = this.root.locator('//span[normalize-space(.)="Private"]');

    this.oneTimePaymentRadio = this.root.getByText(/^One-time payment$/i).first();
    this.subscriptionRadio = this.root.getByText(/^Subscription$/i).first();

    this.dontShowAgainCheckbox = this.root.locator('#show_again');

    this.createButton = this.root.getByRole('button', { name: /^Create$/ }).first();
  }

  async close(): Promise<void> {
    await expect.soft(this.closeButton).toBeVisible();
    await this.closeButton.click();
    await expect.soft(this.root).toBeHidden();
  }

  async setDontShowAgain(checked: boolean): Promise<void> {
    await expect(this.dontShowAgainCheckbox).toBeVisible({ timeout: 15_000 });
    if (checked) await this.dontShowAgainCheckbox.check({ timeout: 15_000, force: true });
    else await this.dontShowAgainCheckbox.uncheck({ timeout: 15_000, force: true });
  }

  /**
   * Включить "free" и выбрать Public/Private
   */
  async chooseFree(kind: 'public' | 'private'): Promise<void> {
    await expect(this.freeToggle).toBeVisible({ timeout: 15_000 });
    await this.freeToggle.click({ timeout: 15_000, force: true });

    // В некоторых UI при переключении free/paid может быть анимация/перерисовка
    if (kind === 'public') {
      await expect(this.publicRadio).toBeVisible({ timeout: 15_000 });
      await this.publicRadio.click({ timeout: 15_000, force: true });
    } else {
      await expect(this.privateRadio).toBeVisible({ timeout: 15_000 });
      await this.privateRadio.click({ timeout: 15_000, force: true });
    }
  }

  /**
   * Включить "paid" и выбрать One-time payment / Subscription
   */
  async choosePaid(kind: 'One-time payment' | 'Subscription'): Promise<void> {
    await expect(this.paidToggle).toBeVisible({ timeout: 15_000 });
    await this.paidToggle.click({ timeout: 15_000, force: true }); // включает paid

    if (kind === 'One-time payment') {
      await expect(this.oneTimePaymentRadio).toBeVisible({ timeout: 15_000 });
      await this.oneTimePaymentRadio.click({ timeout: 15_000, force: true });
    } else {
      await expect(this.subscriptionRadio).toBeVisible({ timeout: 15_000 });
      await this.subscriptionRadio.click({ timeout: 15_000, force: true });
    }
  }

  async submitCreate(): Promise<void> {
    await expect(this.createButton).toBeVisible({ timeout: 15_000 });
    await expect(this.createButton).toBeEnabled({ timeout: 15_000 });
    await this.createButton.click({ timeout: 15_000 });
  }
}
