import { Page, Locator, expect } from '@playwright/test';

type BlockType = 'Text' | 'Image' | 'Video' | 'CTA';

export class IntroPostPage {
  readonly page: Page;

  // Header
  readonly title: Locator;        // "Free intro post"
  readonly subtitle: Locator;     // "Use this intro post to introduce..."
  readonly backButton: Locator;

  // Step indicator labels
  readonly stepPost: Locator;
  readonly stepPreview: Locator;
  readonly stepSettings: Locator;
  readonly stepPublish: Locator;

  // Form fields
  readonly postTitleTextarea: Locator; // placeholder="Post title"

  // Footer buttons
  readonly cancelButton: Locator;
  readonly nextButton: Locator;
  readonly confirmCheckbox: Locator;
  readonly saveButton: Locator;

  // Blocks region
  readonly blocksContainer: Locator;

  // Add block section
  readonly addBlockSection: Locator;

  constructor(page: Page) {
    this.page = page;

    // Root container for this wizard
    this.title = page.getByText('Free intro post', { exact: true });
    this.subtitle = page.getByText(/Use this intro post to/i);

    this.backButton = page.locator('div.Header-module_nav__NLW9M__form button').first();

    this.stepPost = page.getByText('Post', { exact: true });
    this.stepPreview = page.getByText('Preview', { exact: true });
    this.stepSettings = page.getByText('Settings', { exact: true });
    this.stepPublish = page.locator('#postCreationForm').getByText('Publish', { exact: true }).last();

    this.postTitleTextarea = page.getByPlaceholder('Post title');

    this.cancelButton = page.getByRole('button', { name: 'Cancel' });
    this.nextButton = page.getByRole('button', { name: 'Next' });
    this.saveButton = page.getByRole('button', { name: 'Save' });
    this.confirmCheckbox = page.locator('div>input[type="checkbox"]');

    this.blocksContainer = page.locator('[data-rfd-droppable-id="droppable"]');

    // “Add new block” heading exists, use it as an anchor
    this.addBlockSection = page.getByText('Add new block', { exact: true }).locator('..').locator('..');
  }

  async assertLoaded(): Promise<void> {
    await expect(this.title).toBeVisible();
    await expect(this.postTitleTextarea).toBeVisible();
    await expect(this.nextButton).toBeVisible();
    await expect(this.blocksContainer).toBeVisible();
  }

  async setPostTitle(title: string): Promise<void> {
    await this.postTitleTextarea.click();
    await this.postTitleTextarea.fill(title);
  }

  lastTextEditorByIndex(): Locator {
    return this.blocksContainer.getByRole('textbox').last();
  }

  async fillLastTextBlock(text: string): Promise<void> {
    const editor = this.lastTextEditorByIndex();
    await expect(editor).toBeVisible();
    await editor.click();
    await editor.fill(text);
  }

  async addBlock(type: BlockType): Promise<void> {
    const action = this.addBlockSection.getByText(type, { exact: true });
    await expect(action).toBeVisible();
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
    await expect(block).toBeVisible();

    const fileInput = block.locator('input[type="file"][accept*="image"]');
    await expect(fileInput).toHaveCount(1);

    await fileInput.setInputFiles(paths);
  }

  ctaBlock(): Locator {
    return this.blocksContainer
      .locator('[data-rfd-draggable-id]')
      .filter({ hasText: 'CTA button' })
      .first();
  }

  async assertCtaBlockVisible(): Promise<void> {
    await expect(this.ctaBlock()).toBeVisible();
    await expect(this.ctaBlock().getByRole('button', { name: /Follow/i })).toBeVisible();
  }

  async next(): Promise<void> {
    await this.nextButton.click();
  }

  async cancel(): Promise<void> {
    await this.cancelButton.click();
  }
}
