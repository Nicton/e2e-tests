import { Browser, BrowserContext, expect, Page, test } from '@playwright/test';
import { randomInt } from 'crypto';
import { MultiUser } from '../utils/MultiUser';
import { SharedSteps } from './shared-steps';
import { SideMenu } from '../pages/components/SideMenu';
import { ChannelPage } from '../pages/ChannelPage';
import { MyChannelPage } from '../pages/MyChannelPage';
import { UserFeedPage } from '../pages/UserFeedPage';
import { CreateChannelPage } from '../pages/CreateChannelPage';
import { DonationModal } from '../pages/components/modals/DonationModal';
import { DonationSuccessModal } from '../pages/components/modals/DonationSuccessModal';
import { LoginPage } from '../pages/LoginPage';
import { MailpitService } from '../utils/mailpitService';
import { ReferralsPage } from '../pages/ReferralsPage';

function randomGmail(prefix = 'test'): string {
  const n = randomInt(100000, 999999);
  return `${prefix}${Date.now()}${n}@gmail.com`;
}

function envName(): string {
  return (process.env.ENVIRONMENT ?? 'delta').trim().toLowerCase();
}

const WAIT_MS = 10_000;

function stepLog(step: string): void {
  // eslint-disable-next-line no-console
  console.log(`[referrals] ${step}`);
}

async function openAndDonateOnProfile(page: Page, profileUrl: string, amount: number): Promise<void> {
  const userFeedPage = new UserFeedPage(page);
  const donationModal = new DonationModal(page);
  const donationSuccessModal = new DonationSuccessModal(page);

  await page.goto(profileUrl, { waitUntil: 'domcontentloaded' });
  await userFeedPage.expectOpened(WAIT_MS);

  await userFeedPage.clickDonateFromProfile();

  await donationModal.waitForOpen();
  await donationModal.selectCadence('one-time');
  await donationModal.choosePresetAmount(amount);
  await donationModal.fillMessage('Referral test donation');
  await donationModal.submit();

  await donationSuccessModal.waitForOpen();
  await donationSuccessModal.confirm();
}

async function purchasePaidPost(page: Page): Promise<void> {
  const channelPage = new ChannelPage(page);

  await expect.soft(channelPage.showMoreButton).toBeVisible({ timeout: WAIT_MS });
  await channelPage.showMoreButton.click({ timeout: WAIT_MS, force: true });

  await expect.soft(channelPage.payButton).toBeVisible({ timeout: WAIT_MS });
  await channelPage.payButton.click({ timeout: WAIT_MS, force: true });
}

async function completeSignupFromReferral(
  browser: Browser,
  referralLink: string,
  email: string,
  mailpit: MailpitService,
): Promise<BrowserContext> {
  const ctx = await browser.newContext({ storageState: 'storage/Anonim.json' });
  const page = await ctx.newPage();

  const loginPage = new LoginPage(page);

  const url = new URL(referralLink);
  const registerUrl = `${url.origin}/auth/register${url.search}`;
  await page.goto(registerUrl, { waitUntil: 'domcontentloaded' });

  await loginPage.signup(email);

  const mail = await mailpit.waitForLatestMessage({
    to: email,
    environment: envName(),
    timeoutMs: 60_000,
    pollIntervalMs: 1_500,
  });

  const combined = `${mail.text}\n${mail.html}`;
  const authLink =
    mailpit.extractByRegex(combined, /(https?:\/\/[^\s"'<>]*\/auth[^\s"'<>]*)/, 1, 'i') ??
    mailpit.extractByRegex(combined, /(https?:\/\/[^\s"'<>]*sociala\.online[^\s"'<>]*)/, 1, 'i');

  const code = mailpit.extractAuthCode6(combined);

  if (authLink) {
    await page.goto(authLink, { waitUntil: 'domcontentloaded' });
  } else if (code) {
    const codeInputs = page.locator('input[name*="code"], input[autocomplete="one-time-code"], input[inputmode="numeric"]');
    const count = await codeInputs.count();

    if (count >= 6) {
      for (let i = 0; i < 6; i++) {
        await codeInputs.nth(i).fill(code[i]);
      }
    } else if (count > 0) {
      await codeInputs.first().fill(code);
    }

    const verifyButton = page.getByRole('button', { name: /verify|continue|next|confirm/i }).first();
    if (await verifyButton.isVisible().catch(() => false)) {
      await verifyButton.click();
    }
  } else {
    throw new Error(`Signup email for ${email} does not contain auth link or 6-digit code`);
  }

  await expect.soft(page).not.toHaveURL(/\/auth(\/|$)/, { timeout: WAIT_MS });

  return ctx;
}

test.describe('Referrals section', () => {
  test('Referral flow: create channel/post, invite users, verify summary/details', async ({ browser }) => {
    test.setTimeout(5 * 60 * 1000);
    const mu = new MultiUser(browser);
    const sharedSteps = new SharedSteps();
    const mailpit = new MailpitService();

    await mu.add('Creator', { storageState: 'storage/Creator.json' });
    await mu.add('Viewer', { storageState: 'storage/Viewer.json' });

    let creatorChannelLink = '';
    let creatorProfileLink = '';
    let viewerProfileLink = '';

    let referralsLink = '';
    let invitedBefore = 0;
    let earningsBefore = 0;

    const referralUsers = [randomGmail('test'), randomGmail('test')];

    await mu.as('Creator', 'Create free channel + paid post and copy channel link', async (page) => {
      stepLog('Creator: start channel + paid post flow');
      const sideMenu = new SideMenu(page);
      const myChannelPage = new MyChannelPage(page);
      const createChannelPage = new CreateChannelPage(page);

      await sideMenu.open();
      await page.goto(`https://${envName()}.sociala.online/channel`, { waitUntil: 'domcontentloaded' });

      // Step 1: free channel creation (fail-fast retries)
      stepLog('Creator: creating free public channel');
      let channelCreated = false;
      for (let attempt = 1; attempt <= 3 && !channelCreated; attempt++) {
        stepLog(`Creator: channel create attempt ${attempt}`);
        try {
          await expect.soft(sideMenu.createButton).toBeVisible({ timeout: WAIT_MS });
          await sideMenu.createButton.click();

          const newChannelOption = page.getByText('New channel', { exact: true }).first();
          await expect.soft(newChannelOption).toBeVisible({ timeout: WAIT_MS });
          await newChannelOption.click();

          const newChannelTitle = page.getByRole('heading', { name: /^New channel$/i }).first();
          await expect.soft(newChannelTitle).toBeVisible({ timeout: WAIT_MS });

          const freeToggle = page.locator('//input[@id="free"]/..').first();
          await expect.soft(freeToggle).toBeVisible({ timeout: WAIT_MS });
          await freeToggle.click();

          const publicRadio = page.locator('//span[normalize-space(.)="Public"]').first();
          await expect.soft(publicRadio).toBeVisible({ timeout: WAIT_MS });
          await publicRadio.click();

          const createBtn = page.getByRole('button', { name: /^Create$/ }).first();
          await expect.soft(createBtn).toBeEnabled({ timeout: WAIT_MS });
          await createBtn.click();

          await createChannelPage.fillChannelName(`referral_channel_${randomInt(1000, 9999)}`);
          await createChannelPage.fillDescription('referral test channel');
          await createChannelPage.fillNickname(`referral.nick.${randomInt(10000, 99999)}`);
          await createChannelPage.addCategories('Business', 'Coaching', 'AI & Machine Learning');
          await createChannelPage.submit();
          channelCreated = true;
        } catch (e) {
          stepLog(`Creator: attempt ${attempt} failed: ${String(e)}`);
          await page.screenshot({ path: `test-results/referrals-create-attempt-${attempt}.png`, fullPage: true });
          await page.goto(`https://${envName()}.sociala.online/channel`, { waitUntil: 'domcontentloaded' });
        }
      }

      expect.soft(channelCreated, 'Channel should be created').toBeTruthy();

      // Step 1 cont.: paid post in that channel
      stepLog('Creator: creating paid post in channel');
      await expect.soft(myChannelPage.startNewPostLabel).toBeVisible({ timeout: WAIT_MS });
      await myChannelPage.startNewPostLabel.click();
      await sharedSteps.createNewPaidPost(page);

      // Step 2: copy channel link
      await expect.soft(myChannelPage.copyLinkButton.first()).toBeVisible({ timeout: WAIT_MS });
      await myChannelPage.copyLinkButton.first().click();
      creatorChannelLink = (await page.evaluate(() => navigator.clipboard.readText())).trim();
      expect.soft(creatorChannelLink).toContain('http');

      creatorProfileLink = `https://${envName()}.sociala.online/@creator`;
    });

    await mu.as('Viewer', 'Open referrals, copy referral link, remember baseline + own profile link', async (page) => {
      stepLog('Viewer: opening referrals and saving baseline');
      const sideMenu = new SideMenu(page);
      const referralsPage = new ReferralsPage(page);

      await sideMenu.open();
      await sideMenu.goToReferral();
      await referralsPage.expectLoaded();

      invitedBefore = await referralsPage.getInvitedCount();
      earningsBefore = await referralsPage.getTotalEarningsNumber();

      referralsLink = await referralsPage.copyReferralLinkFromClipboard();
      expect.soft(referralsLink).toContain('dk=');

      // viewer profile URL is stable in current fixtures
      viewerProfileLink = `https://${envName()}.sociala.online/@viewer`;
    });

    if (!creatorProfileLink) {
      // fallback: derive from creator channel owner handle if possible
      creatorProfileLink = creatorChannelLink;
    }

    // Step 5-9: repeat for 2 newly registered users
    for (const email of referralUsers) {
      stepLog(`Referral user: signup start for ${email}`);
      const anonCtx = await completeSignupFromReferral(browser, referralsLink, email, mailpit);
      const page = await anonCtx.newPage();

      try {
        stepLog(`Referral user: deposit for ${email}`);
        // fund wallet for all 3 payments (paid post + 2 donations)
        await sharedSteps.deposit(page, 80);

        stepLog(`Referral user: buying paid post for ${email}`);
        // buy creator paid post
        await page.goto(creatorChannelLink, { waitUntil: 'domcontentloaded' });
        await purchasePaidPost(page);

        stepLog(`Referral user: donate creator for ${email}`);
        // donate creator profile
        await openAndDonateOnProfile(page, creatorProfileLink, 10);

        stepLog(`Referral user: donate viewer for ${email}`);
        // donate viewer profile
        await openAndDonateOnProfile(page, viewerProfileLink, 10);
      } finally {
        await anonCtx.close();
        stepLog(`Referral user: completed ${email}`);
      }
    }

    await mu.as('Viewer', 'Refresh referrals and verify summary/details', async (page) => {
      stepLog('Viewer: validating referrals summary and details');
      const sideMenu = new SideMenu(page);
      const referralsPage = new ReferralsPage(page);

      await sideMenu.open();
      await sideMenu.goToReferral();
      await referralsPage.expectLoaded();
      await page.reload({ waitUntil: 'domcontentloaded' });
      await referralsPage.expectLoaded();

      const invitedAfter = await referralsPage.getInvitedCount();
      const earningsAfter = await referralsPage.getTotalEarningsNumber();

      expect.soft(invitedAfter).toBeGreaterThanOrEqual(invitedBefore + 2);
      expect.soft(earningsAfter).toBeGreaterThanOrEqual(earningsBefore);

      // Summary list should contain detail rows/links
      await expect.soft(referralsPage.page.locator('a[href*="/referrals/history?"]').first()).toBeVisible({ timeout: 10_000 });
      const rows = await referralsPage.page.locator('a[href*="/referrals/history?"]').count();
      expect.soft(rows).toBeGreaterThanOrEqual(2);

      // Open detail page and validate content
      await referralsPage.openDetailByIndex(0);
      await referralsPage.expectDetailsPageLoaded();

      const sourceDonate = referralsPage.page.getByText(/^Donate$/i).first();
      await expect.soft(sourceDonate).toBeVisible({ timeout: 10_000 });

      const detailEarned = await referralsPage.getDetailsEarnedValues();
      expect.soft(detailEarned.length).toBeGreaterThan(0);
    });

    await mu.close();
  });
});
