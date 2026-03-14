import { test, expect } from '@playwright/test';
import { qase } from 'playwright-qase-reporter';
import { MultiUser } from '../utils/MultiUser';
import { SideMenu } from '../pages/components/SideMenu';
import { SharedSteps } from './shared-steps';
import { MyChannelPage } from '../pages/MyChannelPage';
import { Header } from '../pages/components/Header';
import { NewsFeedPage } from '../pages/NewsFeedPage';
import { LoginPage } from '../pages/LoginPage';
import { DbService } from '../utils/DbService';

// Newsfeed visibility rules:
// Allowed:
// 1) Free posts from PUBLIC FREE channel
// 2) Paid posts from PUBLIC FREE channel (exclusive CTA)
// 3) Free posts from USER PROFILE
// 4) Paid posts from USER PROFILE
// Not allowed:
// - posts from PRIVATE channels
// - posts from PAID channels (subscription + one-time)

function isUserHackDisabled(): boolean {
  const raw = (process.env.DISABLE_USER_HACK ?? process.env.SKIP_USER_PASSWORD_HACK ?? '').trim().toLowerCase();
  return ['1', 'true', 'yes', 'on'].includes(raw);
}

async function ensureLoggedIn(page: any, email: string) {
  // Hard auth check: wallet must be accessible. If redirected to /auth, login.
  const walletUrl = `https://${process.env.ENVIRONMENT}.sociala.online/wallet`;
  await page.goto(walletUrl, { waitUntil: 'domcontentloaded' });

  if (/\/auth(\/|$)/i.test(page.url())) {
    // To avoid "Invalid email or password" caused by stale storageState,
    // ensure password in DB matches TEST_PASSWORD (unless hack disabled).
    if (!isUserHackDisabled() && (email === 'creator@sociala.com' || email === 'viewer@sociala.com')) {
      const db = new DbService();
      await db.updateUserPassword(email.startsWith('creator') ? 'creator' : 'viewer');
    }

    const loginPage = new LoginPage(page);
    await loginPage.login(email, process.env.TEST_PASSWORD!);
  }
}

async function expectTitlesPresent(feed: NewsFeedPage, titles: string[]) {
  for (const t of titles) {
    await expect(feed.postByTitle(t).root, `Expected post visible in feed: ${t}`).toBeVisible({ timeout: 30_000 });
  }
}

async function expectTitlesAbsent(page: any, titles: string[]) {
  for (const t of titles) {
    const found = page.locator('article[data-post-id] h2').filter({ hasText: t }).first();
    await expect(found, `Expected post NOT visible in feed: ${t}`).toHaveCount(0);
  }
}

async function createFreePostInProfile(page: any, title: string, shared: SharedSteps) {
  const sideMenu = new SideMenu(page);
  await sideMenu.clickCreate();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible({ timeout: 15_000 });
  await dialog.getByText('Free post', { exact: true }).click({ timeout: 15_000 });

  // Choose origin (My profile) if prompted
  const myProfileRow = page.locator('button, [role="button"], a').filter({ hasText: /^My profile$/ });
  if (await myProfileRow.first().isVisible({ timeout: 3_000 }).catch(() => false)) {
    await Promise.all([
      expect(page.getByPlaceholder('Post title')).toBeVisible({ timeout: 15_000 }),
      myProfileRow.first().click({ timeout: 15_000 }),
    ]);
  }

  await shared.createNewFreePost(page, title);
}

test.describe('Newsfeed / visibility rules', () => {
  test.setTimeout(5 * 60_000);

  test(qase(100010, 'Newsfeed: visibility rules (creator + viewer) for allowed post origins and channel types'), async ({ browser }) => {
    const mu = new MultiUser(browser);
    await mu.add('Creator', { storageState: 'storage/Creator.json' });
    await mu.add('Viewer', { storageState: 'storage/Viewer.json' });

    const shared = new SharedSteps();

    // Titles we will assert in newsfeed
    const mustShow: string[] = [];
    const mustNotShow: string[] = [];

    await mu.as('Creator', 'Seed channels/posts for newsfeed visibility', async (page) => {
      console.log('[NF-VIS] seeding start');
      const sideMenu = new SideMenu(page);
      const myChannelPage = new MyChannelPage(page);
      const header = new Header(page);

      await sideMenu.open();
      await ensureLoggedIn(page, 'creator@sociala.com');

      // 1) Free PUBLIC channel with 4 free posts (stability requirement)
      console.log('[NF-VIS] create free public channel');
      await shared.createNewFreeChannel(page, 'public');
      for (let i = 1; i <= 4; i++) {
        const title = `[NF-VIS] public-free-${i} ${Date.now()}`;
        mustShow.push(title);
        await myChannelPage.startNewPostLabel.click({ timeout: 15_000 });
        await shared.createNewFreePost(page, title);
      }

      // + paid post in the same public channel
      {
        const title = `[NF-VIS] public-paid-1 ${Date.now()}`;
        mustShow.push(title);
        await myChannelPage.startNewPostLabel.click({ timeout: 15_000 });
        await shared.createNewPaidPost(page, title);
      }

      // 2) Free PRIVATE channel (posts must NOT appear in newsfeed)
      console.log('[NF-VIS] create free private channel');
      await sideMenu.open();
      await ensureLoggedIn(page, 'creator@sociala.com');
      await shared.createNewFreeChannel(page, 'private');
      {
        const title = `[NF-VIS] private-free-1 ${Date.now()}`;
        mustNotShow.push(title);
        await myChannelPage.startNewPostLabel.click({ timeout: 15_000 });
        await shared.createNewFreePost(page, title);
      }

      // 3) Paid channel (one-time) — posts must NOT appear in newsfeed
      console.log('[NF-VIS] create paid one-time channel');
      await sideMenu.open();
      await ensureLoggedIn(page, 'creator@sociala.com');
      await shared.createNewPaidChannel(page, 'One-time payment');
      {
        const title = `[NF-VIS] paid-onetime-1 ${Date.now()}`;
        mustNotShow.push(title);
        await myChannelPage.startNewPostLabel.click({ timeout: 15_000 });
        await shared.createNewPaidPost(page, title);
      }

      // 4) Paid channel (subscription) — posts must NOT appear in newsfeed
      console.log('[NF-VIS] create paid subscription channel');
      await sideMenu.open();
      await ensureLoggedIn(page, 'creator@sociala.com');
      await shared.createNewPaidChannel(page, 'Subscription');
      {
        const title = `[NF-VIS] paid-subscription-1 ${Date.now()}`;
        mustNotShow.push(title);
        await myChannelPage.startNewPostLabel.click({ timeout: 15_000 });
        await shared.createNewPaidPost(page, title);
      }

      // 5) Profile posts (free + paid) must appear in newsfeed
      console.log('[NF-VIS] create profile posts');
      await sideMenu.open();
      await ensureLoggedIn(page, 'creator@sociala.com');
      await header.openUserMenu();
      await header.myProfileButton.click({ timeout: 15_000 });
      await page.waitForLoadState('domcontentloaded');

      // Free profile post
      {
        const title = `[NF-VIS] profile-free-1 ${Date.now()}`;
        mustShow.push(title);
        await sideMenu.open();
        await createFreePostInProfile(page, title, shared);
      }

      // Paid profile post
      {
        const title = `[NF-VIS] profile-paid-1 ${Date.now()}`;
        mustShow.push(title);
        await sideMenu.open();
        await sideMenu.openCreateNewPaidPostInProfile();
        await shared.createNewPaidPost(page, title);
      }
    });

    const verifyAs = async (actor: 'Creator' | 'Viewer') => {
      await mu.as(actor, `Verify newsfeed visibility as ${actor}`, async (page) => {
        const sideMenu = new SideMenu(page);
        await sideMenu.open();
        await ensureLoggedIn(page, `${actor.toLowerCase()}@sociala.com`);
        await sideMenu.goToNewsfeed();
        const feed = new NewsFeedPage(page);
        await feed.assertLoaded();

        // Must show
        await expectTitlesPresent(feed, mustShow);

        // Must NOT show
        await expectTitlesAbsent(page, mustNotShow);
      });
    };

    await verifyAs('Creator');
    await verifyAs('Viewer');

    await mu.close();
  });
});
