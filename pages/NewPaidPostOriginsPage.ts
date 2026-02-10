// pages/NewPaidPostOriginsPage.ts
import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Page Object: "Choose where to post" screen for paid post creation.
 *
 * Key anchors in provided HTML:
 * - container: #postCreationForm[data-draft-id]
 * - header title: "New paid post"
 * - section title: "Choose where to post"
 * - origin items: <a class="Origin-module_wrap..."> with nested <span class="Origin-module_name...">
 */
export class NewPaidPostOriginsPage {
  readonly page: Page;

  // Root / stable anchors
  readonly root: Locator;
  readonly postCreationForm: Locator;

  // Header
  readonly backButton: Locator;
  readonly headerTitle: Locator;
  readonly headerDescription: Locator;

  // Section "Choose where to post"
  readonly descriptionOfChoosenPage: Locator;
  readonly originsList: Locator;
  readonly myChannelsLabel: Locator;

  // Common origin item locators
  readonly originItems: Locator;

  constructor(page: Page) {
    this.page = page;

    this.root = page.locator('.form-container');
    this.postCreationForm = page.locator('#postCreationForm');

    this.backButton = this.postCreationForm.locator('button.Header-module_backBtn__ByMch__form');
    this.headerTitle = this.postCreationForm.locator('.Header-module_title__X77jC__form');
    this.headerDescription = this.postCreationForm.locator('.Header-module_description__trAUP__form');

    this.descriptionOfChoosenPage = this.page.locator('.Header-module_description__trAUP__form');
    this.originsList = this.postCreationForm.locator('.Origins-module_list___Htap__form');
    this.myChannelsLabel = this.originsList.locator('.Origins-module_listLabel__XjHf6__form', { hasText: 'My channels' });

    this.originItems = this.originsList.locator('a.Origin-module_wrap___yQbU__form');
  }

  /**
   * Lightweight "is this page opened" check.
   * Use this at the beginning of flows to make selectors fail fast.
   */
  async expectOpened() {
    await expect(this.postCreationForm).toBeVisible();
    await expect(this.headerTitle).toHaveText('New paid post');
    await expect(this.descriptionOfChoosenPage).toHaveText('Choose where to post');
  }

  /**
   * Draft id from data attribute: data-draft-id="..."
   */
  async getDraftId(): Promise<string | null> {
    return await this.postCreationForm.getAttribute('data-draft-id');
  }

  /**
   * Navigate back.
   */
  async goBack() {
    await this.backButton.click();
  }

  /**
   * Click "My profile" origin.
   * In provided DOM it's the first origin item with name "My profile"
   */
  async chooseMyProfile() {
    await this.page.locator('* a[href*="/post/form?"] img').first().click({ trial: true, timeout: 5000 });
    await this.page.locator('* a[href*="/post/form?"] img').first().click({ trial: false, timeout: 5000 });
    
  }

  /**
   * Click an origin by the visible name inside <span class="Origin-module_name...">
   * Works for:
   * - "ChannelName113"
   * - "Free. public. Testing out a great channel name ..."
   * - etc.
   */
  async chooseOriginByName(name: string) {
    await this.page.getByText(name).last().click({ trial: true, timeout: 5000 });
    await this.page.getByText(name).last().click({ trial: false});
  }

  /**
   * Click an origin by href (useful when names are dynamic).
   * Example href in HTML:
   * - /post/form?isPaid=1&dk=2Sb
   * - /channel/@Nick.name712/post/form?isPaid=1&dk=2Sb
   */
  async chooseOriginByHref(href: string) {
    const link = this.originsList.locator(`a.Origin-module_wrap___yQbU__form[href="${href}"]`);
    await expect(link, `Origin with href "${href}" should exist`).toBeVisible();
    await link.click();
  }

  /**
   * Returns all visible origin names.
   * Useful for debugging assertions without brittle selectors.
   */
  async getAllOriginNames(): Promise<string[]> {
    const names = this.originItems.locator('span.Origin-module_name__l4Gnz__form');
    return await names.allTextContents();
  }

  /**
   * Returns count of origins.
   */
  async getOriginCount(): Promise<number> {
    return await this.originItems.count();
  }

  /**
   * Specific helper: click the first origin marked as Draft (has "Draft" label)
   * In provided HTML draft marker block:
   * <div class="Origin-module_draft__Pjpo3__form"><span ...>Draft</span></div>
   */
  async chooseFirstDraftOrigin() {
    const draft = this.originItems.filter({
      has: this.page.locator('.Origin-module_draft__Pjpo3__form', { hasText: 'Draft' }),
    });
    await expect(draft, 'At least one Draft origin should exist');
    await draft.first().click();
  }
}
