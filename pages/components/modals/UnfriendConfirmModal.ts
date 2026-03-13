import { expect, Locator, Page } from "@playwright/test";

export class UnfriendConfirmModal {
  readonly page: Page;

  readonly titleText: Locator;
  readonly closeButton: Locator;

  readonly unfriendButton: Locator;
  readonly cancelButton: Locator;

  // dialog root, scoped by unique button testids
  readonly root: Locator;

  constructor(page: Page) {
    this.page = page;

    this.root = page
      .getByRole("dialog", { name: "modal" })
      .filter({ has: page.getByTestId("unfriend-button") })
      .filter({ has: page.getByTestId("cancel-button") })
      .first();

    this.titleText = this.root.locator("span").filter({ hasText: /Are you sure you want to unfriend/i }).first();

    this.closeButton = this.root.getByTestId("modal-close-button").first();
    this.unfriendButton = this.root.getByTestId("unfriend-button").first();
    this.cancelButton = this.root.getByTestId("cancel-button").first();
  }

  async expectVisible(friendName?: string, timeout = 10_000): Promise<void> {
    await expect(this.root).toBeVisible({ timeout });
    await expect(this.titleText).toBeVisible({ timeout });

    if (friendName) {
      await expect(
        this.root.getByText(new RegExp(`unfriend\\s+${friendName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i"))
      ).toBeVisible({ timeout });
    }

    await expect(this.unfriendButton).toBeVisible({ timeout });
    await expect(this.cancelButton).toBeVisible({ timeout });
  }

  async clickUnfriend(): Promise<void> {
    await this.unfriendButton.click();
    await expect(this.root).toHaveCount(0);
  }

  async clickCancel(): Promise<void> {
    await this.cancelButton.click();
    await expect(this.root).toHaveCount(0);
  }

  async closeByX(): Promise<void> {
    await this.closeButton.click();
    await expect(this.root).toHaveCount(0);
  }
}
