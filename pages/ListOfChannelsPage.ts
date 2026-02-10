import { expect, Locator, Page } from "@playwright/test";

const UI_TIMEOUT = 15_000;

function escapeRegExp(s: string): string {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeHandle(handle: string): string {
    const h = handle.trim();
    return h.startsWith("@") ? h : `@${h}`;
}

export class ListOfChannelsPage {
    readonly page: Page;

    // --- Header / top navigation
    readonly createChannelButton: Locator;
    readonly joinedChannelsLink: Locator;
    readonly myChannelsLink: Locator;

    // --- Tabs
    readonly tabChannels: Locator;
    readonly tabPending: Locator;

    // --- Main panel
    readonly searchInput: Locator;
    readonly mainPanel: Locator;

    // --- Right rail
    readonly forYouSection: Locator;
    readonly forYouSeeAllButton: Locator;

    constructor(page: Page) {
        this.page = page;

        this.createChannelButton = page.getByRole("button", { name: /Channel/i });

        this.joinedChannelsLink = page.getByRole("link", { name: /Joined channels/i });
        this.myChannelsLink = page.getByRole("link", { name: /My channels/i });

        this.tabChannels = page.getByRole("button", { name: /^Channels$/i });
        this.tabPending = page.getByRole("button", { name: /^Pending$/i });

        this.searchInput = page.getByPlaceholder("Search");

        // stable anchor: the closest bg-white panel around Search
        this.mainPanel = this.searchInput.locator(
            'xpath=ancestor::div[contains(@class,"bg-white")][1]'
        );

        this.forYouSection = page
            .getByText(/^For you$/i)
            .locator('xpath=ancestor::div[contains(@class,"sticky")][1]');

        this.forYouSeeAllButton = page.getByRole("button", { name: /See all/i });
    }

    // --- Navigation

    async goto(): Promise<void> {
        await this.page.goto("/channel");
        await this.assertOpened();
    }

    async assertOpened(): Promise<void> {
        await expect.soft(this.joinedChannelsLink).toBeVisible({ timeout: UI_TIMEOUT });
        await expect.soft(this.searchInput).toBeVisible({ timeout: UI_TIMEOUT });
        await expect.soft(this.mainPanel).toBeVisible({ timeout: UI_TIMEOUT });
    }

    async openCreateChannel(): Promise<void> {
        await expect.soft(this.createChannelButton).toBeVisible({ timeout: UI_TIMEOUT });
        await this.createChannelButton.click();
    }

    async openJoinedChannels(): Promise<void> {
        await expect.soft(this.joinedChannelsLink).toBeVisible({ timeout: UI_TIMEOUT });
        await this.joinedChannelsLink.click();
        await expect.soft(this.joinedChannelsLink).toHaveAttribute("aria-current", "page", {
            timeout: UI_TIMEOUT,
        });
    }

    async openMyChannels(): Promise<void> {
        await expect.soft(this.myChannelsLink).toBeVisible({ timeout: UI_TIMEOUT });
        await this.myChannelsLink.click();
        await expect.soft(this.page).toHaveURL(/\/channel\/my/, { timeout: UI_TIMEOUT });
    }

    // --- Tabs

    async openChannelsTab(): Promise<void> {
        await expect.soft(this.tabChannels).toBeVisible({ timeout: UI_TIMEOUT });
        // active tab might be not clickable; click only if enabled
        if (await this.tabChannels.isEnabled()) {
            await this.tabChannels.click().catch(() => { });
        }
        await expect.soft(this.tabChannels).toBeVisible({ timeout: UI_TIMEOUT });
    }

    async openPendingTab(): Promise<void> {
        await expect.soft(this.tabPending).toBeVisible({ timeout: UI_TIMEOUT });
        if (await this.tabPending.isEnabled()) {
            await this.tabPending.click().catch(() => { });
        }
        await expect.soft(this.tabPending).toBeVisible({ timeout: UI_TIMEOUT });
    }

    // --- Search

    async search(text: string): Promise<void> {
        await expect.soft(this.searchInput).toBeVisible({ timeout: UI_TIMEOUT });
        await this.searchInput.fill(text);
    }

    async clearSearch(): Promise<void> {
        await expect.soft(this.searchInput).toBeVisible({ timeout: UI_TIMEOUT });
        await this.searchInput.fill("");
    }

    // --- Joined channels list API

    private handleInMainPanel(handle: string): Locator {
        const normalized = normalizeHandle(handle);
        const re = new RegExp(`^\\s*${escapeRegExp(normalized)}\\s*$`, "i");
        return this.mainPanel.getByText(re).first();
    }

    /**
     * Root строки по handle:
     * БЛИЖАЙШИЙ ancestor div, который содержит "followers" где-то внутри (case-insensitive).
     * Это напрямую решает кейс, когда ancestor flex/items-center не включал Followers блок.
     */
    channelRowByHandle(handle: string): ChannelRow {
        const handleEl = this.handleInMainPanel(handle);

        const rowRoot = handleEl.locator(
            `xpath=ancestor::div[
        contains(
          translate(., "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"),
          "followers"
        )
      ][1]`
        );

        return new ChannelRow(this.page, rowRoot, handle);
    }

    async waitChannelRowByHandle(handle: string): Promise<ChannelRow> {
        const handleEl = this.handleInMainPanel(handle);

        await expect.soft(handleEl).toBeVisible({ timeout: UI_TIMEOUT });
        await handleEl.scrollIntoViewIfNeeded();

        const row = this.channelRowByHandle(handle);
        await expect.soft(row.root).toBeVisible({ timeout: UI_TIMEOUT });
        await row.root.scrollIntoViewIfNeeded();

        return row;
    }

    channelRowByName(name: string): ChannelRow {
        const link = this.mainPanel.getByRole("link", { name }).first();

        const rowRoot = link.locator(
            `xpath=ancestor::div[
        contains(
          translate(., "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"),
          "followers"
        )
      ][1]`
        );

        return new ChannelRow(this.page, rowRoot);
    }

    async expectChannelPresentByHandle(handle: string): Promise<void> {
        const row = await this.waitChannelRowByHandle(handle);
        await expect.soft(row.root).toBeVisible({ timeout: UI_TIMEOUT });
    }

    // --- For you (recommended)

    forYouCardByHandle(handle: string): ForYouCard {
        const normalized = normalizeHandle(handle);
        const re = new RegExp(`^\\s*${escapeRegExp(normalized)}\\s*$`, "i");

        // Card root: ближайший border/bg-white контейнер, который содержит этот handle
        const cardRoot = this.forYouSection
            .getByText(re)
            .first()
            .locator('xpath=ancestor::div[contains(@class,"border") and contains(@class,"bg-white")][1]');

        return new ForYouCard(this.page, cardRoot);
    }
}

export class ChannelRow {
    readonly page: Page;
    readonly root: Locator;

    readonly avatarLink: Locator;
    readonly nameLink: Locator;
    readonly handleText: Locator;
    readonly followersText: Locator;
    readonly postsBadge: Locator;

    private readonly expectedHandle?: string;

    constructor(page: Page, root: Locator, expectedHandle?: string) {
        this.page = page;
        this.root = root;
        this.expectedHandle = expectedHandle;

        const profileLinks = root.locator('a[href^="/@"]');
        this.avatarLink = profileLinks.first();
        this.nameLink = profileLinks.nth(1).or(profileLinks.first());

        this.handleText = root.getByText(/^@/).first();

        // Ваш точный селектор, но привязка к "Followers" чтобы не попасть в другой date-text
        this.followersText = root
            .locator("div.date-text.text-iconsColor", { hasText: /Followers/i })
            .first();

        this.postsBadge = root.getByText(/\+\d+\s+posts/i);
    }

    async open(): Promise<void> {
        await expect.soft(this.root).toBeVisible({ timeout: UI_TIMEOUT });
        await this.root.scrollIntoViewIfNeeded();

        await expect.soft(this.nameLink).toBeVisible({ timeout: UI_TIMEOUT });
        await this.nameLink.click();
    }

    async getHandle(): Promise<string> {
        await expect.soft(this.root).toBeVisible({ timeout: UI_TIMEOUT });
        await this.root.scrollIntoViewIfNeeded();

        const raw = await this.handleText.innerText({ timeout: UI_TIMEOUT });
        return raw.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
    }

    async getFollowersCount(): Promise<number> {
        await expect.soft(this.root).toBeVisible({ timeout: UI_TIMEOUT });
        await this.root.scrollIntoViewIfNeeded();

        if (this.expectedHandle) {
            await expect.soft(this.root).toContainText(normalizeHandle(this.expectedHandle), {
                timeout: UI_TIMEOUT,
            });
        }

        // Ключевой ассерт: если Followers реально есть в этой строке — этот локатор найдётся.
        await expect.soft(this.followersText).toBeVisible({ timeout: UI_TIMEOUT });
        await expect.soft(this.followersText).toHaveText(/\d+.*Followers/i, { timeout: UI_TIMEOUT });

        const raw = await this.followersText.innerText({ timeout: UI_TIMEOUT });

        const text = raw
            .replace(/\u00a0/g, " ")
            .replace(/\s+/g, " ")
            .trim();

        const count = Number(text.match(/\d+/)?.[0] ?? NaN);
        if (!Number.isFinite(count)) {
            throw new Error(`Cannot parse followers count from "${text}" (raw: "${raw}")`);
        }

        return count;
    }

    async expectPostsBadge(): Promise<void> {
        await expect.soft(this.postsBadge).toBeVisible({ timeout: UI_TIMEOUT });
    }
}

export class ForYouCard {
    readonly page: Page;
    readonly root: Locator;

    readonly nameLink: Locator;
    readonly handleText: Locator;
    readonly followButton: Locator;

    constructor(page: Page, root: Locator) {
        this.page = page;
        this.root = root;

        this.nameLink = root.locator('a[href^="/@"]').first();
        this.handleText = root.getByText(/^@/).first();
        this.followButton = root.getByRole("button");
    }

    async open(): Promise<void> {
        await expect.soft(this.root).toBeVisible({ timeout: UI_TIMEOUT });
        await this.root.scrollIntoViewIfNeeded();

        await expect.soft(this.nameLink).toBeVisible({ timeout: UI_TIMEOUT });
        await this.nameLink.click();
    }

    async toggleFollow(): Promise<void> {
        await expect.soft(this.followButton).toBeVisible({ timeout: UI_TIMEOUT });
        await this.followButton.click();
    }
}
