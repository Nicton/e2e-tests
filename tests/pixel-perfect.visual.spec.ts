import { expect, test } from '@playwright/test';
import { MultiUser } from '../utils/MultiUser';
import { SideMenu } from '../pages/components/SideMenu';
import { ChannelsPage } from '../pages/ChannelsPage';
import { CreateChannelPage } from '../pages/CreateChannelPage';

async function captureStep(page: any, snapshotName: string) {
  await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
  await page.waitForTimeout(250);

  await expect.soft(page).toHaveScreenshot(snapshotName, {
    fullPage: true,
  });
}

test.describe('Pixel perfect visual journey', () => {
  test('creator route: channels -> create channel (soft visual assertions)', async ({ browser }, testInfo) => {
    const mu = new MultiUser(browser);
    await mu.add('Creator', { storageState: 'storage/Creator.json' });

    await mu.as('Creator', 'Visual route', async (page) => {
      const sideMenu = new SideMenu(page);
      const channelsPage = new ChannelsPage(page);
      const createChannelPage = new CreateChannelPage(page);
      const origin = `https://${process.env.ENVIRONMENT}.sociala.online`;

      await test.step('Open app root', async () => {
        await sideMenu.open();
        await sideMenu.closeSidebar();
        await captureStep(page, `01-home.png`);
      });

      await test.step('Open channels page', async () => {
        await sideMenu.goToChannels();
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

