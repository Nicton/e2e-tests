import { expect, Locator, Page } from "@playwright/test";

/**
 * Success modal после успешной отправки доната.
 * Важно: модалка имеет aria-label="modal" и role="dialog".
 */
export class DonationSuccessModal {
  readonly page: Page;

  readonly dialog: Locator;

  readonly closeButton: Locator;
  readonly title: Locator;
  readonly description: Locator;

  readonly gotItButton: Locator;

  constructor(page: Page) {
    this.page = page;

    this.dialog = page.getByRole("dialog", { name: "modal" });

    this.closeButton = this.dialog.getByRole("button", { name: "Close" });

    this.title = this.dialog.getByText("Donation sent!");
    this.description = this.dialog.getByText(
      /Thanks for supporting this creator — you just made their day/i
    );

    this.gotItButton = this.dialog.getByRole("button", { name: "Got it!" });
  }

  async waitForOpen(): Promise<void> {
    await expect.soft(this.dialog).toBeVisible();
    await expect.soft(this.title).toBeVisible();
    await expect.soft(this.description).toBeVisible();
    await expect.soft(this.gotItButton).toBeVisible();
  }

  async confirm(): Promise<void> {
    await this.gotItButton.click();
    await expect.soft(this.dialog).toBeHidden();
  }

  async close(): Promise<void> {
    await this.closeButton.click();
    await expect.soft(this.dialog).toBeHidden();
  }

  async expectTexts(): Promise<void> {
    await expect.soft(this.title).toHaveText("Donation sent!");
    await expect.soft(this.description).toBeVisible();
  }
}
