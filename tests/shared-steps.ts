import { SideMenu } from "../pages/components/SideMenu";
import { expect, Locator, type Page } from "@playwright/test";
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

export class SharedSteps {

    private readonly testTextLorem: string = 'Lorem Ipsum is simply dummy text of the printing and typesetting industry. Lorem Ipsum has been the industrys standard dummy text ever since the 1500s, when an unknown printer took a galley of type and scrambled it to make a type specimen book. It has survived not only five centuries, but also the leap into electronic typesetting, remaining essentially unchanged. It was popularised in the 1960s with the release of Letraset sheets containing Lorem Ipsum passages, and more recently with desktop publishing software like Aldus PageMaker including versions of Lorem Ipsum.';
    private readonly testTextLorem100: string = 'Lorem Ipsum is simply dummy text of the printing and typesetting industry. Lorem Ipsum has been the ';

    async createNewFreeChannel(page: Page, kind: 'public' | 'private') {
        const sideMenu = new SideMenu(page);
        const newChannelModal = new NewChannelModal(page);
        const createChannelPage = new CreateChannelPage(page);

        await expect.soft(sideMenu.createButton).toBeVisible({ timeout: 10_000 });
        await sideMenu.openCreateNew('New channel');

        await expect.soft(newChannelModal.root).toBeVisible({ timeout: 10_000 });
        await newChannelModal.chooseFree(kind);
        await newChannelModal.setDontShowAgain(false);
        await newChannelModal.submitCreate();

        await createChannelPage.expectOpened(10_000);
        await createChannelPage.fillChannelName(`Free. ${kind}. Testing out a great channel name 😊🔥❤️ №${randomInt(1, 1000)}`);
        await createChannelPage.fillDescription("Testing out a great description of the channel 😊🔥❤️. " + this.testTextLorem);
        await createChannelPage.fillNickname("Test.Nick.name" + randomInt(1, 100000));

        // Keep category interaction resilient: one stable category is enough for this flow.
        await createChannelPage.addCategories('Business');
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

    async createNewFreePost(page: Page) {
        const createPostPage = new CreatePostPage(page);

        await expect.soft(createPostPage.postTitleTextarea).toBeVisible({ timeout: 10_000 });
        await createPostPage.postTitleTextarea.fill("Test free post #" + randomInt(1, 100000));
        await createPostPage.fillLastTextBlock(this.testTextLorem);

        await createPostPage.clickNext();
        await expect.soft(createPostPage.stepSettings).toBeVisible({ timeout: 10_000 });

        await createPostPage.checkConfirmIfPresent();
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
        await page.waitForTimeout(1000);
        await createPostPage.clickNext();

        await page.waitForTimeout(2000);

        await createPostPage.checkConfirmIfPresent();
        await page.waitForTimeout(1000);
        await createPostPage.clickSave();

        await expect.soft(createPostPage.stepPublish).toBeVisible({ timeout: 10_000 });
        await createPostPage.stepPublish.click({ timeout: 10_000, force: true });
        await page.waitForLoadState('domcontentloaded');
    }

    async createNewPaidPost(page: Page) {
        const createPostPage = new CreatePostPage(page);

        await page.waitForLoadState('networkidle');
        await createPostPage.fillLastTextBlock("Free part: " + this.testTextLorem);
        await createPostPage.postTitleTextarea.fill("Test paid post #" + randomInt(1, 100000));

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
        await page.screenshot({ path: `${debugDir}/deposit-${ts}-01-start.png`, fullPage: true }).catch(() => {});

        await page.waitForLoadState('domcontentloaded');

        const walletLinkVisible = await sideMenu.walletLink.isVisible({ timeout: 2000 }).catch(() => false);
        // eslint-disable-next-line no-console
        console.log(`[deposit] walletLinkVisible=${walletLinkVisible}`);

        if (walletLinkVisible) {
            // eslint-disable-next-line no-console
            console.log('[deposit] navigation via side menu wallet link');
            await sideMenu.goToWallet();
        } else {
            const walletUrl = `https://${process.env.ENVIRONMENT}.sociala.online/wallet`;
            // eslint-disable-next-line no-console
            console.log(`[deposit] fallback direct goto wallet: ${walletUrl}`);
            await page.goto(walletUrl, { waitUntil: 'domcontentloaded' });
        }

        // eslint-disable-next-line no-console
        console.log(`[deposit] after wallet navigation url=${page.url()}`);
        await page.screenshot({ path: `${debugDir}/deposit-${ts}-02-after-wallet-nav.png`, fullPage: true }).catch(() => {});

        await page.waitForLoadState('domcontentloaded');
        try {
            await wallet.openDepositModal();
            // eslint-disable-next-line no-console
            console.log('[deposit] deposit modal opened');
        } catch (error) {
            await page.screenshot({ path: `${debugDir}/deposit-${ts}-03-open-modal-failed.png`, fullPage: true }).catch(() => {});
            // eslint-disable-next-line no-console
            console.log(`[deposit] openDepositModal failed: ${String(error)}`);
            throw error;
        }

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
}