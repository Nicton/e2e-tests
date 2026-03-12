import { expect, Locator, Page } from "@playwright/test";

export class BasedOnYourInterestsModal {
  readonly page: Page;
  readonly root: Locator;

  readonly title: Locator;
  readonly closeButton: Locator;

  constructor(page: Page) {
    this.page = page;

    // modal container
    this.root = page.getByRole("dialog", { name: "modal" });
    this.title = this.root.getByRole("heading", { name: "Based on your interests" });
    this.closeButton = this.root.getByTestId("modal-close-button");
  }

  async expectVisible(timeout = 10_000): Promise<void> {
    await expect(this.root).toBeVisible({ timeout });
    await expect(this.title).toBeVisible({ timeout });
  }

  async close(): Promise<void> {
    await this.closeButton.click();
    await expect(this.root).toHaveCount(0);
  }

  // ----- Cards -----
  private cards(): Locator {
    // card must contain profile link "/@..." and follow button
    return this.root
      .locator('a[href^="/@"]')
      .locator(
        "xpath=ancestor::div[.//*[@data-testid='follow-button']][1]"
      );
  }

  cardByIndex(index: number): Locator {
    return this.cards().nth(index);
  }

  coverInCard(card: Locator): Locator {
    // cover can be <img alt="... cover"> OR SVG placeholder (no img)
    return card.locator('img[alt$="cover"], img[alt*=" cover"], svg').first();
  }

  avatarInCard(card: Locator): Locator {
    // avatar can be <img alt="Avatar ..."> OR SVG placeholder
    return card.locator('img[alt^="Avatar"], img[alt*="Avatar"], svg').nth(1);
  }

  nameLinkInCard(card: Locator): Locator {
    return card.locator('a[href^="/@"]').filter({ hasText: /.+/ }).first();
  }

  followButtonInCard(card: Locator): Locator {
    return card.getByTestId("follow-button").first();
  }

  async expectCardVisible(index = 0): Promise<void> {
    const card = this.cardByIndex(index);

    await expect(card).toBeVisible({ timeout: 10_000 });
    await expect(this.nameLinkInCard(card)).toBeVisible();
    await expect(this.followButtonInCard(card)).toBeVisible();

    // cover/avatar можуть бути svg placeholders, тому просто перевіряємо що є хоч якийсь media
    await expect(this.coverInCard(card)).toBeVisible();
    await expect(this.avatarInCard(card)).toBeVisible();
  }

  async openProfileFromName(index = 0): Promise<void> {
    const card = this.cardByIndex(index);
    const href = await this.nameLinkInCard(card).getAttribute("href");
    if (!href) throw new Error("profile href is null");

    await this.nameLinkInCard(card).click();

    const path = href.split("?")[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    await expect(this.page).toHaveURL(new RegExp(`${path}(\\?.*)?$`, "i"));
  }

  async clickFollow(index = 0): Promise<void> {
    const card = this.cardByIndex(index);
    await this.followButtonInCard(card).click();
  }

  async clickFollowExpectFollowing(index = 0): Promise<void> {
    const card = this.cardByIndex(index);
    const btn = this.followButtonInCard(card);

    if (await btn.getByText(/following/i).count()) return;

    await btn.click();
    await expect(btn).toContainText(/following/i);
  }

  async expectFollowButtonIsFollowing(index = 0): Promise<void> {
    const card = this.cardByIndex(index);
    await expect(this.followButtonInCard(card)).toContainText(/following/i);
  }

}
