import { expect, type Locator, type Page } from "@playwright/test";

export class PostCard {
    readonly root: Locator;

    constructor(
        private readonly page: Page,
        root: Locator
    ) {
        this.root = root;
    }

    async postId(): Promise<string> {
        const id = await this.root.getAttribute("data-post-id");
        if (!id) throw new Error("PostCard: data-post-id is missing on root article");
        return id;
    }

    // Header: channel/user link and title + date
    get channelLink(): Locator {
        return this.root.locator('a[href^="/@"]').first();
    }

    get channelName(): Locator {
        return this.root.locator('a[href^="/@"] span[title]').first();
    }

    get createdAtLabel(): Locator {
        return this.root.locator('span.text-interface-grey-icons').first();
    }

    get postLink(): Locator {
        return this.root.locator('a[href^="/"]').filter({ has: this.root.locator("h2") }).first();
    }

    get postTitle(): Locator {
        return this.root.locator("h2").first();
    }

    // -------- Content / Show more --------

    get previewText(): Locator {
        return this.root.locator("p.main-text").first();
    }

    get showMoreButton(): Locator {
        return this.previewText.locator('button:has-text("Show more")');
    }

    async expandIfCollapsed(): Promise<void> {
        if (await this.showMoreButton.isVisible().catch(() => false)) {
            await this.showMoreButton.click();
        }
    }

    async originalHtml(): Promise<string | null> {
        return await this.previewText.getAttribute("data-original-html");
    }

    private actionByLabelOrIndex(label: "Like" | "Dislike" | "Share" | "Copy", indexFallback: number): Locator {
        const byText = this.root.locator(`:is(button,div):has-text("${label}")`).first();
        const byIndex = this.root.locator('div.group, button').filter({ has: this.root.locator("svg") }).nth(indexFallback);

        return byText.or(byIndex);
    }

    async like(): Promise<void> {
        await this.actionByLabelOrIndex("Like", 0).click();
    }

    async dislike(): Promise<void> {
        await this.actionByLabelOrIndex("Dislike", 1).click();
    }

    async share(): Promise<void> {
        await this.actionByLabelOrIndex("Share", 2).click();
    }

    async copy(): Promise<void> {
        await this.actionByLabelOrIndex("Copy", 3).click();
    }

    async donate(): Promise<void> {
        await this.root.locator('button:has-text("Donate")').click();
    }

    get addCommentStub(): Locator {
        return this.root.locator('div.main-text.text-iconColor').first();
    }

    get viewMoreCommentsButton(): Locator {
        return this.root.getByTestId('view-more-button').first();
    }

    get getTextArea(): Locator {
        return this.page.locator('[data-editor="editor"]').first();
    }

    async sendComment(): Promise<void> {
        return this.root.locator('button.font-open.text-white').first().click();
    }

    async replyComment(text: string): Promise<void> {
        this.root.locator("//button/span[contains(text(), 'Reply')]/..").first().click();
        this.getTextArea.fill(" " + text);
        this.sendComment();
    }

    async openCommentEditor(): Promise<void> {
        await this.page.waitForTimeout(500);
        await this.addCommentStub.isVisible({ timeout: 5000 });
        await this.addCommentStub.click({ timeout: 5000 });
    }

    // -------- Common navigation inside card --------

    async openChannel(): Promise<void> {
        await this.channelLink.click();
    }

    async openPost(): Promise<void> {
        await this.postLink.click();
    }

    async assertVisible(): Promise<void> {
        await expect.soft(this.root).toBeVisible();
    }
}
