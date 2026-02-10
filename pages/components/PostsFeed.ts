import { expect, type Locator, type Page } from "@playwright/test";
import { PostCard } from "./PostCard";

export class PostsFeed {
  constructor(private readonly page: Page) {}

  get cards(): Locator {
    return this.page.locator('article[data-post-id]');
  }

  async count(): Promise<number> {
    return await this.cards.count();
  }

  cardAt(index: number): PostCard {
    return new PostCard(this.page, this.cards.nth(index));
  }

  lastCard(): PostCard {
    return new PostCard(this.page, this.cards.last());
  }

  cardById(postId: string): PostCard {
    return new PostCard(this.page, this.page.locator(`article[data-post-id="${postId}"]`).first());
  }

  async allPostIds(): Promise<string[]> {
    const n = await this.count();
    const ids: string[] = [];
    for (let i = 0; i < n; i++) {
      const id = await this.cards.nth(i).getAttribute("data-post-id");
      if (id) ids.push(id);
    }
    return ids;
  }

  async ensureVisibleById(postId: string): Promise<PostCard> {
    const card = this.cardById(postId);
    await card.root.scrollIntoViewIfNeeded();
    await expect.soft(card.root).toBeVisible();
    return card;
  }

  async indexOf(postId: string): Promise<number> {
    const ids = await this.allPostIds();
    const idx = ids.indexOf(postId);
    if (idx === -1) throw new Error(`PostsFeed: postId not found in current DOM: ${postId}`);
    return idx;
  }

  async nextFrom(postId: string): Promise<PostCard> {
    const idx = await this.indexOf(postId);
    const nextIdx = idx + 1;
    const total = await this.count();
    if (nextIdx >= total) throw new Error(`PostsFeed: no next post after index=${idx} (total=${total})`);
    const next = this.cardAt(nextIdx);
    await next.root.scrollIntoViewIfNeeded();
    return next;
  }

  async prevFrom(postId: string): Promise<PostCard> {
    const idx = await this.indexOf(postId);
    const prevIdx = idx - 1;
    if (prevIdx < 0) throw new Error(`PostsFeed: no previous post before index=${idx}`);
    const prev = this.cardAt(prevIdx);
    await prev.root.scrollIntoViewIfNeeded();
    return prev;
  }
}
