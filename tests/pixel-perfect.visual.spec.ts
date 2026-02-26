import { expect, test } from '@playwright/test';
import { MultiUser } from '../utils/MultiUser';
import { ChannelsPage } from '../pages/ChannelsPage';
import { CreateChannelPage } from '../pages/CreateChannelPage';
import { LoginPage } from '../pages/LoginPage';

async function captureStep(page: any, snapshotName: string) {
  await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
  await page.waitForTimeout(250);

  await expect.soft(page).toHaveScreenshot(snapshotName, {
    fullPage: false,
  });
}

async function ensureCreatorAuth(page: any) {
  const login = new LoginPage(page);
  const password = process.env.TEST_PASSWORD;

  await page.waitForTimeout(300);
  const onLoginPage = page.url().includes('/auth/login');
  const loginVisible = await login.emailInput.isVisible({ timeout: 1200 }).catch(() => false);

  if (!onLoginPage && !loginVisible) return;

  if (!password) throw new Error('TEST_PASSWORD is required for visual auth fallback.');

  if (!onLoginPage) {
    await page.goto(`https://${process.env.ENVIRONMENT}.sociala.online/auth/login`, { waitUntil: 'domcontentloaded' });
  }

  await login.login('creator@sociala.com', password);
  await page.waitForLoadState('domcontentloaded');
}

test.describe('Pixel perfect visual journey', () => {
  test('creator route: channels -> create channel (soft visual assertions)', async ({ browser }, testInfo) => {
    const mu = new MultiUser(browser);
    await mu.add('Creator', { storageState: 'storage/Creator.json' });

    await mu.as('Creator', 'Visual route', async (page) => {
      const channelsPage = new ChannelsPage(page);
      const createChannelPage = new CreateChannelPage(page);
      const origin = `https://${process.env.ENVIRONMENT}.sociala.online`;

      await test.step('Open app root by direct URL', async () => {
        await page.goto(`${origin}/`, { waitUntil: 'domcontentloaded' });
        await ensureCreatorAuth(page);
        await page.goto(`${origin}/`, { waitUntil: 'domcontentloaded' });
        await captureStep(page, `01-home.png`);
      });

      await test.step('Open channels page by direct URL', async () => {
        await page.goto(`${origin}/channel?dk=yf`, { waitUntil: 'domcontentloaded' });
        await ensureCreatorAuth(page);
        await page.goto(`${origin}/channel?dk=yf`, { waitUntil: 'domcontentloaded' });
        await expect.soft(channelsPage.createChannelButton).toBeVisible({ timeout: 15_000 });
        await captureStep(page, `02-channels.png`);
      });

      await test.step('Open my channels tab', async () => {
        await channelsPage.openMyChannels();
        await page.waitForTimeout(400);
        await captureStep(page, `03-my-channels.png`);
      });

      await test.step('Open create channel form', async () => {
        await channelsPage.clickCreateChannel();
        await createChannelPage.expectOpened();
        await captureStep(page, `04-create-channel.png`);
      });
    });

    await mu.close();

    const isUpdatingSnapshots = testInfo.config.updateSnapshots !== 'none';
    if (!isUpdatingSnapshots) {
      // Keep this test green only when all soft visual assertions passed.
      expect(testInfo.errors, 'Visual diffs were found. See HTML report + attachments.').toEqual([]);
    }
  });
});

