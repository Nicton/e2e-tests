import { Page, Locator, expect } from '@playwright/test';
import { IntroPostPage } from './CreatePostPage';

export class ChannelAfterCreationPage {
  readonly page: Page;

  // Left card (channel summary)
  readonly updateBannerButton: Locator;
  readonly editChannelButton: Locator;
  readonly channelTitle: Locator;
  readonly channelHandle: Locator;
  readonly channelDescription: Locator;

  // Right sidebar action
  readonly settingsLink: Locator;

  // Main CTA
  readonly introPostButton: Locator;

  constructor(page: Page) {
    this.page = page;

    this.updateBannerButton = page.getByRole('button', { name: 'Update channel banner' });
    this.editChannelButton = page.getByRole('button', { name: 'Edit channel' });

    // Channel title is a visible H2
    this.channelTitle = page.locator('h2').first();
    // Handle looks like @Nick.name801 (span)
    this.channelHandle = page.locator('span').filter({ hasText: /^@/ }).first();
    // Description paragraph in card
    this.channelDescription = page.locator('p').filter({ hasText: /Description/i }).first();

    this.settingsLink = page.getByRole('link', { name: 'Settings' });

    // Big button in the center: text "Intro post"
    this.introPostButton = page.getByRole('button', { name: /Intro post/i }).first();
  }

  async assertLoaded(): Promise<void> {
    await expect.soft(this.channelTitle).toBeVisible();
    await expect.soft(this.settingsLink).toBeVisible();
    await expect.soft(this.introPostButton).toBeVisible();
  }

  async openSettings(): Promise<void> {
    await this.settingsLink.click();
  }

  async openIntroPost(): Promise<IntroPostPage> {
    await this.introPostButton.click();
    const intro = new IntroPostPage(this.page);
    await intro.assertLoaded();
    return intro;
  }

  async getChannelSnapshot(): Promise<{ title: string; handle: string; description: string }> {
    const title = (await this.channelTitle.innerText()).trim();
    const handle = (await this.channelHandle.innerText()).trim();
    const description = (await this.channelDescription.innerText()).trim();
    return { title, handle, description };
  }
}
