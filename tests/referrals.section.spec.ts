import { expect, Page, test } from '@playwright/test';
import { MultiUser } from '../utils/MultiUser';
import { SharedSteps } from './shared-steps';
import { SideMenu } from '../pages/components/SideMenu';
import { ChannelPage } from '../pages/ChannelPage';
import { MyChannelPage } from '../pages/MyChannelPage';
import { UserFeedPage } from '../pages/UserFeedPage';
import { DonationModal } from '../pages/components/modals/DonationModal';
import { DonationSuccessModal } from '../pages/components/modals/DonationSuccessModal';
import { MailpitService } from '../utils/mailpitService';
import { ReferralsPage } from '../pages/ReferralsPage';
import { ReferralActor, registerReferralUserFromLink } from './referral-user.steps';
import { buildReferralUsers } from '../utils/referralUsersFactory';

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

  console.log(`[profileUrl] ${profileUrl}`);
  await page.goto(profileUrl, { waitUntil: 'domcontentloaded' });

  await userFeedPage.clickDonateFromProfile();

  await donationModal.waitForOpen();
  await donationModal.selectCadence('one-time');
  await donationModal.choosePresetAmount(amount);
  await donationModal.fillMessage('Referral test donation');
  await donationModal.submit();

  const sharedSteps = new SharedSteps();
  await sharedSteps.fillStripe(page);

  await donationSuccessModal.waitForOpen();
  await donationSuccessModal.confirm();
}

async function purchasePaidPost(page: Page): Promise<void> {
  const channelPage = new ChannelPage(page);

  await expect.soft(channelPage.showMoreAndPaidPartButton).toBeVisible({ timeout: WAIT_MS });
  const target = channelPage.showMoreAndPaidPartButton.last();
  await page.waitForTimeout(500);
  await target.hover({ timeout: WAIT_MS });
  await page.waitForTimeout(500);
  await target.click({ timeout: WAIT_MS, force: true });
  await page.waitForTimeout(500);
  await target.click({ timeout: WAIT_MS, force: true });

  await expect.soft(channelPage.payButton).toBeVisible({ timeout: WAIT_MS });
  await channelPage.payButton.click({ timeout: WAIT_MS, force: true });


  const sharedSteps = new SharedSteps();
  await sharedSteps.fillStripe(page);
}

test.describe('Referrals section', () => {
  test('Referral flow: create channel/post, invite users, verify summary/details', async ({ browser }) => {
    test.setTimeout(3 * 60 * 1000);
    const mu = new MultiUser(browser);
    const sharedSteps = new SharedSteps();
    const mailpit = new MailpitService();

    await mu.add('Creator', { storageState: 'storage/Creator.json' });
    await mu.add('Viewer', { storageState: 'storage/Viewer.json' });
    await mu.add('Anonim', { storageState: 'storage/Anonim.json' });

    let creatorChannelLink = '';
    let creatorProfileLink = '';
    let viewerProfileLink = '';

    let referralsLink = '';
    let invitedBefore = 0;
    let earningsBefore = 0;

    const referralUsers = buildReferralUsers(1);

    await mu.as('Creator', 'Create free channel + paid post and copy channel link', async (page) => {
      stepLog('Creator: start channel + paid post flow');
      const sideMenu = new SideMenu(page);
      const myChannelPage = new MyChannelPage(page);
      const sharedSteps = new SharedSteps();

      await sideMenu.open();

      // Step 1: free channel creation (fail-fast retries)
      stepLog('Creator: creating free public channel');
      await sharedSteps.createNewFreeChannel(page, 'public');
      await expect.soft(myChannelPage.startNewPostLabel).toBeVisible({ timeout: WAIT_MS });

      // Step 0 cont.: intro post in that channel
      stepLog('Creator: creating intro post in channel');
      await expect.soft(myChannelPage.startNewPostLabel).toBeVisible({ timeout: WAIT_MS });
      await myChannelPage.startNewPostLabel.click();
      await sharedSteps.createIntroPost(page);

      // Step 1 cont.: paid post in that channel
      stepLog('Creator: creating paid post in channel');
      await expect.soft(myChannelPage.startNewPostLabel).toBeVisible({ timeout: WAIT_MS });
      await myChannelPage.paidToggle.click({ force: true });
      await myChannelPage.startNewPostLabel.click();
      await sharedSteps.createNewPaidPost(page);

      // Step 2: copy channel link
      await expect.soft(myChannelPage.copyLinkButton.first()).toBeVisible({ timeout: WAIT_MS });
      await myChannelPage.copyLinkButton.first().click();
      creatorChannelLink = (await page.evaluate(() => navigator.clipboard.readText())).trim();
      expect.soft(creatorChannelLink).toContain('https://');
      expect.soft(creatorChannelLink).toContain('/@');

      creatorProfileLink = page.url();
    });

    await mu.as('Viewer', 'Open viewer profile page', async (page) => {

      await test.step('[Viewer-separate] Open referrals, copy referral link, remember baseline + own profile link', async () => {
        stepLog('Viewer(separate context): opening referrals and saving baseline');
        const sideMenu = new SideMenu(page);
        const referralsPage = new ReferralsPage(page);

        await sideMenu.open();
        await sideMenu.goToReferral();
        await referralsPage.expectLoaded();

        invitedBefore = await referralsPage.getInvitedCount();
        earningsBefore = await referralsPage.getTotalEarningsNumber();

        referralsLink = await referralsPage.copyReferralLinkFromClipboard();
        expect.soft(referralsLink).toContain('dk=');

        viewerProfileLink = `https://${envName()}.sociala.online/@viewer`;
      });

      creatorProfileLink = creatorChannelLink;

      // Step 5-9: create and keep referral actor(s) alive till the end of the test.
      const referralActors: ReferralActor[] = [];
      for (const user of referralUsers) {
        await mu.as('Anonim', `Register and setup referral user ${user.email}`, async (page) => {
          stepLog(`Referral user: signup start for ${user.email}`);
          const actor = await registerReferralUserFromLink(browser, referralsLink, user.email, stepLog, mailpit);
          referralActors.push(actor);

          stepLog(`Referral user: deposit for ${user.email}`);
          stepLog(`Referral user: before deposit ${user.email}`);
          await sharedSteps.deposit(actor.page, 80);
          stepLog(`Referral user: after deposit ${user.email}`);

          stepLog(`Referral user: buying paid post for ${user.email}`);
          await actor.page.goto(creatorChannelLink, { waitUntil: 'domcontentloaded' });
          await purchasePaidPost(actor.page);
          stepLog(`Referral user: paid post purchased ${user.email}`);

          stepLog(`Referral user: donate creator for ${user.email}`);
          await openAndDonateOnProfile(actor.page, creatorProfileLink, 10);
          stepLog(`Referral user: creator donation done ${user.email}`);

          stepLog(`Referral user: donate viewer for ${user.email}`);
          await openAndDonateOnProfile(actor.page, viewerProfileLink, 10);
          stepLog(`Referral user: viewer donation done ${user.email}`);
          stepLog(`Referral user: completed ${user.email}`);
        });
      }
      for (const actor of referralActors) {
        await actor.context.close();
      }
    });

    await mu.as('Viewer', 'Open viewer profile page', async (page) => {
      await test.step('[Viewer-separate] Refresh referrals and verify summary/details', async () => {
        stepLog('Viewer(separate context): validating referrals summary and details');
        const sideMenu = new SideMenu(page);
        const referralsPage = new ReferralsPage(page);

        await sideMenu.open();
        await sideMenu.goToReferral();
        await referralsPage.expectLoaded();
        await page.reload({ waitUntil: 'domcontentloaded' });
        await referralsPage.expectLoaded();

        const invitedAfter = await referralsPage.getInvitedCount();
        const earningsAfter = await referralsPage.getTotalEarningsNumber();

        expect.soft(invitedAfter).toBeGreaterThanOrEqual(invitedBefore + 1);
        expect.soft(earningsAfter).toBeGreaterThanOrEqual(earningsBefore);

        await referralsPage.expectHasSummaryRows(1);
        await referralsPage.openLastDetails();
        await referralsPage.expectDonateSourceVisible();

        const detailEarned = await referralsPage.getDetailsEarnedValues();
        expect.soft(detailEarned.length).toBeGreaterThan(0);
      });
    });

    await mu.close();
  });
});
