import { SideMenu } from "../pages/components/SideMenu";
import { Browser, BrowserContext, expect, Locator, type Page } from "@playwright/test";
import { NewChannelModal } from "../pages/components/modals/NewChannelModal";
import { CreateChannelPage } from "../pages/CreateChannelPage";
import { IntroPostPage as CreatePostPage } from "../pages/CreatePostPage";
import { randomInt } from 'node:crypto';
import { WalletPage } from "../pages/WalletPage";
import { StripeEmbeddedCheckout } from "../pages/components/StripeEmbeddedCheckout";
import { DepositSuccessModal } from "../pages/components/modals/DepositSuccessModal";
import { DonationModal } from "../pages/components/modals/DonationModal";
import { DonationSuccessModal } from "../pages/components/modals/DonationSuccessModal";
import { PostsFeed } from "../pages/components/PostsFeed";
import { NewPaidPostOriginsPage } from "../pages/NewPaidPostOriginsPage";
import { CreatedPost } from "../db/models/createdpost.models";
import fs from "fs";
import { FeedCustomizeModal } from "../pages/components/modals/FeedCustomizeModal";
import { LoginPage } from "../pages/LoginPage";
import { CompleteRegistrationPage } from "../pages/CompleteRegistrationPage";
import { MailpitService } from "../utils/mailpitService";
import { ReferralActor } from "./referral-user.steps";
import { UserFeedPage } from "../pages/UserFeedPage";
import { ChannelPage } from "../pages/ChannelPage";
import { NewPaidPostOriginsPage } from "../pages/NewPaidPostOriginsPage";
import { CreatedPost } from "../db/models/createdpost.models";
import fs from "fs";
import { FeedCustomizeModal } from "../pages/components/modals/FeedCustomizeModal";
import { LoginPage } from "../pages/LoginPage";
import { CompleteRegistrationPage } from "../pages/CompleteRegistrationPage";
import { MailpitService } from "../utils/mailpitService";
import { ReferralActor } from "./referral-user.steps";
import { UserFeedPage } from "../pages/UserFeedPage";
import { ChannelPage } from "../pages/ChannelPage";

export class SharedSteps {

    /**
     * Performs a full Google OAuth login flow via a Sociala login page:
     * 1. Clicks the "Continue with Google" button.
     * 2. Handles the Google popup, enters email and password.
     * 3. Clicks through any consent/permissions screens.
     * 4. Waits for the popup to close and the main page to confirm success.
     */
    async loginWithGoogle(page: Page, context: BrowserContext, email: string, password: string): Promise<void> {
        const googleLoginBtn = page
            .getByRole('button', { name: /Continue with Google/i })
            .or(page.locator('[href*="/auth/login/google"]'))
            .first();
        await googleLoginBtn.waitFor({ state: 'visible', timeout: 15000 });

        // Must register the listener BEFORE the click to avoid race conditions
        const googlePagePromise = context.waitForEvent('page', { timeout: 15000 }).catch(() => null);
        await googleLoginBtn.click();

        const popupPage = await googlePagePromise;
        // Fallback to main page if Google redirected in the same tab
        const googlePage = popupPage || page;

        await googlePage.waitForLoadState('domcontentloaded');
        await expect(googlePage).toHaveURL(/accounts\.google\.com/, { timeout: 15000 });

        // Step 1: Enter email
        const emailInput = googlePage.locator('input[type="email"], input#identifierId');
        await emailInput.waitFor({ state: 'visible', timeout: 15000 });
        await emailInput.fill(email);

        const emailNextBtn = googlePage
            .locator('#identifierNext button, button:has-text("Next"), button:has-text("Далее")')
            .first();
        await emailNextBtn.waitFor({ state: 'visible', timeout: 15000 });
        await emailNextBtn.click();

        // Step 2: Enter password (allow animation to settle before fill)
        const passwordInput = googlePage.locator('input[type="password"], input[name="Passwd"]');
        await passwordInput.waitFor({ state: 'visible', timeout: 15000 });
        await googlePage.waitForTimeout(1000);
        await passwordInput.fill(password);

        const passwordNextBtn = googlePage
            .locator('#passwordNext button, button:has-text("Next"), button:has-text("Далее")')
            .first();
        await passwordNextBtn.waitFor({ state: 'visible', timeout: 15000 });
        await passwordNextBtn.click();

        // Step 3: Handle any consent/permissions screens (e.g. "Continue", "Allow / Дозволити")
        for (let i = 0; i < 3; i++) {
            if (googlePage.isClosed()) break;

            const consentBtn = googlePage.locator([
                'button:has-text("Продовжити")',
                'button:has-text("Continue")',
                'button:has-text("Продолжить")',
                '[jsname="uRHG6"] button',
                'button:has-text("Дозволити")',
                'button:has-text("Allow")',
                'button:has-text("Разрешить")',
            ].join(', ')).first();

            const result = await Promise.race([
                googlePage.waitForEvent('close').then(() => 'closed'),
                consentBtn.waitFor({ state: 'visible', timeout: 8000 }).then(() => 'button').catch(() => 'timeout'),
            ]);

            if (result === 'closed') break;
            if (result === 'button') {
                await consentBtn.click();
                await googlePage.waitForTimeout(2000);
            } else {
                break;
            }
        }

        // Wait for the popup window to fully close
        if (!googlePage.isClosed()) {
            await googlePage.waitForEvent('close', { timeout: 30000 }).catch(() => { });
        }
    }



    private readonly testTextLorem: string = 'Lorem Ipsum is simply dummy text of the printing and typesetting industry. Lorem Ipsum has been the industrys standard dummy text ever since the 1500s, when an unknown printer took a galley of type and scrambled it to make a type specimen book. It has survived not only five centuries, but also the leap into electronic typesetting, remaining essentially unchanged. It was popularised in the 1960s with the release of Letraset sheets containing Lorem Ipsum passages, and more recently with desktop publishing software like Aldus PageMaker including versions of Lorem Ipsum.';
    private readonly testTextLorem100: string = 'Lorem Ipsum is simply dummy text of the printing and typesetting industry. Lorem Ipsum has been the ';

    async createNewFreeChannel(page: Page, kind: 'public' | 'private') {
        const sideMenu = new SideMenu(page);
        const newChannelModal = new NewChannelModal(page);
        const createChannelPage = new CreateChannelPage(page);

        await expect(sideMenu.createButton).toBeVisible({ timeout: 15_000 });
        await sideMenu.openCreateNew('New channel');

        // Sometimes create-menu click fails to open the modal; retry 3 times.
        for (let attempt = 1; attempt <= 3; attempt++) {
            await expect(newChannelModal.root).toBeVisible({ timeout: 15_000 }).catch(async () => {
                if (attempt === 3) throw new Error('NewChannelModal did not appear');
                await page.keyboard.press('Escape').catch(() => {});
                await page.waitForTimeout(500);
                await sideMenu.openCreateNew('New channel');
            });
            if (await newChannelModal.root.isVisible().catch(() => false)) break;
        }

        await newChannelModal.chooseFree(kind);
        await newChannelModal.setDontShowAgain(false);
        await newChannelModal.submitCreate();

        await createChannelPage.expectOpened(10_000);
        await createChannelPage.fillChannelName(`Free. ${kind}. Testing out a great channel name 😊🔥❤️ №${randomInt(1, 1000)}`);
        await createChannelPage.fillDescription("Testing out a great description of the channel 😊🔥❤️. " + this.testTextLorem);
        await createChannelPage.fillNickname("Test.Nick.name" + randomInt(1, 100000));

        // Keep category interaction resilient: one stable category is enough for this flow.
        await createChannelPage.addCategories('Business', 'Beauty', 'Travel');
        await createChannelPage.submit();
    }

    async createNewPaidChannel(page: Page, kind: 'One-time payment' | 'Subscription') {

        const sideMenu = new SideMenu(page);
        const newChannelModal = new NewChannelModal(page);
        const createChannelPage = new CreateChannelPage(page);

        await sideMenu.openCreateNew('New channel');

        await newChannelModal.choosePaid(kind);
        await newChannelModal.setDontShowAgain(false);

        await newChannelModal.submitCreate();

        if (kind === 'One-time payment') {
            await createChannelPage.setOneTimePlan(0, { period: '4 months', price: 12.34 });
        }

        await createChannelPage.fillChannelName(`Paid. ${kind}. Testing out a great channel name 😊🔥❤️ №${randomInt(1, 1000)}`);
        await createChannelPage.fillDescription("Testing out a great description of the channel 😊🔥❤️. " + this.testTextLorem);
        await createChannelPage.fillNickname("Test.Nick.name" + randomInt(1, 100000));
        await createChannelPage.addCategories('Business', 'Coaching', 'AI & Machine Learning');
        await createChannelPage.submit();
    }

    async createNewFreePost(page: Page, postName: string = `Free post №${randomInt(1, 100000)}`) {
        const createPostPage = new CreatePostPage(page);

        await expect.soft(createPostPage.postTitleTextarea).toBeVisible({ timeout: 10_000 });
        await createPostPage.postTitleTextarea.fill(postName);
        await createPostPage.fillLastTextBlock(this.testTextLorem);

        await createPostPage.clickNext();
        await expect.soft(createPostPage.stepSettings).toBeVisible({ timeout: 10_000 });
        await page.waitForTimeout(500);


async createNewFreePostInProfile(page: Page): Promise<CreatedPost> {
const createPostPage = new CreatePostPage(page);
const sideMenu = new SideMenu(page);
const newPaidPostOriginsPage = new NewPaidPostOriginsPage(page);

const title = `Test free post #${randomInt(1, 100000)}`;
const description = `Autotest description #${randomInt(1, 100000)}`;
const hashtags = [`#auto${randomInt(1, 9999)}`, `#freepost${randomInt(1, 9999)}`];
const body = `Autotest body ${randomInt(1, 100000)}`;

await sideMenu.openCreateNew("Free post");
await page.waitForTimeout(1000);

if (page.url().includes("isSelect")) {
await newPaidPostOriginsPage.chooseMyProfile();
}

await createPostPage.postTitleTextarea.waitFor({ state: "visible", timeout: 5000 });
await createPostPage.postTitleTextarea.fill(title);

// Body
await createPostPage.fillLastTextBlock(body);

await createPostPage.nextButton.click();
await page.waitForLoadState("networkidle");

await createPostPage.nextButton.click();
await page.waitForLoadState("networkidle");

await createPostPage.confirmCheckbox.check({ timeout: 2000 });
await createPostPage.saveButton.click();
await page.waitForLoadState("networkidle");

await createPostPage.stepPublish.click();
await page.waitForLoadState("networkidle");

return {
title,
body
};
}

private postCards(page: Page): Locator {
return page.locator("article[data-post-id]");
}
async findPost(page: Page, createdPost: CreatedPost): Promise<Locator> {
const { title, body } = createdPost;

const cardsByTitle = this.postCards(page).filter({
has: page.locator("h2", { hasText: title }),
});

const count = await cardsByTitle.count();

for (let i = 0; i < count; i++) {
const card = cardsByTitle.nth(i);

// body может быть с переносами/форматированием, поэтому exact:false
const bodyMatchCount = await card.getByText(body, { exact: false }).count();
if (bodyMatchCount > 0) {
await expect(card).toBeVisible({ timeout: 10_000 });
return card;
}
}

throw new Error(
`Post not found by CreatedPost model.\n` +
`title="${title}"\n` +
`body="${body}"`
);
}

/**
* Удобный assert-метод
*/
async expectPostExists(page: Page, createdPost: CreatedPost): Promise<any> {
await expect
.poll(
async () => {
try {
await this.findPost(page, createdPost);
return true;
} catch {
return false;
}
},
{
timeout: 15_000,
intervals: [500, 1000, 1500],
message: `Post "${createdPost.title}" with expected body was not found`,
}
)
.toBeTruthy();
}


    

        await createPostPage.clickNext();
        await expect.soft(createPostPage.stepSettings).toBeVisible({ timeout: 10_000 });

        await page.waitForTimeout(4000);

        await createPostPage.checkConfirmIfPresent();
        await page.waitForTimeout(500);
        await createPostPage.clickSave();

        await expect.soft(createPostPage.stepPublish).toBeVisible({ timeout: 10_000 });
        await createPostPage.stepPublish.click({ timeout: 10_000, force: true });
        await page.waitForLoadState('domcontentloaded');
    }




async createNewFreePostInProfile(page: Page): Promise<CreatedPost> {
const createPostPage = new CreatePostPage(page);
const sideMenu = new SideMenu(page);
const newPaidPostOriginsPage = new NewPaidPostOriginsPage(page);

const title = `Test free post #${randomInt(1, 100000)}`;
const description = `Autotest description #${randomInt(1, 100000)}`;
const hashtags = [`#auto${randomInt(1, 9999)}`, `#freepost${randomInt(1, 9999)}`];
const body = `Autotest body ${randomInt(1, 100000)}`;

await sideMenu.openCreateNew("Free post");
await page.waitForTimeout(1000);

if (page.url().includes("isSelect")) {
await newPaidPostOriginsPage.chooseMyProfile();
}

await createPostPage.postTitleTextarea.waitFor({ state: "visible", timeout: 5000 });
await createPostPage.postTitleTextarea.fill(title);

// Body
await createPostPage.fillLastTextBlock(body);

await createPostPage.nextButton.click();
await page.waitForLoadState("networkidle");

await createPostPage.nextButton.click();
await page.waitForLoadState("networkidle");

await createPostPage.confirmCheckbox.check({ timeout: 2000 });
await createPostPage.saveButton.click();
await page.waitForLoadState("networkidle");

await createPostPage.stepPublish.click();
await page.waitForLoadState("networkidle");

return {
title,
body
};
}

private postCards(page: Page): Locator {
return page.locator("article[data-post-id]");
}
async findPost(page: Page, createdPost: CreatedPost): Promise<Locator> {
const { title, body } = createdPost;

const cardsByTitle = this.postCards(page).filter({
has: page.locator("h2", { hasText: title }),
});

const count = await cardsByTitle.count();

for (let i = 0; i < count; i++) {
const card = cardsByTitle.nth(i);

// body может быть с переносами/форматированием, поэтому exact:false
const bodyMatchCount = await card.getByText(body, { exact: false }).count();
if (bodyMatchCount > 0) {
await expect(card).toBeVisible({ timeout: 10_000 });
return card;
}
}

throw new Error(
`Post not found by CreatedPost model.\n` +
`title="${title}"\n` +
`body="${body}"`
);
}

/**
* Удобный assert-метод
*/
async expectPostExists(page: Page, createdPost: CreatedPost): Promise<any> {
await expect
.poll(
async () => {
try {
await this.findPost(page, createdPost);
return true;
} catch {
return false;
}
},
{
timeout: 15_000,
intervals: [500, 1000, 1500],
message: `Post "${createdPost.title}" with expected body was not found`,
}
)
.toBeTruthy();
}


    

    async createIntroPost(page: Page) {
        const createPostPage = new CreatePostPage(page);

        await expect.soft(createPostPage.postTitleTextarea).toBeVisible({ timeout: 10_000 });
        await createPostPage.postTitleTextarea.fill("Test free intro post #" + randomInt(1, 100000));
        await createPostPage.fillLastTextBlock(this.testTextLorem);

        await createPostPage.clickNext();
        await expect.soft(createPostPage.stepSettings).toBeVisible({ timeout: 10_000 });

        await page.waitForTimeout(4000);

        await createPostPage.checkConfirmIfPresent();
        await page.waitForTimeout(500);
        await createPostPage.clickSave();

        await expect.soft(createPostPage.stepPublish).toBeVisible({ timeout: 10_000 });
        await createPostPage.stepPublish.click({ timeout: 10_000, force: true });
        await page.waitForLoadState('domcontentloaded');
    }




async createNewFreePostInProfile(page: Page): Promise<CreatedPost> {
const createPostPage = new CreatePostPage(page);
const sideMenu = new SideMenu(page);
const newPaidPostOriginsPage = new NewPaidPostOriginsPage(page);

const title = `Test free post #${randomInt(1, 100000)}`;
const description = `Autotest description #${randomInt(1, 100000)}`;
const hashtags = [`#auto${randomInt(1, 9999)}`, `#freepost${randomInt(1, 9999)}`];
const body = `Autotest body ${randomInt(1, 100000)}`;

await sideMenu.openCreateNew("Free post");
await page.waitForTimeout(1000);

if (page.url().includes("isSelect")) {
await newPaidPostOriginsPage.chooseMyProfile();
}

await createPostPage.postTitleTextarea.waitFor({ state: "visible", timeout: 5000 });
await createPostPage.postTitleTextarea.fill(title);

// Body
await createPostPage.fillLastTextBlock(body);

await createPostPage.nextButton.click();
await page.waitForLoadState("networkidle");

await createPostPage.nextButton.click();
await page.waitForLoadState("networkidle");

await createPostPage.confirmCheckbox.check({ timeout: 2000 });
await createPostPage.saveButton.click();
await page.waitForLoadState("networkidle");

await createPostPage.stepPublish.click();
await page.waitForLoadState("networkidle");

return {
title,
body
};
}

private postCards(page: Page): Locator {
return page.locator("article[data-post-id]");
}
async findPost(page: Page, createdPost: CreatedPost): Promise<Locator> {
const { title, body } = createdPost;

const cardsByTitle = this.postCards(page).filter({
has: page.locator("h2", { hasText: title }),
});

const count = await cardsByTitle.count();

for (let i = 0; i < count; i++) {
const card = cardsByTitle.nth(i);

// body может быть с переносами/форматированием, поэтому exact:false
const bodyMatchCount = await card.getByText(body, { exact: false }).count();
if (bodyMatchCount > 0) {
await expect(card).toBeVisible({ timeout: 10_000 });
return card;
}
}

throw new Error(
`Post not found by CreatedPost model.\n` +
`title="${title}"\n` +
`body="${body}"`
);
}

/**
* Удобный assert-метод
*/
async expectPostExists(page: Page, createdPost: CreatedPost): Promise<any> {
await expect
.poll(
async () => {
try {
await this.findPost(page, createdPost);
return true;
} catch {
return false;
}
},
{
timeout: 15_000,
intervals: [500, 1000, 1500],
message: `Post "${createdPost.title}" with expected body was not found`,
}
)
.toBeTruthy();
}


    

    async createIntroPost(page: Page) {
        await this.createNewFreePost(page, "Intro post. " + `Test №${randomInt(1, 100000)}`);
    }

    async createNewPaidPost(page: Page, postTitle: string = "Test paid post #" + randomInt(1, 100000)) {
        const createPostPage = new CreatePostPage(page);

        await page.waitForLoadState('networkidle');
        await createPostPage.fillLastTextBlock("Free part: " + this.testTextLorem);
        await createPostPage.postTitleTextarea.fill(postTitle);

        await createPostPage.clickNext();
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(700);

        await createPostPage.fillLastTextBlock("Paid part: " + this.testTextLorem);
        await page.waitForLoadState('networkidle');

        await createPostPage.clickNext();
        await page.waitForTimeout(700);

        await createPostPage.clickNext();
        await page.waitForTimeout(700);

        await createPostPage.postPrice.fill('3.45');

        await createPostPage.description.click({ trial: false });
        await createPostPage.description.fill(("Paid description: " + this.testTextLorem100));

        // There are 3 checkboxes on this step:
        // 1) AI-generated content flag
        // 2) Agreement
        // 3) Agreement
        // We must check 2+3 (or all when UI varies).
        const visibleCheckboxes = page.locator('input[type="checkbox"]:visible:not([disabled])');
        const cbCount = await visibleCheckboxes.count();
        if (cbCount >= 3) {
            await visibleCheckboxes.nth(1).check({ force: true });
            await visibleCheckboxes.nth(2).check({ force: true });
        } else {
            for (let i = 0; i < cbCount; i++) {
                await visibleCheckboxes.nth(i).check({ force: true });
            }
        }

        await page.waitForTimeout(700);
        await createPostPage.clickSave();
        // await createPostPage.saveButton.scrollIntoViewIfNeeded({ timeout: 5000, });
        // await createPostPage.saveButton.click({ trial: false, timeout: 5000, force: true });
        await page.waitForTimeout(2000);

        await createPostPage.stepPublish.click({ timeout: 5000, force: true });
        await page.waitForTimeout(2000);
    }

    async deposit(page: Page, amount: number) {
        const sideMenu = new SideMenu(page);
        const wallet = new WalletPage(page);

        const debugDir = 'openclaw-test-runs';
        fs.mkdirSync(debugDir, { recursive: true });
        const ts = Date.now();

        // eslint-disable-next-line no-console
        console.log(`[deposit] start url=${page.url()}`);
        await page.screenshot({ path: `${debugDir}/deposit-${ts}-01-start.png`, fullPage: true }).catch(() => { });

        await page.waitForLoadState('domcontentloaded');

        const walletLinkVisible = await sideMenu.walletLink.isVisible({ timeout: 2000 }).catch(() => false);
        // eslint-disable-next-line no-console
        console.log(`[deposit] walletLinkVisible=${walletLinkVisible}`);

        if (!walletLinkVisible) {
            throw new Error('[deposit] wallet link is not visible in side menu');
        }

        // eslint-disable-next-line no-console
        console.log('[deposit] navigation via side menu wallet link (overlay workaround = reload + retry in SideMenu.goToWallet)');
        await sideMenu.goToWallet();

        // eslint-disable-next-line no-console
        console.log(`[deposit] after wallet navigation url=${page.url()}`);
        await page.screenshot({ path: `${debugDir}/deposit-${ts}-02-after-wallet-nav.png`, fullPage: true }).catch(() => { });

        await page.waitForLoadState('domcontentloaded');
        await wallet.openDepositModal();
        // eslint-disable-next-line no-console
        console.log('[deposit] deposit modal opened');

        await wallet.depositModal.fillAmount(amount);
        await wallet.depositModal.submit();
        // eslint-disable-next-line no-console
        console.log('[deposit] deposit submit clicked, entering stripe');

        await this.fillStripe(page);
        // eslint-disable-next-line no-console
        console.log('[deposit] stripe flow completed');
    }

    async fillStripe(page: Page) {
        const stripeEmbeddedCheckout = new StripeEmbeddedCheckout(page);

        await stripeEmbeddedCheckout.fillShippingAddress();
        await stripeEmbeddedCheckout.fillCard(StripeEmbeddedCheckout.testCards.success);
        await stripeEmbeddedCheckout.payAndWaitForTopLevelRedirect();
    }

    async fillPreFilledStripe(page: Page) {
        const stripeEmbeddedCheckout = new StripeEmbeddedCheckout(page);
        const depositSuccessModal = new DepositSuccessModal(page);

        await stripeEmbeddedCheckout.fillPreFilledShippingAddress();
        await stripeEmbeddedCheckout.fillCard(StripeEmbeddedCheckout.testCards.success);
        await stripeEmbeddedCheckout.payAndWaitForTopLevelRedirect();
        await depositSuccessModal.okButton.click({ timeout: 150000 });
    }

    async Donate(page: Page, amount: number) {
        const donationModal = new DonationModal(page);
        const donationSuccessModal = new DonationSuccessModal(page);

        await donationModal.waitForOpen();

        await donationModal.selectCadence("one-time");
        await donationModal.choosePresetAmount(amount);

        await expect.soft(donationModal.getAmount()).resolves.toBe(amount);

        await donationModal.fillMessage("Thanks for your work!");
        await donationModal.expectDonateButtonContains('Donate');
        await donationModal.expectDonateButtonContains('$');
        await donationModal.expectDonateButtonContains(amount.toString());

        await donationModal.submit();

        await donationSuccessModal.waitForOpen();
        await donationSuccessModal.expectTexts();
        await donationSuccessModal.confirm();
    }

    async ResetPostWaves(page: Page) {
        const sideMenu = new SideMenu(page);
        const postsFeed = new PostsFeed(page);

        await sideMenu.open();
        await sideMenu.goToNewsfeed();
        await postsFeed.lastCard().openCommentEditor();
        await postsFeed.lastCard().getTextArea.fill(`Wow! I really liked the post! Something new on the platform. I've been looking for this for ${randomInt(2, 10000)} days. Thanks ${randomInt(2, 10000)} million times!`);
        await postsFeed.lastCard().sendComment();
    }

    async RegisterReferralUserFromLink(
        browser: Browser,
        referralLink: string,
        email: string,
        log: (step: string) => void,
    ): Promise<ReferralActor> {
        log('Signup: creating anon context');
        const context = await browser.newContext(); // start as anonymous (no storageState)
        const page = await context.newPage();

        const mailpit = new MailpitService();
        const loginPage = new LoginPage(page);
        const url = new URL(referralLink);
        const registerUrl = `${url.origin}/auth/register${url.search}`;

        log(`Signup: goto register ${registerUrl}`);
        await page.goto(registerUrl, { waitUntil: 'domcontentloaded' });

        let effectiveEmail = email.startsWith('test') ? email : `test${String(Math.floor(Math.random() * 10_000)).padStart(4, '0')}@${email.split('@')[1] ?? 'gmail.com'}`;
        const makeRetryEmail = (baseEmail: string): string => {
            const [, domain] = baseEmail.split('@');
            const digits = String(Math.floor(Math.random() * 10_000)).padStart(4, '0');
            return `test${digits}@${domain ?? 'gmail.com'}`;
        };

        const invalidEmailError = page.getByText(/invalid\s*email/i).first();

        for (let attempt = 1; attempt <= 10; attempt++) {
            log(`Signup: submit email ${effectiveEmail} (attempt ${attempt}/10)`);
            await page.goto(registerUrl, { waitUntil: 'domcontentloaded' });

            await expect(loginPage.registerEmailInput).toBeVisible({ timeout: 10_000 });
            await loginPage.registerEmailInput.fill(effectiveEmail);
            await expect(loginPage.registerEmailInput).toHaveValue(effectiveEmail);
            await expect(loginPage.acceptTermsCheckbox).toBeVisible({ timeout: 10_000 });
            await loginPage.acceptTermsCheckbox.check();
            await expect(loginPage.acceptTermsCheckbox).toBeChecked();
            await loginPage.nextButton.click();

            // give UI chance to render validation/confirmation state
            await page.waitForTimeout(1000);
            const hasInvalidEmail = await invalidEmailError.isVisible();

            if (!hasInvalidEmail) {
                log('Signup: invalid email not shown, email accepted');
                await page.screenshot({
                    path: `openclaw-test-runs/signup-${Date.now()}-after-email-accepted.png`,
                    fullPage: true,
                }).catch(() => { });
                break;
            }

            log(`Signup: invalid email detected for ${effectiveEmail}`);
            if (attempt === 10) {
                throw new Error(`Signup failed: Invalid email after 10 attempts (last=${effectiveEmail})`);
            }

            effectiveEmail = makeRetryEmail(effectiveEmail);
        }

        // Step 3: fill first/last name + password twice
        const completeRegistrationPage = new CompleteRegistrationPage(page);
        await completeRegistrationPage.waitForLoaded();

        const firstName = 'Test';
        const lastName = 'Auto';
        const password = `Qwerty!23456`;

        log(`Signup: fill complete registration form (${firstName} ${lastName})`);
        await completeRegistrationPage.fillNameAndPassword({
            firstName,
            lastName,
            password,
            confirmPassword: password,
        });

        await expect(completeRegistrationPage.firstName).toHaveValue(firstName);
        await expect(completeRegistrationPage.lastName).toHaveValue(lastName);
        await expect(completeRegistrationPage.password).toHaveValue(password);
        await expect(completeRegistrationPage.confirmPassword).toHaveValue(password);

        await page.screenshot({
            path: `openclaw-test-runs/signup-${Date.now()}-form-filled.png`,
            fullPage: true,
        }).catch(() => { });

        await completeRegistrationPage.clickNext();

        // Sometimes first click does not transition; retry once more.
        await page.waitForTimeout(700);
        const stillOnCompleteRegistration = await completeRegistrationPage.form.isVisible().catch(() => false);
        if (stillOnCompleteRegistration) {
            log('Signup: Next did not transition, clicking Next second time');
            await completeRegistrationPage.nextBtn.click({ timeout: 10_000, force: true });
        }

        await page.screenshot({
            path: `openclaw-test-runs/signup-${Date.now()}-after-next.png`,
            fullPage: true,
        }).catch(() => { });

        // Step 4: verify code-wait screen is visible before Mailpit
        const codeScreenTitle = page.getByText(/we[’\']?ve sent you a code|enter verification code/i).first();
        const emailOnCodeScreen = page.getByText(new RegExp(effectiveEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')).first();

        await expect(codeScreenTitle).toBeVisible({ timeout: 10_000 });
        await expect(emailOnCodeScreen).toBeVisible({ timeout: 10_000 });

        await page.screenshot({
            path: `openclaw-test-runs/signup-${Date.now()}-code-screen.png`,
            fullPage: true,
        }).catch(() => { });

        // Step 5: fetch email code from Mailpit and enter it
        log(`Signup: waiting for mailpit message for ${effectiveEmail}`);
        const mail = await mailpit.waitForLatestMessage({
            to: effectiveEmail,
            timeoutMs: 30_000,
            pollIntervalMs: 1_000,
        });
        log(`Signup: mail captured subject="${mail.summary.Subject ?? ''}"`);

        const combined = `${mail.text}\n${mail.html}`;
        const code = mailpit.extractAuthCode6(combined);
        const authLink =
            mailpit.extractByRegex(combined, /(https?:\/\/[^\s"'<>]*\/auth[^\s"'<>]*)/, 1, 'i') ??
            mailpit.extractByRegex(combined, /(https?:\/\/[^\s"'<>]*sociala\.online[^\s"'<>]*)/, 1, 'i');

        if (code) {
            log('Signup: entering 6-digit code split across inputs 0..5: ' + code);

            const splitInputs = await page.locator('input.verification-code-input');

            for (let i = 0; i < 6; i++) {
                await splitInputs.nth(i).fill(code[i]);
                await page.waitForTimeout(300);
            }

            const verifyButton = page.getByRole('button', { name: /verify|continue|next|confirm/i }).first();
            if (await verifyButton.isVisible().catch(() => false)) await verifyButton.click();
        } else if (authLink) {
            log('Signup: code not found, opening auth link from email');
            await page.goto(authLink, { waitUntil: 'domcontentloaded' });

            const continueButton = page.getByRole('button', { name: /continue|next|verify|confirm|log in|zaloguj/i }).first();
            if (await continueButton.isVisible().catch(() => false)) {
                log('Signup: clicking continue/verify after auth link');
                await continueButton.click().catch(() => { });
            }
        } else {
            throw new Error(`Signup email for ${effectiveEmail} does not contain auth link or 6-digit code`);
        }

        // In some runs app asks to authenticate again after code verification.
        const loginEmailInput = page.locator('#login_email, input[name="email"]').first();
        if (await loginEmailInput.isVisible({ timeout: 2000 }).catch(() => false)) {
            const loginPage = new LoginPage(page);
            log('Signup: login form appeared after code, filling credentials');
            await loginPage.login(effectiveEmail, password);
        }

        await loginEmailInput.isVisible()

        const signupSuccessContinue = page.locator('a.auth-form__submit-btn');
        await signupSuccessContinue.isVisible({ timeout: 5_000 })
        log('Signup: signup success modal visible, clicking Continue');
        await signupSuccessContinue.click();

        const feedCustomizeModal = new FeedCustomizeModal(page);
        await feedCustomizeModal.isVisible(3_000);
        log('Signup: FeedCustomizeModal visible, choosing interests');
        await feedCustomizeModal.chooseThreeAndSave(['Literature', 'Technology & Science', 'Music']);

        await page.waitForTimeout(500);
        await page.reload({ waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(500);

        var sideMenu = new SideMenu(page);
        await sideMenu.closeSidebar();

        await page.screenshot({
            path: `openclaw-test-runs/signup-${Date.now()}-after-code-submit.png`,
            fullPage: true,
        }).catch(() => { });

        // hard auth check: wallet page must be accessible; if redirected to auth, login again.
        const walletUrl = `${url.origin}/wallet`;
        let authenticated = false;

        for (let attempt = 1; attempt <= 3 && !authenticated; attempt++) {
            log(`Signup: auth check via wallet ${walletUrl} (attempt ${attempt})`);
            await page.goto(walletUrl, { waitUntil: 'domcontentloaded' });

            const onAuth = /\/auth(\/|$)/i.test(page.url());
            if (!onAuth) {
                authenticated = true;
                break;
            }

            log('Signup: redirected to auth, performing login with registered credentials');
            const emailInput = page.locator('#login_email, input[name="email"]').first();
            const passwordInput = page.locator('#login_password, input[name="password"], input[type="password"]').first();

            if (await emailInput.isVisible().catch(() => false)) {
                await emailInput.fill(effectiveEmail);
                await passwordInput.fill(password);
                await page.getByRole('button', { name: /log in|sign in|next|continue/i }).first().click();
            } else if (authLink) {
                await page.goto(authLink, { waitUntil: 'domcontentloaded' });
                const continueButton = page.getByRole('button', { name: /continue|next|verify|confirm|log in|zaloguj/i }).first();
                if (await continueButton.isVisible().catch(() => false)) {
                    await continueButton.click();
                }
            }

            await page.waitForTimeout(1200);

            const successContinue = page.getByTestId('signup-success-continue-button').first();
            if (await successContinue.isVisible().catch(() => false)) {
                await successContinue.click();
            }

            const feedModal = new FeedCustomizeModal(page);
            if (await feedModal.isVisible(3000)) {
                await feedModal.chooseThreeAndSave(['Literature', 'Technology & Science', 'Music']);
            }
        }

        expect(authenticated).toBeTruthy();
        log('Signup: completed successfully');
        return { email: effectiveEmail, context, page };
    }

    async OpenAndDonateOnProfile(page: Page, profileUrl: string, amount: number): Promise<void> {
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

        await this.fillStripe(page);

        await donationSuccessModal.waitForOpen();
        await donationSuccessModal.confirm();
    }

    async PurchasePaidPost(page: Page): Promise<void> {
        const channelPage = new ChannelPage(page);
        const WAIT_MS = 1000;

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
}