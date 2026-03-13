import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Page Object: Emoji Picker popup
 *
 * Based on provided DOM (after clicking emoji icon):
 * <div class="z-[99999]" style="position: fixed; ... z-index: 11000; transform: translate(...)">
 *   <div class="bg-white rounded-lg shadow-lg">
 *     ... EmojiPickerReact / epr-* classes ...
 */
export class EmojiPicker {
  readonly page: Page;
  readonly overlay: Locator;
  readonly panel: Locator;

  // Common EmojiPickerReact anchors
  readonly pickerRoot: Locator;
  readonly searchInput: Locator;
  readonly clearSearchButton: Locator;
  readonly categoryButtons: Locator;
  readonly emojiButtons: Locator;

  constructor(page: Page) {
    this.page = page;

    this.overlay = page.locator('div.z-\[99999\]').first();
    this.panel = this.overlay.locator('div.bg-white.rounded-lg.shadow-lg').first();

    // emoji-picker-react can render different root classes.
    // We anchor on the picker panel and then locate the "real" root as a block that contains an input.
    // In your snippets we see theme/root classes like `.epr_-6npj90` and dark-mode `.epr_-vj00gx`.
    const candidateRoot = this.panel.locator('.EmojiPickerReact, .epr-main, .epr_-6npj90, .epr_-vj00gx, [class^="epr_"]');

    // Prefer the element that actually contains the search input.
    this.pickerRoot = candidateRoot.filter({ has: this.panel.locator('input') }).first().or(candidateRoot.first());

    // Search input is present in most configs.
    this.searchInput = this.pickerRoot
      .locator('input[aria-label*="search" i], input[placeholder*="Search"], input[type="text"], input')
      .first();

    // Clear search is a dedicated button in emoji-picker-react
    // <button aria-label="Clear" class="... epr-btn-clear-search ..."><div class="epr-icn-clear-search"/></button>
    this.clearSearchButton = this.pickerRoot.locator('button[aria-label="Clear"], button.epr-btn-clear-search').first();

    // Category navigation buttons (emoji-picker-react renders classes like:
    // `.epr-icn-food_drink`, `.epr-icn-animals_nature`, etc.)
    this.categoryButtons = this.pickerRoot.locator('button[role="tab"], button[class*="epr-icn-"]');

    // Emoji buttons (exclude category tabs + utility buttons like Clear)
    this.emojiButtons = this.pickerRoot.locator('button[aria-label]:not([role="tab"]):not([aria-label="Clear"])');
  }

  async assertVisible(): Promise<void> {
    await expect(this.overlay).toBeVisible({ timeout: 10_000 });
    await expect(this.panel).toBeVisible({ timeout: 10_000 });
    await expect(this.pickerRoot).toBeVisible({ timeout: 10_000 });
  }

  async closeByEsc(): Promise<void> {
    await this.page.keyboard.press('Escape');
    await expect(this.overlay).toBeHidden({ timeout: 10_000 });
  }

  /**
   * Select emoji by accessible name.
   * In many builds each emoji is a <button aria-label="smile"> or similar.
   */
  async pickByAriaLabel(label: string): Promise<void> {
    const exact = this.emojiButtons.locator(`xpath=.//self::button[@aria-label="${cssEscape(label)}"]`).first();
    const partial = this.emojiButtons.locator(`xpath=.//self::button[contains(@aria-label, "${cssEscape(label)}")]`).first();

    const target = (await exact.count().catch(() => 0)) ? exact : partial;
    await expect(target).toBeVisible({ timeout: 10_000 });
    await target.click({ timeout: 10_000 });

    // Often picker closes after selection
    await this.overlay.waitFor({ state: 'hidden', timeout: 10_000 }).catch(() => {});
  }

  /**
   * Switch emoji category by Qase emoji-picker-react category class suffix.
   * Examples from your snippet:
   * - 'food_drink'
   * - 'animals_nature'
   * - 'activities'
   */
  async selectCategory(category: string): Promise<void> {
    // Category buttons are role=tab with class epr-icn-<category> (e.g. epr-icn-food_drink)
    const btn = this.pickerRoot.locator(`button[role="tab"].epr-icn-${cssEscape(category)}`).first();
    await expect(btn).toBeVisible({ timeout: 10_000 });
    await btn.click({ timeout: 10_000 });
  }

  /**
   * Pick first visible emoji button.
   * Useful as a stable fallback if aria-labels differ.
   */
  async pickFirstEmoji(): Promise<void> {
    const firstEmoji = this.emojiButtons.first();
    await expect(firstEmoji).toBeVisible({ timeout: 10_000 });
    await firstEmoji.click({ timeout: 10_000 });
    await this.overlay.waitFor({ state: 'hidden', timeout: 10_000 }).catch(() => {});
  }

  /**
   * Search emoji then click first result.
   */
  async searchAndPick(query: string): Promise<void> {
    if (await this.searchInput.isVisible({ timeout: 1_000 }).catch(() => false)) {
      await this.searchInput.fill(query);
    }

    const firstEmoji = this.emojiButtons.first();
    await expect(firstEmoji).toBeVisible({ timeout: 10_000 });
    await firstEmoji.click({ timeout: 10_000 });
    await this.overlay.waitFor({ state: 'hidden', timeout: 10_000 }).catch(() => {});
  }

  async clearSearch(): Promise<void> {
    // Button is only visible when search has a value (epr-visible-on-search-only)
    if (!(await this.clearSearchButton.isVisible({ timeout: 500 }).catch(() => false))) return;

    await this.clearSearchButton.click({ timeout: 10_000 });
    await expect(this.searchInput).toHaveValue('', { timeout: 10_000 });
  }
}

function cssEscape(s: string): string {
  // minimal escape for attribute selectors
  return s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}
