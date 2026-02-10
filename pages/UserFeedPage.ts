import type { Locator, Page } from '@playwright/test';
import { expect } from '@playwright/test';

export type PostAction = 'Like' | 'Dislike' | 'Share' | 'Copy' | 'Donate';
export type NewPostAccess = 'Free' | 'Paid';

export class UserFeedPage {
  readonly page: Page;

  // Root / loader
  readonly root: Locator;
  readonly loader: Locator;

  // ===== Left profile card (fixed on desktop) =====
  readonly profileCard: Locator;

  readonly banner: Locator;
  readonly updateBannerButton: Locator; // aria-label="Update profile banner"

  readonly avatarButton: Locator; // role=button on avatar container
  readonly avatarImg: Locator;

  readonly displayName: Locator; // h1
  readonly username: Locator; // @handle
  readonly copyProfileLinkButton: Locator; // small "link" icon button near name (no aria-label)

  readonly mobileSettingsButton: Locator; // aria-label="settings" (mobile)
  readonly editProfileButton: Locator; // aria-label="Edit profile"

  readonly friendsCount: Locator;
  readonly followersCount: Locator;
  readonly followingCount: Locator;

  readonly donateFromProfileButton: Locator; // "Donate" in profile card

  // Onboarding-ish card: "Let's get acquainted!" + "Complete info"
  readonly completeInfoCard: Locator;
  readonly completeInfoButton: Locator;

  // ===== Main column =====
  readonly startNewPostCard: Locator; // role=button aria-label="Create new post"
  readonly startNewPostToggle: Locator; // sr-only checkbox inside card
  readonly startNewPostFreeLabel: Locator; // "Free"
  readonly startNewPostPaidLabel: Locator; // "Paid"
  readonly startNewPostWriteTextHint: Locator; // "Write your text"

  readonly postsList: Locator; // container of articles
  readonly postArticles: Locator; // article[data-post-id]

  // ===== Right sidebar =====
  readonly rightSidebar: Locator;
  readonly referralsPill: Locator; // "0 referrals"
  readonly referralLinkText: Locator; // url block
  readonly copyReferralLinkButton: Locator; // dark-green button with share icon (no aria-label)
  readonly sidebarSettingsButton: Locator; // "Settings" row in sidebar

  constructor(page: Page) {
    this.page = page;

    // Loader (как в ваших других POM)
    this.loader = page.getByTestId('loaderTag').or(page.getByTestId('global-loader'));

    // Root якорим через "Create new post" (стабильный aria-label)
    this.startNewPostCard = page.getByRole('button', { name: /^Create new post$/i }).first();
    this.root = this.startNewPostCard.locator('xpath=ancestor::div[contains(@class,"relative")][1]');

    // ===== Left profile card =====
    // Профильная карточка — первая белая карточка, где есть кнопки Edit/Update banner
    this.profileCard = page
      .locator('div.bg-white')
      .filter({ has: page.getByRole('button', { name: /^Edit profile$/i }) })
      .first();

    this.banner = this.profileCard.locator('div').filter({ has: this.profileCard.locator('svg[viewBox="0 0 1200 400"]') }).first();
    this.updateBannerButton = this.profileCard.getByRole('button', { name: /^Update profile banner$/i }).first();

    // Avatar (контейнер role=button/tabindex=0)
    this.avatarButton = this.profileCard.locator('[role="button"][tabindex="0"]').first();
    this.avatarImg = this.avatarButton.locator('img[alt*="avatar"]').first();

    this.displayName = this.profileCard.locator('h1').first();
    this.username = this.profileCard.locator('p').filter({ hasText: /^@/ }).first();

    // Рядом с именем — кнопка с "цепочкой" (без aria-label)
    this.copyProfileLinkButton = this.profileCard
      .locator('button')
      .filter({ has: this.profileCard.locator('svg path[d*="m16.556"]') })
      .first();

    this.mobileSettingsButton = this.profileCard.getByRole('button', { name: /^settings$/i }).first();
    this.editProfileButton = this.profileCard.getByRole('button', { name: /^Edit profile$/i }).first();

    // Counters
    // Берём по подписи Friends/Followers/Following
    this.friendsCount = this.profileCard.locator('div').filter({ has: page.getByText(/^Friends$/i) }).locator('span').first();
    this.followersCount = this.profileCard.locator('div').filter({ has: page.getByText(/^Followers$/i) }).locator('span').first();
    this.followingCount = this.profileCard.locator('div').filter({ has: page.getByText(/^Following$/i) }).locator('span').first();

    this.donateFromProfileButton = this.profileCard.getByRole('button', { name: /^Donate$/i }).first();

    this.completeInfoCard = page
      .locator('div.bg-white')
      .filter({ has: page.getByRole('button', { name: /^Complete info$/i }) })
      .first();
    this.completeInfoButton = this.completeInfoCard.getByRole('button', { name: /^Complete info$/i }).first();

    // ===== Start new post card =====
    this.startNewPostToggle = this.startNewPostCard.locator('input[type="checkbox"]').first();
    this.startNewPostFreeLabel = this.startNewPostCard.getByText(/^Free$/i).first();
    this.startNewPostPaidLabel = this.startNewPostCard.getByText(/^Paid$/i).first();
    this.startNewPostWriteTextHint = this.startNewPostCard.getByText(/^Write your text$/i).first();

    // ===== Posts list =====
    // Блок со статьями: article[data-post-id]
    this.postArticles = page.locator('article[data-post-id]');
    this.postsList = this.postArticles.first().locator('xpath=ancestor::div[contains(@class,"space-y")][1]');

    // ===== Right sidebar =====
    // Поскольку правая карточка содержит "referrals" и "Settings"
    this.rightSidebar = page
      .locator('div.bg-white')
      .filter({ has: page.getByText(/referrals/i) })
      .first();

    this.referralsPill = this.rightSidebar.getByText(/referrals/i).first();
    this.referralLinkText = this.rightSidebar.locator('div').filter({ hasText: /^https?:\/\//i }).first();

    // Кнопка "copy/share link" — тёмно-зелёная квадратная без aria-label
    this.copyReferralLinkButton = this.rightSidebar
      .locator('button')
      .filter({ has: this.rightSidebar.locator('svg path[d*="M11.5038"]') }) // share-like icon path fragment
      .first();

    this.sidebarSettingsButton = this.rightSidebar.getByRole('button', { name: /^Settings$/i }).first();
  }

  // =========================================================
  // Expectations / navigation
  // =========================================================

  async expectOpened(timeoutMs = 10_000): Promise<void> {
    await expect.soft(this.startNewPostCard).toBeVisible({ timeout: timeoutMs });
    await expect.soft(this.profileCard).toBeVisible({ timeout: timeoutMs });
    await expect.soft(this.displayName).toBeVisible({ timeout: timeoutMs });
    await expect.soft(this.username).toBeVisible({ timeout: timeoutMs });
  }

  async waitForLoaderToDisappear(timeoutMs = 15_000): Promise<void> {
    await this.loader.first().waitFor({ state: 'hidden', timeout: timeoutMs });
  }

  // =========================================================
  // Profile header actions
  // =========================================================

  async openEditProfile(): Promise<void> {
    await expect.soft(this.editProfileButton).toBeVisible();
    await this.editProfileButton.click();
    await this.waitForLoaderToDisappear().catch(() => {});
  }

  async openUpdateBanner(): Promise<void> {
    await expect.soft(this.updateBannerButton).toBeVisible();
    await this.updateBannerButton.click();
  }

  async openMobileSettings(): Promise<void> {
    await expect.soft(this.mobileSettingsButton).toBeVisible();
    await this.mobileSettingsButton.click();
    await this.waitForLoaderToDisappear().catch(() => {});
  }

  async openSidebarSettings(): Promise<void> {
    await expect.soft(this.sidebarSettingsButton).toBeVisible();
    await this.sidebarSettingsButton.click();
    await this.waitForLoaderToDisappear().catch(() => {});
  }

  async clickDonateFromProfile(): Promise<void> {
    await expect.soft(this.donateFromProfileButton).toBeVisible();
    await this.donateFromProfileButton.click();
  }

  async clickCompleteInfo(): Promise<void> {
    await expect.soft(this.completeInfoButton).toBeVisible();
    await this.completeInfoButton.click();
    await this.waitForLoaderToDisappear().catch(() => {});
  }

  async copyReferralLink(): Promise<void> {
    await expect.soft(this.copyReferralLinkButton).toBeVisible();
    await this.copyReferralLinkButton.click();
  }

  // =========================================================
  // Start new post card
  // =========================================================

  async setNewPostAccess(access: NewPostAccess): Promise<void> {
    // toggle: checkbox sr-only, поэтому setChecked с force
    const shouldBePaid = access === 'Paid';
    await expect.soft(this.startNewPostToggle).toBeVisible();
    await this.startNewPostToggle.setChecked(shouldBePaid, { force: true });
  }

  async openNewPostComposer(): Promise<void> {
    await expect.soft(this.startNewPostCard).toBeVisible();
    await this.startNewPostCard.click();
    await this.waitForLoaderToDisappear().catch(() => {});
  }

  // =========================================================
  // Posts helpers
  // =========================================================

  postById(postId: string): Locator {
    return this.page.locator(`article[data-post-id="${cssEscapeAttr(postId)}"]`).first();
  }

  async expectPostVisible(postId: string, timeoutMs = 10_000): Promise<void> {
    await expect.soft(this.postById(postId)).toBeVisible({ timeout: timeoutMs });
  }

  async getPostsCount(): Promise<number> {
    return await this.postArticles.count();
  }

  // ----- Post content -----

  postTitleLink(postId: string): Locator {
    const post = this.postById(postId);
    // заголовок кликабельный (h2) внутри <a href="/...">
    return post.locator('a').filter({ has: post.locator('h2') }).first();
  }

  postTitleText(postId: string): Locator {
    return this.postById(postId).locator('h2').first();
  }

  postBodyText(postId: string): Locator {
    // основной текст поста
    return this.postById(postId).locator('p.main-text').first();
  }

  postDate(postId: string): Locator {
    return this.postById(postId).getByText(/January|February|March|April|May|June|July|August|September|October|November|December/i).first();
  }

  // ----- Post options -----

  postOptionsButton(postId: string): Locator {
    return this.postById(postId).getByRole('button', { name: /^Post options$/i }).first();
  }

  async openPostOptions(postId: string): Promise<void> {
    const btn = this.postOptionsButton(postId);
    await expect.soft(btn).toBeVisible();
    await btn.click();
  }

  async openPost(postId: string): Promise<void> {
    const link = this.postTitleLink(postId);
    await expect.soft(link).toBeVisible();
    await link.click();
    await this.waitForLoaderToDisappear().catch(() => {});
  }

  // ----- Exclusive content "Show more" -----

  showMoreButton(postId: string): Locator {
    // data-show-more-post содержит postId
    const scope = this.page.locator(`[data-show-more-post="${cssEscapeAttr(postId)}"]`).first();
    return scope.getByRole('button', { name: /^Show more$/i }).first();
  }

  async showMoreExclusiveContent(postId: string): Promise<void> {
    const btn = this.showMoreButton(postId);
    await expect.soft(btn).toBeVisible();
    await btn.click();
    await this.waitForLoaderToDisappear().catch(() => {});
  }

  // ----- Post actions (Like/Dislike/Share/Copy/Donate) -----

  private postActionsBar(postId: string): Locator {
    const post = this.postById(postId);
    // Блок с иконками действий (ряд с Like/Dislike/Share/Copy и кнопкой Donate)
    // Якорим на наличии текста "Donate" внутри строки
    return post.locator('div').filter({ has: post.getByRole('button', { name: /^Donate$/i }) }).first();
  }

  private postActionClickable(postId: string, action: Exclude<PostAction, 'Donate'>): Locator {
    const bar = this.postActionsBar(postId);

    // Текстовые labels могут быть hidden, но остаются в DOM — :has-text() обычно надёжнее
    const byText = bar.locator(`:scope *:has-text("${action}")`).first();
    // Поднимаемся к ближайшему кликабельному контейнеру (div.group / button)
    return byText.locator('xpath=ancestor::*[self::button or self::div][1]');
  }

  postDonateButton(postId: string): Locator {
    return this.postActionsBar(postId).getByRole('button', { name: /^Donate$/i }).first();
  }

  async clickPostAction(postId: string, action: PostAction): Promise<void> {
    await this.expectPostVisible(postId);

    if (action === 'Donate') {
      const donate = this.postDonateButton(postId);
      await expect.soft(donate).toBeVisible();
      await donate.click();
      return;
    }

    const clickable = this.postActionClickable(postId, action);
    await expect.soft(clickable).toBeVisible();
    await clickable.click();
  }

  // ----- Comments (placeholder -> input appears) -----

  commentPlaceholder(postId: string): Locator {
    return this.postById(postId).getByText(/^Add a comment\.\.\.$/i).first();
  }

  commentFileInput(postId: string): Locator {
    return this.postById(postId).locator('input[type="file"][accept*="image"]').first();
  }

  async openCommentEditor(postId: string): Promise<void> {
    const ph = this.commentPlaceholder(postId);
    await expect.soft(ph).toBeVisible();
    await ph.click();
  }

  async addComment(postId: string, text: string): Promise<void> {
    await this.openCommentEditor(postId);

    const post = this.postById(postId);

    // Пытаемся найти textarea/input внутри поста после активации
    const editor = post.locator('textarea, input[type="text"]').first();
    if (await editor.count() === 0) {
      throw new Error(
        `Comment editor not found after clicking placeholder for postId=${postId}. ` +
        `Update selector in addComment() to match the real DOM (textarea/input).`
      );
    }

    await expect.soft(editor).toBeVisible();
    await editor.fill(text);

    // Если есть кнопка отправки — часто это "Send" / иконка самолётика.
    // Здесь DOM не показан, поэтому не кликаю автоматически.
  }

  async attachCommentImage(postId: string, filePath: string): Promise<void> {
    const input = this.commentFileInput(postId);
    await expect.soft(input).toBeVisible();
    await input.setInputFiles(filePath);
  }
}

// ===== helpers =====

// Для data-post-id (в CSS attribute selector)
function cssEscapeAttr(value: string): string {
  // минимально безопасно для двойных кавычек и обратного слеша
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}
