import { SideMenu } from "../pages/components/SideMenu";
import { expect, type Page } from "@playwright/test";
import { NewChannelModal } from "../pages/components/modals/NewChannelModal";
import { CreateChannelPage } from "../pages/CreateChannelPage";
import { IntroPostPage as CreatePostPage } from "../pages/CreatePostPage";
import { randomInt } from 'node:crypto';
import { WalletPage } from "../pages/WalletPage";
import { StripeEmbeddedCheckout } from "../pages/components/StripeEmbeddedCheckout";
import { DepositSuccessModal } from "../pages/components/modals/DepositSuccessModal";
import { DonationModal } from "../pages/components/modals/DonationModal";
import { DonationSuccessModal } from "../pages/components/modals/DonationSuccessModal";

export class SharedSteps {

    private readonly testTextLorem: string = 'Lorem Ipsum is simply dummy text of the printing and typesetting industry. Lorem Ipsum has been the industrys standard dummy text ever since the 1500s, when an unknown printer took a galley of type and scrambled it to make a type specimen book. It has survived not only five centuries, but also the leap into electronic typesetting, remaining essentially unchanged. It was popularised in the 1960s with the release of Letraset sheets containing Lorem Ipsum passages, and more recently with desktop publishing software like Aldus PageMaker including versions of Lorem Ipsum.';

    async createNewFreeChannel(page: Page, kind: 'public' | 'private') {

        const sideMenu = new SideMenu(page);
        const newChannelModal = new NewChannelModal(page);
        const createChannelPage = new CreateChannelPage(page);

        await sideMenu.openCreateNew('New channel');

        await newChannelModal.chooseFree(kind);
        await newChannelModal.setDontShowAgain(false);

        await newChannelModal.submitCreate();

        await createChannelPage.fillChannelName("Testing out a great channel name 😊🔥❤️ №" + randomInt(1, 1000));
        await createChannelPage.fillDescription("Testing out a great description of the channel 😊🔥❤️. " + this.testTextLorem);
        await createChannelPage.fillNickname("Test.Nick.name" + randomInt(1, 100000));
        await createChannelPage.addCategories('Business', 'Coaching', 'AI & Machine Learning');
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

        await createChannelPage.fillChannelName("Testing out a great channel name 😊🔥❤️ №" + randomInt(1, 1000));
        await createChannelPage.fillDescription("Testing out a great description of the channel 😊🔥❤️. " + this.testTextLorem);
        await createChannelPage.fillNickname("Test.Nick.name" + randomInt(1, 100000));
        await createChannelPage.addCategories('Business', 'Coaching', 'AI & Machine Learning');
        await createChannelPage.submit();
    }

    async createNewPost(page: Page) {
        const createPostPage = new CreatePostPage(page);

        await createPostPage.postTitleTextarea.fill("Test free intro post #" + + randomInt(1, 100000));
        await createPostPage.fillLastTextBlock(this.testTextLorem);
        await createPostPage.next();
        await createPostPage.next();
        await createPostPage.confirmCheckbox.check();
        await createPostPage.saveButton.click();
        await page.waitForTimeout(1000);
        await createPostPage.stepPublish.click();
        await page.waitForTimeout(500);
    }

    async deposit(page: Page, amount: number) {
        const wallet = new WalletPage(page);
        const stripeEmbeddedCheckout = new StripeEmbeddedCheckout(page);
        const depositSuccessModal = new DepositSuccessModal(page);

        await wallet.openDepositModal();
        await wallet.depositModal.fillAmount(amount);
        await wallet.depositModal.submit();

        await stripeEmbeddedCheckout.fillShippingAddress();
        await stripeEmbeddedCheckout.fillCard(StripeEmbeddedCheckout.testCards.success);
        await stripeEmbeddedCheckout.payAndWaitForTopLevelRedirect();
        await depositSuccessModal.okButton.click();
    }

    async Donate(page: Page, amount: number) {
        const donationModal = new DonationModal(page);
        const donationSuccessModal = new DonationSuccessModal(page);

        await donationModal.waitForOpen();

        await donationModal.selectCadence("one-time");
        await donationModal.choosePresetAmount(amount);

        await expect(donationModal.getAmount()).resolves.toBe(amount);

        await donationModal.fillMessage("Thanks for your work!");
        await donationModal.expectDonateButtonContains(/Donate\s*\$?\d+\/month/i);

        await donationModal.submit();

        await donationSuccessModal.waitForOpen();
        await donationSuccessModal.expectTexts();
        await donationSuccessModal.confirm();
    }
}