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

    this.title = this.dialog.getByText("Donation sent!", { exact: true });
    this.description = this.dialog.getByText(
      /Thanks for supporting this creator — you just made their day/i
    );

    this.gotItButton = this.dialog.getByRole("button", { name: "Got it!" });
  }

  async waitForOpen(): Promise<void> {
    await expect(this.dialog).toBeVisible();
    await expect(this.title).toBeVisible();
    await expect(this.description).toBeVisible();
    await expect(this.gotItButton).toBeVisible();
  }

  async confirm(): Promise<void> {
    await this.gotItButton.click();
    await expect(this.dialog).toBeHidden();
  }

  async close(): Promise<void> {
    await this.closeButton.click();
    await expect(this.dialog).toBeHidden();
  }

  async expectTexts(): Promise<void> {
    await expect(this.title).toHaveText("Donation sent!");
    await expect(this.description).toBeVisible();
  }
}
