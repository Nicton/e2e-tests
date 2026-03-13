import { expect, Locator, Page } from "@playwright/test";
import { PeopleYouMayKnowModal } from "./components/modals/PeopleYouMayKnowModal";
import { BasedOnYourInterestsModal } from "./components/modals/BasedOnYourInterestsModal";
import { UnfriendConfirmModal } from "./components/modals/UnfriendConfirmModal";

export class ConnectionsPage {
  readonly page: Page;

  // top nav
  readonly friendsTopLink: Locator;
  readonly followersTopLink: Locator;
  readonly followingTopLink: Locator;
  readonly friendsCountLabel: Locator;
  readonly followersCountLabel: Locator;
  readonly followingCountLabel: Locator;

  // inner tabs
  readonly requestsTab: Locator;
  readonly requestsCountLabel: Locator;
  readonly sentRequestsCountLabel: Locator;
  readonly pendingRequestsCountLabel: Locator;
  readonly friendsTab: Locator;

  // search
  readonly searchInput: Locator;

  // Friends empty state
  readonly friendsEmptyTitle: Locator;
  readonly friendsEmptySubtitle: Locator;

  // Followers empty state
  readonly followersEmptyTitle: Locator;
  readonly followersEmptySubtitle: Locator;

  // Following empty state
  readonly followingEmptyTitle: Locator;
  readonly followingEmptySubtitle: Locator;

  // Sent requests empty state
  readonly sentRequestsEmptyTitle: Locator;
  readonly sentRequestsEmptySubtitle: Locator;

  // Pending requests empty state
  readonly pendingRequestsEmptyTitle: Locator;
  readonly pendingRequestsEmptySubtitle: Locator;

  // right-side suggestion sections
  readonly peopleYouMayKnowSection: Locator;
  readonly basedOnYourInterestsSection: Locator;

  constructor(page: Page) {
    this.page = page;

    this.friendsTopLink = page.getByRole("link", { name: "Friends" });
    this.followersTopLink = page.getByRole("link", { name: "Followers" });
    this.followingTopLink = page.getByRole("link", { name: "Following" });
    this.friendsCountLabel = page.getByText(/^friends\s*\d+$/i);
    this.followersCountLabel = page.getByText(/^followers\s*\d+$/i);
    this.followingCountLabel = page.getByText(/^following\s*\d+$/i);

    this.requestsTab = page.getByTestId("requests-tab-button");
    this.requestsCountLabel = this.page.getByText(/(sent|pending)\s+requests\s+\d+/i);
    this.sentRequestsCountLabel = this.page.getByText(/(sent)\s+requests\s+\d+/i);
    this.pendingRequestsCountLabel = this.page.getByText(/(pending)\s+requests\s+\d+/i);

    this.friendsTab = page.getByTestId("friends-tab-button");

    this.searchInput = page.getByPlaceholder("Search by name or username");

    this.friendsEmptyTitle = page.getByText(/No friends yet/i);
    this.friendsEmptySubtitle = page.getByText(/Connect with people to start building/i);

    this.followersEmptyTitle = page.getByText("No followers yet", { exact: true });
    this.followersEmptySubtitle = page.getByText(/Connect with others to gain/i);

    this.followingEmptyTitle = page.getByText("No followings yet", { exact: true });
    this.followingEmptySubtitle = page.getByText(/Discover and follow others to start/i);

    this.sentRequestsEmptyTitle = page.getByText("No requests sent", { exact: true });
    this.sentRequestsEmptySubtitle = page.getByText(/Start adding friends to expand/i);

    this.pendingRequestsEmptyTitle = page.getByText("No requests yet", { exact: true });
    this.pendingRequestsEmptySubtitle = page.getByText(/Interact with others to get new/i);

    this.peopleYouMayKnowSection = page.locator("div").filter({
      has: page.getByRole("heading", { name: "People you may know" }),
    }).first();

    this.basedOnYourInterestsSection = page.locator("div").filter({
      has: page.getByRole("heading", { name: "Based on your interests" }),
    }).first();
  }

  async goto(): Promise<void> {
    await this.page.goto("/connections?dk=yf");
    await this.waitUntilLoaded();
  }

  async expectOnConnectionsPage(): Promise<void> {
    await expect(this.page).toHaveURL(/\/connections(\/(friends|followers|following))?(\?.*)?$/i);
  }

  async waitUntilLoaded(): Promise<void> {
    await expect(this.friendsTopLink).toBeVisible({ timeout: 15_000 });
    await expect(this.searchInput).toBeVisible({ timeout: 15_000 });
  }

  async openFriendsTop(): Promise<void> {
    await this.friendsTopLink.click();
    await expect(this.page).toHaveURL(/\/connections(\/friends)?(\?.*)?$/i);
  }

  async openFollowersTop(): Promise<void> {
    await this.followersTopLink.click();
    await expect(this.page).toHaveURL(/\/connections\/followers(\?.*)?$/i);
  }

  async openFollowingTop(): Promise<void> {
    await this.followingTopLink.click();
    await expect(this.page).toHaveURL(/\/connections\/following(\?.*)?$/i);
  }

  private parseCount(text: string): number {
    const m = text.match(/(\d+)/);
    return m ? Number(m[1]) : NaN;
  }

  async expectFriendsCountIs(expected: number): Promise<void> {
    const text = (await this.friendsCountLabel.first().innerText()).trim();
    expect(this.parseCount(text)).toBe(expected);
  }

  async expectFollowersCountIs(expected: number): Promise<void> {
    const text = (await this.followersCountLabel.first().innerText()).trim();
    expect(this.parseCount(text)).toBe(expected);
  }

  async expectFollowingCountIs(expected: number): Promise<void> {
    const text = (await this.followingCountLabel.first().innerText()).trim();
    expect(this.parseCount(text)).toBe(expected);
  }

  async expectPendingRequestsCountIs(expected: number): Promise<void> {
    const text = (await this.pendingRequestsCountLabel.first().innerText()).trim();
    expect(this.parseCount(text)).toBe(expected);
  }

  async expectSentRequestsCountIs(expected: number): Promise<void> {
    const text = (await this.sentRequestsCountLabel.first().innerText()).trim();
    expect(this.parseCount(text)).toBe(expected);
  }

  async openRequestsTab(): Promise<void> {
    const isActive = await this.requestsTab.evaluate(
      el => el.classList.contains('pointer-events-none')
    );
    if (isActive) {
      await expect(this.requestsCountLabel).toBeVisible({ timeout: 10_000 });
      return;
    }
    await this.requestsTab.click();
    await expect(this.requestsCountLabel).toBeVisible({ timeout: 10_000 });
  }


  async openFriendsTab(): Promise<void> {
    const isActive = await this.friendsTab.evaluate(el =>
      el.classList.contains('pointer-events-none')
    );

    if (!isActive) {
      await this.friendsTab.click();
    }

    await expect(this.friendsCountLabel).toBeVisible();
  }

  async expectFriendsEmptyStateVisible(timeout = 10_000): Promise<void> {
    await expect(this.friendsEmptyTitle).toBeVisible({ timeout });
    await expect(this.friendsEmptySubtitle).toBeVisible({ timeout });
  }

  async expectFollowersEmptyStateVisible(timeout = 10_000): Promise<void> {
    await expect(this.followersEmptyTitle).toBeVisible({ timeout });
    await expect(this.followersEmptySubtitle).toBeVisible({ timeout });
  }

  async expectFollowingEmptyStateVisible(timeout = 10_000): Promise<void> {
    await expect(this.followingEmptyTitle).toBeVisible({ timeout });
    await expect(this.followingEmptySubtitle).toBeVisible({ timeout });
  }

  async expectPendingRequestsEmptyStateVisible(timeout = 10_000): Promise<void> {
    await expect(this.pendingRequestsEmptyTitle).toBeVisible({ timeout });
    await expect(this.pendingRequestsEmptySubtitle).toBeVisible({ timeout });
  }

  async expectSentRequestsEmptyStateVisible(timeout = 10_000): Promise<void> {
    await expect(this.sentRequestsEmptyTitle).toBeVisible({ timeout });
    await expect(this.sentRequestsEmptySubtitle).toBeVisible({ timeout });
  }

  async expectFollowersEmptyStateIfVisible(timeout = 10_000): Promise<void> {
    if (!(await this.followersEmptyTitle.isVisible().catch(() => false))) return;

    await this.expectFollowersCountIs(0);
    await this.expectFollowersEmptyStateVisible(timeout);
  }

  async expectFollowingEmptyStateIfVisible(timeout = 10_000): Promise<void> {
    if (!(await this.followingEmptyTitle.isVisible().catch(() => false))) return;

    await this.expectFollowingCountIs(0);
    await this.expectFollowingEmptyStateVisible(timeout);
  }

  async expectFriendsEmptyStateIfVisible(timeout = 10_000): Promise<void> {
    if (!(await this.friendsEmptyTitle.isVisible().catch(() => false))) return;

    await this.expectFriendsCountIs(0);
    await this.expectFriendsEmptyStateVisible(timeout);
  }

  async expectPendingRequestsEmptyStateIfVisible(timeout = 10_000): Promise<void> {
    if (!(await this.pendingRequestsEmptyTitle.isVisible().catch(() => false))) return;

    await this.expectPendingRequestsCountIs(0);
    await this.expectPendingRequestsEmptyStateVisible(timeout);
  }

  async expectSentRequestsEmptyStateIfVisible(timeout = 10_000): Promise<void> {
    if (!(await this.sentRequestsEmptyTitle.isVisible().catch(() => false))) return;

    await this.expectSentRequestsCountIs(0);
    await this.expectSentRequestsEmptyStateVisible(timeout);
  }

  private requestsView(): Locator {
    // Requests view exists only when header "sent/pending requests N" is visible
    return this.page.locator("div").filter({ has: this.requestsCountLabel }).first();
  }

  async chooseRequestsFilterSent(): Promise<void> {
    await this.openRequestsTab();

    const combo = this.requestsView().locator('[class*="control"]').first();
    await expect(combo).toBeVisible();

    const currentValue = await combo.innerText();
    if (/^sent$/i.test(currentValue.trim())) return;

    await combo.click();
    await this.page.getByRole('option', { name: /^sent$/i }).click();
  }

  async chooseRequestsFilterPending(): Promise<void> {
    await this.openRequestsTab();

    const combo = this.requestsView().locator('[class*="control"]').first();
    await expect(combo).toBeVisible();

    const currentValue = await combo.innerText();
    if (/^pending$/i.test(currentValue.trim())) return;

    await combo.click();
    await this.page.getByRole('option', { name: /^pending$/i }).click();
  }

  // --- People you may know section root ---

  private peopleYouMayKnowRoot(): Locator {
    return this.page
      .locator("div")
      .filter({ has: this.page.getByRole("heading", { name: "People you may know" }) })
      .first();
  }

  private peopleYouMayKnowSeeAllButton(): Locator {
    return this.peopleYouMayKnowRoot()
      .getByTestId("see-all-button")
      .first();
  }

  async expectPeopleYouMayKnowSectionVisible(): Promise<void> {
    await expect(this.page.getByRole("heading", { name: "People you may know" })).toBeVisible();
    await expect(this.peopleYouMayKnowSeeAllButton()).toBeVisible();
    await expect(this.peopleYouMayKnowSeeAllButton()).toBeEnabled();
  }
  // --- card helpers (section) ---
  private peopleCardByIndex(index: number): Locator {
    const root = this.peopleYouMayKnowRoot();

    return root
      .locator('a[href^="/@"]')
      .nth(index)
      .locator("xpath=ancestor::div[.//img[contains(@alt,'cover')] and .//*[@data-testid='friend-button']][1]");
  }

  private peopleCardCover(card: Locator): Locator {
    return card.locator('img[alt$="cover"], img[alt*=" cover"]').first();
  }

  private peopleCardAvatar(card: Locator): Locator {
    return card.locator('img[alt^="Avatar"], img[alt*="Avatar"]').first();
  }

  private peopleCardNameLink(card: Locator): Locator {
    return card.locator('a[href^="/@"]').filter({ hasText: /.+/ }).first();
  }

  private peopleCardMutualFriends(card: Locator): Locator {
    return card.getByText(/mutual friends/i);
  }

  private peopleCardAddFriendButton(card: Locator): Locator {
    return card.getByTestId("friend-button");
  }

  async expectPeopleYouMayKnowCardVisible(index = 0): Promise<void> {
    const card = this.peopleCardByIndex(index);
    await expect(card).toBeVisible({ timeout: 10_000 });
    await expect(this.peopleCardCover(card)).toBeVisible();
    await expect(this.peopleCardAvatar(card)).toBeVisible();
    await expect(this.peopleCardNameLink(card)).toBeVisible();
    await expect(this.peopleCardAddFriendButton(card)).toBeVisible();

    if (await this.peopleCardMutualFriends(card).count()) {
      await expect(this.peopleCardMutualFriends(card)).toBeVisible();
    }
  }

  async openPeopleYouMayKnowProfileFromName(index = 0): Promise<void> {
    const card = this.peopleCardByIndex(index);
    const href = await this.peopleCardNameLink(card).getAttribute("href");
    if (!href) throw new Error("profile href is null");

    await this.peopleCardNameLink(card).click();

    const path = href.split("?")[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    await expect(this.page).toHaveURL(new RegExp(`${path}(\\?.*)?$`, "i"));
  }

  async clickPeopleYouMayKnowAddFriendExpectRequested(index = 0): Promise<void> {
    const card = this.peopleCardByIndex(index);
    const btn = this.peopleCardAddFriendButton(card);

    if (await btn.getByText(/requested/i).count()) return;

    await btn.click();
    await expect(btn).toContainText(/requested/i);
  }
  // --- open modal ---
  async openPeopleYouMayKnowModal(): Promise<PeopleYouMayKnowModal> {
    await this.expectPeopleYouMayKnowSectionVisible();
    await this.peopleYouMayKnowSeeAllButton().click();

    const modal = new PeopleYouMayKnowModal(this.page);
    await modal.expectVisible();
    return modal;
  }


  // ----- Based on your interests (aside section) -----
  private basedOnYourInterestsRoot(): Locator {
    return this.page
      .locator("div")
      .filter({
        has: this.page.locator("h3.nav-bar-text", { hasText: "Based on your interests" }),
      })
      .first();
  }

  private basedOnYourInterestsSeeAllButton(): Locator {
    const header = this.page
      .locator("div.flex.items-center.justify-between")
      .filter({
        has: this.page.locator('h3.nav-bar-text', { hasText: "Based on your interests" }),
      })
      .first();

    return header.getByTestId("see-all-button");
  }

  async expectBasedOnYourInterestsSectionVisible(): Promise<void> {
    await expect(this.page.getByText("Based on your interests", { exact: true })).toBeVisible();
    await expect(this.basedOnYourInterestsSeeAllButton()).toBeVisible();
    await expect(this.basedOnYourInterestsSeeAllButton()).toBeEnabled();
  }

  // ----- Cards (SECTION) -----
  private interestsCardByIndex(index: number): Locator {
    const root = this.basedOnYourInterestsRoot();

    return root
      .locator('a[href^="/@"]')
      .nth(index)
      .locator("xpath=ancestor::div[.//*[@data-testid='follow-button']][1]");
  }

  private interestsCardCoverOrPlaceholder(card: Locator): Locator {
    return card.locator('img[alt$="cover"], img[alt*=" cover"], svg').first();
  }

  private interestsCardAvatarOrPlaceholder(card: Locator): Locator {
    return card.locator('img[alt^="Avatar"], img[alt*="Avatar"], svg').nth(1);
  }

  private interestsCardNameLink(card: Locator): Locator {
    return card.locator('a[href^="/@"]').filter({ hasText: /.+/ }).first();
  }

  private interestsCardFollowButton(card: Locator): Locator {
    return card.getByTestId("follow-button").filter({ hasText: /follow|following/i }).first();
  }

  async expectBasedOnYourInterestsCardVisible(index = 0): Promise<void> {
    const card = this.interestsCardByIndex(index);

    await expect(card).toBeVisible({ timeout: 10_000 });
    await expect(this.interestsCardNameLink(card)).toBeVisible();
    await expect(this.interestsCardFollowButton(card)).toBeVisible();

    await expect(this.interestsCardCoverOrPlaceholder(card)).toBeVisible();
    await expect(this.interestsCardAvatarOrPlaceholder(card)).toBeVisible();
  }

  async openBasedOnYourInterestsProfileFromName(index = 0): Promise<void> {
    const card = this.interestsCardByIndex(index);
    const link = this.interestsCardNameLink(card);

    const href = await link.getAttribute("href");
    if (!href) throw new Error("profile href is null");

    await link.click();

    const path = href.split("?")[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    await expect(this.page).toHaveURL(new RegExp(`${path}(\\?.*)?$`, "i"));
  }

  async openBasedOnYourInterestsModal(): Promise<BasedOnYourInterestsModal> {
    await this.expectBasedOnYourInterestsSectionVisible();
    await this.basedOnYourInterestsSeeAllButton().click();

    const modal = new BasedOnYourInterestsModal(this.page);
    await modal.expectVisible();
    return modal;
  }

  async clickInterestsFollowExpectFollowing(index = 0): Promise<void> {
    const card = this.interestsCardByIndex(index);
    const btn = this.interestsCardFollowButton(card);

    // якщо вже Following — ок
    if (await btn.getByText(/following/i).count()) return;

    await btn.click();
    await expect(btn).toContainText(/following/i);
  }

  async expectInterestsFollowButtonIsFollowing(index = 0): Promise<void> {
    const card = this.interestsCardByIndex(index);
    await expect(this.interestsCardFollowButton(card)).toContainText(/following/i);
  }

  async expectInterestsFollowButtonIsFollow(index = 0): Promise<void> {
    const card = this.interestsCardByIndex(index);
    await expect(this.interestsCardFollowButton(card)).toContainText(/^follow$/i);
  }

  // card in pending requests list 
  private pendingRequestCards(): Locator {
    return this.page
      .locator('a[href^="/@"]')
      .locator("xpath=ancestor::div[.//*[@data-testid='accept-button']][1]");
  }

  private usernameInPendingCard(card: Locator): Locator {
    return card.locator("span").filter({ hasText: /^@/ }).first();
  }

  private acceptButtonInPendingCard(card: Locator): Locator {
    return card.getByTestId("accept-button").first();
  }

  private rejectButtonInPendingCard(card: Locator): Locator {
    return card.getByTestId("reject-button").first();
  }

  private profileLinkInPendingCard(card: Locator): Locator {
    return card.locator('a[href^="/@"]').first();
  }

  private pendingCardByUsername(username: string): Locator {
    const handle = username.startsWith("@") ? username : `@${username}`;
    return this.pendingRequestCards().filter({ has: this.page.getByText(handle, { exact: true }) }).first();
  }

  async expectPendingRequestFromUserVisible(username: string): Promise<void> {
    await this.openRequestsTab();
    await this.chooseRequestsFilterPending();

    const card = this.pendingCardByUsername(username);
    await expect(card).toBeVisible({ timeout: 15_000 });
    await expect(this.usernameInPendingCard(card)).toHaveText(username.startsWith("@") ? username : `@${username}`);
  }

  async acceptPendingRequestFromUser(username: string): Promise<string> {
    await this.openRequestsTab();
    await this.chooseRequestsFilterPending();

    const card = this.pendingCardByUsername(username);
    await expect(card).toBeVisible({ timeout: 15_000 });

    const href = await this.profileLinkInPendingCard(card).getAttribute("href");
    if (!href) throw new Error("Pending request profile href is null");

    await this.acceptButtonInPendingCard(card).click();
    return href.split("?")[0];
  }

  async rejectPendingRequestFromUser(username: string): Promise<string> {
    await this.openRequestsTab();
    await this.chooseRequestsFilterPending();

    const card = this.pendingCardByUsername(username);
    await expect(card).toBeVisible({ timeout: 15_000 });

    const href = await this.profileLinkInPendingCard(card).getAttribute("href");
    if (!href) throw new Error("Pending request profile href is null");

    await this.rejectButtonInPendingCard(card).click();
    return href.split("?")[0];
  }

  private friendCardsInFriendsTab(): Locator {
    return this.page
      .locator('a[href^="/@"]')
      .locator("xpath=ancestor::div[contains(@class,'flex')][1]");
  }

  private friendsCardByUsername(username: string): Locator {
    const handle = username.startsWith("@") ? username : `@${username}`;
    return this.friendCardsInFriendsTab().filter({ has: this.page.getByText(handle, { exact: true }) }).first();
  }

  async expectFriendVisibleInFriendsTabAfterReload(username: string): Promise<void> {
    await this.openFriendsTop();
    await this.openFriendsTab();

    await this.page.reload();
    await this.openFriendsTop();
    await this.openFriendsTab();

    await expect(this.friendsCardByUsername(username)).toBeVisible({ timeout: 15_000 });
  }

  async gotoProfile(username: string): Promise<void> {
    const u = username.startsWith("@") ? username.slice(1) : username;
    await this.page.goto(`/@${u}?dk=yf`);
    await expect(this.page.getByText(`@${u}`, { exact: true })).toBeVisible({ timeout: 15_000 });
  }

  // --- Profile (friend button) helpers ---
  private profileFriendButton(): Locator {
    return this.page.getByTestId("friend-button").first();
  }

  async sendFriendRequestFromProfileExpectRequested(timeout = 15_000): Promise<void> {
    const btn = this.profileFriendButton();
    await expect(btn).toBeVisible({ timeout });

    if (await btn.getByText(/requested/i).count()) return;

    // guard: must be "Add friend"
    await expect(btn).toContainText(/add friend/i, { timeout });

    await btn.click();
    await expect(btn).toContainText(/requested/i, { timeout });
  }

  async unfriendFromProfileExpectAddFriend(timeout = 15_000): Promise<void> {
    const btn = this.profileFriendButton();
    await expect(btn).toBeVisible({ timeout });

    if (await btn.getByText(/add friend/i).count()) return;

    // If Requested - cannot "unfriend" (not friends yet). Leave as is.
    if (await btn.getByText(/requested/i).count()) return;

    // Expect Unfriend (or similar) then click to open confirm modal
    await btn.click();

    const unfriendConfirmModal = new UnfriendConfirmModal(this.page);
    await unfriendConfirmModal.expectVisible(undefined, timeout);
    await unfriendConfirmModal.clickUnfriend();

    await expect(btn).toContainText(/add friend/i, { timeout });
  }

  private handleSpanExact(handle: string): Locator {
    const escaped = handle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return this.page.locator("span.bold-mini-text").filter({ hasText: new RegExp(`^${escaped}$`) });
  }

  async expectUserNotInCurrentListByUsername(username: string): Promise<void> {
    const raw = username.startsWith("@") ? username.slice(1) : username;
    const handle = `@${raw}`;

    await expect(this.searchInput).toBeVisible({ timeout: 10_000 });
    await this.searchInput.fill(raw);
    await expect(this.searchInput).toHaveValue(raw);

    await expect(this.handleSpanExact(handle)).toHaveCount(0);
  }

  async expectUserInCurrentListByUsername(username: string): Promise<void> {
    // у search вводимо БЕЗ "@"
    const raw = username.startsWith("@") ? username.slice(1) : username;

    // у списку очікуємо handle з "@"
    const handle = `@${raw}`;

    await expect(this.searchInput).toBeVisible({ timeout: 10_000 });
    await this.searchInput.fill(raw);
    await expect(this.searchInput).toHaveValue(raw);

    await expect(this.handleSpanExact(handle)).toHaveCount(1);
  }


  async expectUserNotInFriends(username: string): Promise<void> {
    await this.openFriendsTop();
    await this.openFriendsTab();
    await this.expectUserNotInCurrentListByUsername(username);
  }

  async expectUserInFriends(username: string): Promise<void> {
    await this.openFriendsTop();
    await this.openFriendsTab();
    await this.expectUserInCurrentListByUsername(username);
  }

  async expectUserInFollowers(username: string): Promise<void> {
    await this.openFollowersTop();
    await this.page.waitForTimeout(2000);
    await this.expectUserInCurrentListByUsername(username);
  }

  async expectUserInFollowing(username: string): Promise<void> {
    await this.openFollowingTop();
    await this.page.waitForTimeout(2000);
    await this.expectUserInCurrentListByUsername(username);
  }

}

