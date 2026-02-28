import { Page, Locator, expect } from '@playwright/test';

type BlockType = 'Text' | 'Image' | 'Video' | 'CTA';

export class IntroPostPage {
  readonly page: Page;

  // Header
  readonly title: Locator;        // "Free intro post"
  readonly subtitle: Locator;     // "Use this intro post to introduce..."
  readonly backButton: Locator;
  readonly description: Locator;
  readonly postPrice: Locator;

  // Step indicator labels
  readonly stepPost: Locator;
  readonly stepPreview: Locator;
  readonly stepSettings: Locator;
  readonly stepPublish: Locator;

  // Form fields
  readonly postTitleTextarea: Locator; // placeholder="Post title"

  // Footer buttons
  readonly footer: Locator;
  readonly cancelButton: Locator;
  readonly nextButton: Locator;
  readonly confirmCheckbox: Locator;
  readonly confirm18PlusCheckbox: Locator;
  readonly saveButton: Locator;

  // Blocks region
  readonly blocksContainer: Locator;

  // Add block section
  readonly addBlockSection: Locator;

  constructor(page: Page) {
    this.page = page;

    // Root container for this wizard
    this.title = page.getByText('Free intro post', { exact: true });
    this.description = page.locator('textarea');
    this.subtitle = page.getByText(/Use this intro post to/i);
    this.postPrice = page.locator('[name="price"]');
    this.backButton = page.locator('div.Header-module_nav__NLW9M__form button').first();

    this.stepPost = page.getByText('Post', { exact: true });
    this.stepPreview = page.getByText('Preview', { exact: true });
    this.stepSettings = page.getByText('Settings', { exact: true });

    this.postTitleTextarea = page.getByPlaceholder('Post title');

    this.footer = page.locator('footer, [class*="Footer"], .mt-auto').filter({ has: page.locator('button') }).last();
    this.cancelButton = this.footer.locator('button:visible').first();
    this.nextButton = this.footer.getByRole('button', { name: /^Next$/i }).or(this.footer.locator('button:visible').last());
    this.saveButton = this.footer.getByRole('button', { name: /^Save$/i }).or(this.footer.locator('button:visible').last());
    this.stepPublish = this.footer.getByRole('button', { name: /^Publish$/i }).or(this.footer.locator('button:visible').last());
    this.confirmCheckbox = page.locator('input[type="checkbox"]');
    this.confirm18PlusCheckbox = page.locator('#isSFW');


    this.blocksContainer = page.locator('[data-rfd-droppable-id="droppable"]');

    // “Add new block” heading exists, use it as an anchor
    this.addBlockSection = page.getByText('Add new block', { exact: true }).locator('..').locator('..');
  }

  async assertLoaded(): Promise<void> {
    await expect.soft(this.title).toBeVisible();
    await expect.soft(this.postTitleTextarea).toBeVisible();
    await expect.soft(this.nextButton).toBeVisible();
    await expect.soft(this.blocksContainer).toBeVisible();
  }

  async setPostTitle(title: string): Promise<void> {
    await this.postTitleTextarea.click();
    await this.postTitleTextarea.fill(title);
  }

  lastTextEditorByIndex(): Locator {
    return this.blocksContainer.getByRole('textbox').last();
  }

  async fillLastTextBlock(text: string): Promise<void> {
    const editor = this.page.locator('.ck-editor__editable[contenteditable="true"]').first();

    await editor.click();
    await editor.fill(text);
  }

  async addBlock(type: BlockType): Promise<void> {
    const action = this.addBlockSection.getByText(type, { exact: true });
    await expect.soft(action).toBeVisible();
    await action.click();
  }

  /**
   * Находит Image-блок по заголовку "PNG, JPG, JPEG or GIF formats"
   */
  imageBlock(): Locator {
    return this.blocksContainer
      .locator('[data-rfd-draggable-id]')
      .filter({ hasText: 'PNG, JPG, JPEG or GIF formats' })
      .first();
  }

  async uploadImages(paths: string[]): Promise<void> {
    const block = this.imageBlock();
    await expect.soft(block).toBeVisible();

    const fileInput = block.locator('input[type="file"][accept*="image"]');
    await expect.soft(fileInput).toHaveCount(1);

    await fileInput.setInputFiles(paths);
  }

  ctaBlock(): Locator {
    return this.blocksContainer
      .locator('[data-rfd-draggable-id]')
      .filter({ hasText: 'CTA button' })
      .first();
  }

  async assertCtaBlockVisible(): Promise<void> {
    await expect.soft(this.ctaBlock()).toBeVisible();
    await expect.soft(this.ctaBlock().getByRole('button', { name: /Follow/i })).toBeVisible();
  }

  async clickNext(): Promise<void> {
    await expect.soft(this.nextButton).toBeVisible({ timeout: 10_000 });
    await this.nextButton.click({ timeout: 10_000, force: true });
  }

  async next(): Promise<void> {
    await this.clickNext();
  }

  async clickSave(): Promise<void> {
    await expect.soft(this.saveButton).toBeVisible({ timeout: 10_000 });
    await this.saveButton.click({ timeout: 10_000 });
  }

  async checkConfirmIfPresent(): Promise<void> {
    await this.page.waitForTimeout(2000);
    if (await this.confirm18PlusCheckbox.isVisible({ timeout: 10_000 })) {
      await this.confirm18PlusCheckbox.last().click({ force: true });

      if (await this.confirm18PlusCheckbox.isChecked({ timeout: 5_000 }) == false) {
        await this.page.waitForTimeout(500);
        await this.confirm18PlusCheckbox.last().click();
      }

      if (await this.confirm18PlusCheckbox.isChecked({ timeout: 5_000 }) == false) {
        await this.page.waitForTimeout(500);
        await this.confirm18PlusCheckbox.last().click();
      }
    }
  }

  async cancel(): Promise<void> {
    await this.cancelButton.click();
  }
}
