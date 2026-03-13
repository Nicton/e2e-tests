import { expect, type Locator, type Page } from '@playwright/test';
import { EmojiPicker } from './components/EmojiPicker';

/**
 * Page Object: Newsfeed
 *
 * Root container (as requested by Aleh):
 *   <div class="relative w-full flex flex-col flex-1 min-h-0 ">
 *
 * Inside it, the main feed list is:
 *   .feed-container ...
 * with post cards:
 *   article[data-post-id]
 */
export class NewsFeedPage {
  readonly page: Page;

  // Root requested by Aleh
  readonly root: Locator;

  // Main feed column
  readonly feedContainer: Locator;
  readonly postArticles: Locator;

  constructor(page: Page) {
    this.page = page;

    this.root = page.locator('div.relative.w-full.flex.flex-col.flex-1.min-h-0').first();
    this.feedContainer = this.root.locator('.feed-container').first();

    // In DOM snapshot, posts are wrapped in: <div data-post-id> <article data-post-id>
    this.postArticles = this.feedContainer.locator('article[data-post-id]');
  }

  async goto(): Promise<void> {
    // In this project, Newsfeed is the home page.
    // Keep current dk query param if present.
    const dk = new URL(this.page.url()).searchParams.get('dk');
    const dkPart = dk ? `?dk=${encodeURIComponent(dk)}` : '';
    await this.page.goto(`/${dkPart}`, { waitUntil: 'domcontentloaded' });
    await this.assertLoaded();
  }

  async assertLoaded(): Promise<void> {
    await expect(this.root).toBeVisible({ timeout: 20_000 });
    await expect(this.feedContainer).toBeVisible({ timeout: 20_000 });
  }

  /**
   * Find a post card by its visible title (h2).
   * This allows deterministic targeting by title.
   */
  postByTitle(title: string): NewsfeedPostCard {
    const article = this.postArticles.filter({
      has: this.page.getByRole('heading', { level: 2, name: title }),
    }).first();
    return new NewsfeedPostCard(this.page, article);
  }

  /**
   * Find a post card by `data-post-id`.
   */
  postById(postId: string): NewsfeedPostCard {
    const article = this.feedContainer.locator(`article[data-post-id="${postId}"]`).first();
    return new NewsfeedPostCard(this.page, article);
  }

  async listVisiblePostTitles(): Promise<string[]> {
    const titles = this.postArticles.locator('h2').allTextContents();
    return (await titles).map((t) => t.trim()).filter(Boolean);
  }

  async getFirstPost(): Promise<NewsfeedPostCard> {
    const first = this.postArticles.first();
    await expect(first).toBeVisible({ timeout: 20_000 });
    return new NewsfeedPostCard(this.page, first);
  }
}

/**
 * Post card context object.
 * All interactions are scoped to the конкретный article[data-post-id].
 */
export class NewsfeedPostCard {
  readonly page: Page;
  readonly root: Locator;

  readonly title: Locator;

  // Actions area (Like/Dislike/Share/Copy/Donate etc.)
  readonly actionsRow: Locator;
  readonly likeButton: Locator;
  readonly dislikeButton: Locator;
  readonly shareButton: Locator;
  readonly copyLinkButton: Locator;
  readonly donateButton: Locator;

  // Reactions counter (heart pill) — often opens details popup
  readonly reactionsCounter: Locator;

  // Comment area + editor + emoji trigger
  readonly commentBox: Locator;
  readonly commentStub: Locator;
  readonly commentInput: Locator;
  readonly commentEditor: Locator;
  readonly viewMoreCommentsButton: Locator;
  readonly emojiButton: Locator;
  readonly submitCommentButton: Locator;

  constructor(page: Page, root: Locator) {
    this.page = page;
    this.root = root;

    this.title = this.root.locator('h2').first();

    // Action chips are clickable divs with visible text Like/Dislike/Share
    this.actionsRow = this.root.locator('div').filter({ has: this.root.getByText(/Like|Dislike|Share|Copy/i) }).first();

    this.likeButton = this.root.getByText(/^Like$/).first().or(this.root.locator('div').filter({ hasText: /^Like$/ }).first());
    this.dislikeButton = this.root.getByText(/^Dislike$/).first().or(this.root.locator('div').filter({ hasText: /^Dislike$/ }).first());
    this.shareButton = this.root.getByText(/^Share$/).first();

    this.copyLinkButton = this.root.getByTestId('copy-link-button').first();
    this.donateButton = this.root.getByTestId('donateButton').first();

    // Heart pill counter component near bottom:
    // It's a group with number (e.g. 11)
    this.reactionsCounter = this.root.locator('div').filter({ has: this.root.locator('svg') }).filter({ has: this.root.locator('div.text-sm') }).first();

    // Comment box can be rendered in 2 variants:
    // - Newer: [data-testid="comment-mention-input"]
    // - Older: stub text "Add a comment..." with DraftJS editor mounted globally ([data-editor="editor"]).
    this.commentBox = this.root.getByTestId('comment-mention-input').first();
    // Match the stub text exactly to avoid collisions with other "Add" labels.
    this.commentStub = this.root.getByText('Add a comment...', { exact: true }).first();

    // Newer variant: DraftJS contenteditable lives inside comment-mention-input
    this.commentInput = this.commentBox.locator('div[contenteditable="true"][role="combobox"], .public-DraftEditor-content[contenteditable="true"]').first();

    // Older variant: DraftJS editor can be mounted with data-editor="editor" (sometimes outside the card subtree)
    this.commentEditor = this.page.locator('[data-editor="editor"]').first();

    // When there are hidden comments, this appears:
    // <button data-testid="view-more-button">View N more comments</button>
    // Fallback: any button like "View N more comments".
    this.viewMoreCommentsButton = this.root.getByTestId('view-more-button').first()
      .or(this.root.getByRole('button', { name: /View\s+\d+\s+more\s+comments/i }).first());

    this.emojiButton = this.root.getByTestId('emoji-picker-button').first();
    this.submitCommentButton = this.root.getByTestId('submit-comment-button').first();
  }

  async assertVisible(): Promise<void> {
    await expect(this.root).toBeVisible({ timeout: 20_000 });
  }

  async getTitle(): Promise<string> {
    return (await this.title.innerText()).trim();
  }

  private actionByLabel(label: 'Like' | 'Dislike' | 'Share' | 'Copy'): Locator {
    // In feed actions can be rendered as divs or buttons.
    // Use :is(button,div) + has-text as the most resilient option.
    return this.root.locator(`:is(button,div):has-text("${label}")`).first();
  }

  async like(): Promise<void> {
    await this.actionByLabel('Like').click({ timeout: 10_000 });
  }

  async dislike(): Promise<void> {
    await this.actionByLabel('Dislike').click({ timeout: 10_000 });
  }

  async openEmojiPicker(): Promise<EmojiPicker> {
    await expect(this.emojiButton).toBeVisible({ timeout: 10_000 });
    await this.emojiButton.click({ timeout: 10_000 });
    const picker = new EmojiPicker(this.page);
    await picker.assertVisible();
    return picker;
  }

  async openReactionsDetails(): Promise<void> {
    // Best-effort: click the counter pill to open list of reactions/likers.
    await this.reactionsCounter.click({ timeout: 10_000 }).catch(async () => {
      // fallback: click any visible number in the post footer
      await this.root.locator('div.text-sm').first().click({ timeout: 10_000 });
    });
  }

  async clickShowMoreIfPresent(): Promise<void> {
    const showMore = this.root.getByTestId('show-more-button').first();
    if (await showMore.isVisible({ timeout: 1_000 }).catch(() => false)) {
      await showMore.click({ timeout: 10_000 });
    }
  }
}
