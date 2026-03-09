import { expect, Locator, Page } from "@playwright/test";

export class ForYouChannelsModal {
  readonly page: Page;

  // Modal root
  readonly modal: Locator;
  readonly title: Locator;
  readonly closeButton: Locator;

  // Scroll/content
  readonly scrollWrapper: Locator;
  readonly cardsGrid: Locator;
  readonly cards: Locator;

  // Card internals
  readonly channelLinks: Locator;
  readonly followButtons: Locator;

  constructor(page: Page) {
    this.page = page;

    // Найстабільніше: dialog + title text
    this.modal = page.locator('div[role="dialog"][aria-modal="true"]');
    this.title = this.modal.getByText("For you", { exact: true });

    this.closeButton = this.modal.getByTestId("modal-close-button");

    this.scrollWrapper = this.modal.locator(".scroll-wrapper");
    this.cardsGrid = this.modal.locator(".grid");
    this.cards = this.cardsGrid.locator("> div");

    // Канал в картці
    this.channelLinks = this.modal.locator('a[href^="/@"]');

    // Якщо кнопки follow мають testid (як на сторінці) — використовуємо його
    this.followButtons = this.modal.getByTestId("declined-follow-status-button");
  }

  async waitForOpen() {
    await expect(this.modal).toBeVisible();
    await expect(this.title).toBeVisible();
  }

  async close() {
    await this.closeButton.click();
    await expect(this.modal).toBeHidden();
  }

  async assertHasCards(minCount = 1) {
    await expect(this.cards).toHaveCount(minCount);
  }

  async openChannelByIndex(index: number) {
    await this.channelLinks.nth(index).click();
  }

  async followByIndex(index: number) {
    await this.followButtons.nth(index).click();
  }

  async scrollToBottom() {
    await this.scrollWrapper.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
  }
}