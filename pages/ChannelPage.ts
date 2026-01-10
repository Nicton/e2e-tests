import { expect, Locator, Page } from "@playwright/test";

export class ChannelPage {
  readonly page: Page;

  // --- Left sidebar: channel card ---
  readonly channelCard: Locator;
  readonly channelName: Locator;
  readonly channelHandle: Locator;
  readonly lockIcon: Locator;
  readonly paidChannel: Locator;
  readonly editChannelButton: Locator;

  readonly startNewPostCard: Locator;
  // ВАЖНО: "Подписаться" (Follow) именно в карточке канала (не в посте)
  readonly channelFollowButton: Locator;

  readonly subscribersButton: Locator;
  readonly ownerLink: Locator;
  readonly donateButtonInCard: Locator;

  // --- Feed (center) ---
  readonly feed: Locator;
  readonly posts: Locator;

  constructor(page: Page) {
    this.page = page;

    this.channelCard = page.locator("div.bg-white.rounded-3xl.overflow-hidden").first();
    this.startNewPostCard = page.locator(".sticky");
    this.channelName = this.channelCard.locator("h2").first();
    this.channelHandle = this.channelCard.locator("span").filter({ hasText: /^@/ }).first();
    this.lockIcon = this.channelCard.locator('span.w-5.h-5'); //TODO: Add test-id!
    this.paidChannel = this.channelCard.locator('span.w-5.h-5'); //TODO: Add test-id!
    this.editChannelButton = this.channelCard.locator('[aria-label="Edit channel"]');

    this.channelFollowButton = this.channelCard.getByRole("button", {
      name: /^(follow)$/i,
    });

    // "subscribers" рядом с числами
    this.subscribersButton = this.channelCard.getByRole("button", { name: /subscribers/i });

    // Owner block: ссылка на владельца (внизу карточки)
    this.ownerLink = this.channelCard.getByRole("link").filter({ hasText: /owner/i }).first();

    // Donate в карточке (внизу)
    this.donateButtonInCard = this.channelCard.getByRole("button", { name: /donate/i });

    // Feed
    this.feed = page.locator(".feed-container").first();
    this.posts = this.feed.locator('article[data-post-id]');
  }

  async goto(params: { url?: string; handle?: string; dk?: string }) {
    if (params.url) {
      await this.page.goto(params.url);
      return;
    }
    if (!params.handle) throw new Error("ChannelPublicPage.goto: provide url or handle");
    const dkQuery = params.dk ? `?dk=${encodeURIComponent(params.dk)}` : "";
    await this.page.goto(`/@${params.handle}${dkQuery}`);
  }

  async expectLoaded() {
    await expect(this.channelCard).toBeVisible();
    await expect(this.channelName).toBeVisible();
    await expect(this.channelFollowButton).toBeVisible();
    await expect(this.feed).toBeVisible();
  }

  /**
   * Ключевой метод: клик "Подписаться" (Follow) в карточке канала.
   * ВАЖНО: мы кликаем именно button внутри channelCard — не "Follow" внутри поста.
   */
  async clickFollowChannel() {
    await this.channelCard.scrollIntoViewIfNeeded();
    await expect(this.channelFollowButton).toBeVisible();
    await this.channelFollowButton.click();
  }

  /**
   * Идемпотентно: подписаться, только если кнопка сейчас "Follow/Подписаться".
   * (Если после подписки текст меняется на "Following/Unfollow" — метод не будет кликать повторно.)
   */
  async ensureFollowed() {
    await this.channelCard.scrollIntoViewIfNeeded();

    const label = (await this.channelFollowButton.textContent())?.trim().toLowerCase() ?? "";
    const isCurrentlyFollow = label === "follow";

    if (isCurrentlyFollow) {
      await this.channelFollowButton.click();
      // Мягкое ожидание UI-реакции: обычно меняется текст/состояние
      await expect(this.channelFollowButton).not.toHaveText(/^(follow)$/i);
    }
  }

  // --- Posts helpers (если нужно отличать Follow внутри поста) ---
  postById(postId: string): Locator {
    return this.feed.locator(`article[data-post-id="${postId}"]`);
  }

  postFollowButton(postId: string): Locator {
    // Внутри article тоже есть кнопка Follow — она другая, поэтому отдельно
    return this.postById(postId).getByRole("button", { name: /^(follow)$/i });
  }

  async clickFollowInPost(postId: string) {
    const btn = this.postFollowButton(postId);
    await expect(btn).toBeVisible();
    await btn.click();
  }
}
