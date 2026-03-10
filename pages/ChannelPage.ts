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
  readonly pendingRequests: Locator;
  readonly countOfSubscribers: Locator;
  readonly startNewPostCard: Locator;
  readonly channelFollowButton: Locator;
  readonly channelFollowingButton: Locator;
  readonly acceptChannelFollowRequestButton: Locator;
  readonly getAccessButton: Locator;
  readonly channelSubscribeButton: Locator;
  
  readonly subscribersButton: Locator;
  readonly subscribeButton: Locator;
  readonly ownerLink: Locator;
  readonly donateButtonInCard: Locator;
  readonly showMoreButton: Locator;
  readonly showMoreAndPaidPartButton: Locator;
  readonly payButton: Locator;

  // --- Feed (center) ---
  readonly feed: Locator;
  readonly posts: Locator;
  readonly accessWillBeAvailableSoon: Locator;

  constructor(page: Page) {
    this.page = page;

    this.channelCard = page.locator('div.static').first();
    this.startNewPostCard = page.locator('[data-testid="start-new-post"], .sticky').or(page.getByRole("button", { name: /intro post/i }));
    this.channelName = this.channelCard.locator("h2").first();
    this.channelHandle = this.channelCard.locator("span").filter({ hasText: /^@/ }).first();
    this.lockIcon = this.channelCard.locator('[data-testid="channel-lock-icon"], span.w-5.h-5');
    this.paidChannel = this.channelCard.locator('[data-testid="paid-channel-icon"], span.w-5.h-5');
    this.editChannelButton = this.channelCard.locator('[data-testid="edit-channel"], [aria-label="Edit channel"]');
    this.pendingRequests = this.page.locator('[href*="requests"]');
    this.countOfSubscribers = this.channelCard.locator('[data-testid="subscribers-count"], button.group span').first();

    this.channelFollowButton = this.page.locator('[data-testid="channel-follow-button"], [data-testid="followButtonAndSubscriberCount"] button').first();
    this.channelFollowingButton = this.channelCard.getByRole("button", {name: /^(following)$/i });
    this.acceptChannelFollowRequestButton = this.page.getByTestId('ok-button');
    this.channelSubscribeButton = this.page.getByTestId('channel-subscribe-button');
    this.getAccessButton = this.page.getByTestId('get-access-button');

      // "subscribers" рядом с числами
    this.subscribersButton = this.channelCard.getByRole("button", { name: /subscribers/i });
    this.subscribeButton = this.page.getByTestId('subscribe-button');

    // Owner block: ссылка на владельца (внизу карточки)
    this.ownerLink = this.channelCard.getByRole("link").filter({ hasText: /owner/i }).first();

    // Donate в карточке (внизу)
    this.donateButtonInCard = this.page.getByTestId('donateButton').first();
    this.showMoreButton = this.page.getByTestId('show-more-button').last();
    this.showMoreAndPaidPartButton = this.page.locator('.secondary-text.text-white').last();
   
    this.payButton = page.getByTestId('pay-button');

    // Feed
    this.feed = page.locator(".feed-container").first();
    this.posts = this.feed.locator('article[data-post-id]');
    this.accessWillBeAvailableSoon = this.page.locator('.text-brand-primary').last();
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
    await expect.soft(this.channelCard).toBeVisible();
    await expect.soft(this.channelName).toBeVisible();
    await expect.soft(this.channelFollowButton).toBeVisible();
    await expect.soft(this.feed).toBeVisible();
  }

  /**
   * Ключевой метод: клик "Подписаться" (Follow) в карточке канала.
   * ВАЖНО: мы кликаем именно button внутри channelCard — не "Follow" внутри поста.
   */
  async clickFollowChannel() {
    await this.channelCard.scrollIntoViewIfNeeded();
    await expect.soft(this.channelFollowButton).toBeVisible();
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
      await expect.soft(this.channelFollowButton).not.toHaveText(/^(follow)$/i);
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
    await expect.soft(btn).toBeVisible();
    await btn.click();
  }

  async clickFollowInFirstPost() {
    const btn = this.feed.getByRole("button", { name: /^(follow)$/i }).first();
    await expect.soft(btn).toBeVisible();
    await btn.click();
  }

  async expectChannelCardValid() {
    const card = this.channelCard;

    await expect(card.locator("h2")).toBeVisible(); // channel name
    await expect(card.locator("span").filter({ hasText: /^@/ })).toBeVisible(); // handle
    await expect(card.locator("img")).toBeVisible(); // avatar
    await expect(this.donateButtonInCard).toBeVisible(); // donate button
    await expect(this.countOfSubscribers).toBeVisible();

    const categories = card.locator("span[data-testid='channelCategory']");
    if ((await categories.count()) > 0) {
      for (let i = 0; i < await categories.count(); i++) {
        const text = (await categories.nth(i).textContent())?.trim();
        expect(text).toBeTruthy();
      }
    } else {
    }

    const description = card.locator("div[data-testid='channel-description']");
    const descText = (await description.textContent())?.trim();
    if (descText) expect(descText).toBeTruthy();
  }
}
