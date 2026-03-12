import { expect, Locator, Page } from "@playwright/test";

export class PeopleYouMayKnowModal {
  readonly page: Page;
  readonly root: Locator;

  // header / close
  readonly title: Locator;
  readonly closeButton: Locator;

  constructor(page: Page) {
    this.page = page;

    // popup container
    this.root = page.getByRole("dialog", { name: "modal" });
    this.title = this.root.getByRole("heading", { name: "People you may know" });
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

  // ===== Cards (popup) =====
  private cards(): Locator {
    return this.root
      .locator('a[href^="/@"]')
      .locator(
        "xpath=ancestor::div[.//img[contains(@alt,'cover')] and .//*[@data-testid='friend-button']][1]"
      );
  }

  cardByIndex(index: number): Locator {
    return this.cards().nth(index);
  }

  coverInCard(card: Locator): Locator {
    return card.locator('img[alt$="cover"], img[alt*=" cover"]').first();
  }


  avatarInCard(card: Locator): Locator {
    return card.locator('img[alt^="Avatar"], img[alt*="Avatar"]').first();
  }

  nameLinkInCard(card: Locator): Locator {
    return card.locator('a[href^="/@"]').filter({ hasText: /.+/ }).first();
  }

  mutualFriendsInCard(card: Locator): Locator {
    return card.getByText(/mutual friends/i);
  }

  addFriendButtonInCard(card: Locator): Locator {
    return card.getByTestId("friend-button");
  }

  async expectCardVisible(index = 0): Promise<void> {
    const card = this.cardByIndex(index);

    await expect(card).toBeVisible({ timeout: 10_000 });
    await expect(this.coverInCard(card)).toBeVisible();
    await expect(this.avatarInCard(card)).toBeVisible();
    await expect(this.nameLinkInCard(card)).toBeVisible();

    // optional mutual friends
    if (await this.mutualFriendsInCard(card).count()) {
      await expect(this.mutualFriendsInCard(card)).toBeVisible();
    }

    await expect(this.addFriendButtonInCard(card)).toBeVisible();
  }

  async clickAddFriendExpectRequested(index = 0): Promise<void> {
    const card = this.cardByIndex(index);
    const btn = this.addFriendButtonInCard(card);

    if (await btn.getByText(/requested/i).count()) return;

    await btn.click();
    await expect(btn).toContainText(/requested/i);
  }

  async openProfileFromName(index = 0): Promise<void> {
    const card = this.cardByIndex(index);
    const href = await this.nameLinkInCard(card).getAttribute("href");
    if (!href) throw new Error("profile href is null");

    await this.nameLinkInCard(card).click();

    const path = href.split("?")[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    await expect(this.page).toHaveURL(new RegExp(`${path}(\\?.*)?$`, "i"));
  }

  async openProfileFromAvatar(index = 0): Promise<void> {
    const card = this.cardByIndex(index);
    const href = await this.nameLinkInCard(card).getAttribute("href");
    if (!href) throw new Error("profile href is null");

    await this.avatarInCard(card).click();

    const path = href.split("?")[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    await expect(this.page).toHaveURL(new RegExp(`${path}(\\?.*)?$`, "i"));
  }
}
