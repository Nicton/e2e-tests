import { expect, Locator, Page } from "@playwright/test";

export class MyChannelPage {
  readonly page: Page;

  // --- Left column (channel card) ---
  readonly channelName: Locator;
  readonly channelHandle: Locator;
  readonly editChannelButton: Locator;       // aria-label="Edit channel"
  readonly updateBannerButton: Locator;      // aria-label="Update channel banner"
  readonly donateButton: Locator;            // "Donate"

  // --- Right column ---
  readonly settingsLink: Locator;            // "Settings"

  // --- Main feed / create post ---
  readonly createNewPostCard: Locator;       // aria-label="Create new post" (ВАЖНО)
  readonly writeYourTextCta: Locator;        // "Write your text" внутри карточки
  readonly paidToggle: Locator;              // input[type="checkbox"] внутри карточки
  readonly freeLabel: Locator;               // "Free"
  readonly paidLabel: Locator;               // "Paid"
  readonly startNewPostLabel: Locator;       // "Start new post"
  readonly copyLinkButton: Locator;       

  // --- Posts ---
  readonly posts: Locator;                   // article[data-post-id]

  constructor(page: Page) {
    this.page = page;

    // Left column
    this.channelName = page.locator("h2.font-open.font-bold.text-darkGreen").first();
    this.channelHandle = page.locator("span").filter({ hasText: /^@/ }).first();
    this.editChannelButton = page.locator('[aria-label="Edit channel"]');
    this.updateBannerButton = page.locator('[aria-label="Update channel banner"]');
    this.donateButton = page.getByRole("button", { name: /donate/i });
    this.copyLinkButton = page.locator(".static .relative .items-center button");

    // Right column
    this.settingsLink = page.getByRole("link", { name: /settings/i });

    // Create post (центр)
    this.createNewPostCard = page.locator('[aria-label="Create new post"]'); // самый стабильный якорь
    this.writeYourTextCta = this.createNewPostCard.getByText("Write your text", { exact: true });
    this.paidToggle = this.createNewPostCard.locator('input[type="checkbox"]');
    this.freeLabel = this.createNewPostCard.getByText("Free", { exact: true });
    this.paidLabel = this.createNewPostCard.getByText("Paid", { exact: true });
    // this.startNewPostLabel = this.createNewPostCard.getByText("Start new post", { exact: true });
    this.startNewPostLabel = page.getByText("Start new post").first().or(page.getByTestId("startNewPost").or(page.getByRole("button", { name: /intro post/i }).first()));

    // Posts
    this.posts = page.locator('article[data-post-id]');
  }

  async goto(params: { url?: string; handle?: string; dk?: string }) {
    if (params.url) {
      await this.page.goto(params.url);
      return;
    }
    if (!params.handle) {
      throw new Error("MyChannelPage.goto: provide url or handle");
    }
    const dkQuery = params.dk ? `?dk=${encodeURIComponent(params.dk)}` : "";
    await this.page.goto(`/@${params.handle}${dkQuery}`);
  }

  async expectLoaded() {
    // Минимальный набор “я на нужной странице”
    await expect.soft(this.createNewPostCard).toBeVisible();
    await expect.soft(this.channelName).toBeVisible();
  }

  async clickCreateNewPost() {
    await this.createNewPostCard.scrollIntoViewIfNeeded();
    await expect.soft(this.createNewPostCard).toBeVisible();
    await this.createNewPostCard.click();
  }

  async setPaidPost(isPaid: boolean) {
    await this.createNewPostCard.scrollIntoViewIfNeeded();
    await expect.soft(this.paidToggle).toBeVisible();
    await this.paidToggle.setChecked(isPaid);
  }

  async clickWriteYourText() {
    await this.createNewPostCard.scrollIntoViewIfNeeded();
    await expect.soft(this.writeYourTextCta).toBeVisible();
    await this.writeYourTextCta.click();
  }

  // --- Channel actions ---
  async openSettings() {
    await expect.soft(this.settingsLink).toBeVisible();
    await this.settingsLink.click();
  }

  async clickEditChannel() {
    await expect.soft(this.editChannelButton).toBeVisible();
    await this.editChannelButton.click();
  }

  async clickUpdateBanner() {
    await expect.soft(this.updateBannerButton).toBeVisible();
    await this.updateBannerButton.click();
  }

  // --- Posts helpers ---
  postById(postId: string): Locator {
    return this.page.locator(`article[data-post-id="${postId}"]`);
  }

  async openPostOptions(postId: string) {
    const post = this.postById(postId);
    await expect.soft(post).toBeVisible();
    await post.locator('[aria-label="Post options"]').click();
  }

  async openFirstPost() {
    await expect.soft(this.posts.first()).toBeVisible();
    await this.posts.first().locator("h2").first().click();
  }
}
