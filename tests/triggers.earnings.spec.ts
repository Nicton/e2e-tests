import { test, expect, Browser, BrowserContext, Page } from "@playwright/test";
import { randomInt } from "crypto";
import { SideMenu } from "../pages/components/SideMenu";
import { ChannelAfterCreationPage } from "../pages/ChannelAfterCreationPage";
import { MyChannelPage } from "../pages/MyChannelPage";
import { ChannelPage } from "../pages/ChannelPage";
import { DbService } from "../utils/DbService";
import { SharedSteps } from "./shared-steps";
import { PostsFeed } from "../pages/components/PostsFeed";
import { MultiUser } from "../utils/MultiUser";
import { SshConnection, SshMysqlDb } from "../utils/SshMysqlDb";
import { DonationModal } from "../pages/components/modals/DonationModal";

test("Earnings. Post", async ({ browser }, testInfo) => { });
test("Earnings. Subscription", async ({ browser }, testInfo) => { });
test("Earnings. Channel access", async ({ browser }, testInfo) => { });
test("Earnings. Referral earning", async ({ browser }, testInfo) => { });
test("Earnings. Smartlists", async ({ browser }, testInfo) => { });
test("Earnings. Reposts", async ({ browser }, testInfo) => { });

test("Earnings. Donate", async ({ browser }, testInfo) => {
    const mu = new MultiUser(browser);
    let url = '';
    let lastTriggerId = 10000;
    let contentMakerId = '';
    let viewerId = '';
    const dbService = new DbService();

    await mu.add("ContentMaker", { storageState: "storage/ContentMaker.json" });
    await mu.add("Viewer", { storageState: "storage/Viewer.json" });

    await mu.as("ContentMaker", "Create a channel and posts", async (page) => {
        contentMakerId = mu.userId('ContentMaker');
        lastTriggerId = await dbService.getIdOfLastTrigger();

        const sideMenu = new SideMenu(page);
        const channelAfterCreationPage = new ChannelAfterCreationPage(page);
        const myChannelPage = new MyChannelPage(page);
        const sharedSteps = new SharedSteps();

        await sideMenu.open();

        await sharedSteps.createNewFreeChannel(page, 'public');
        await channelAfterCreationPage.openIntroPost();
        await sharedSteps.createNewPost(page);

        await myChannelPage.copyLinkButton.first().click();
        url = await page.evaluate(() => navigator.clipboard.readText());
        console.log("url: " + url);

        await sideMenu.goToWallet();
    });

    await mu.as("Viewer", "First comment", async (page) => {
        viewerId = mu.userId('Viewer');
        const sideMenu = new SideMenu(page);
        const channelPublicPage = new ChannelPage(page);
        const sharedSteps = new SharedSteps();
        const amount = 20;

        await sharedSteps.deposit(page, amount);

        await page.goto(url);
        await sideMenu.toggle();
        await channelPublicPage.channelFollowButton.click();

        
        await sharedSteps.Donate(page, amount);

        let trigger = (await dbService.getLastTriggerOfUser(viewerId, lastTriggerId, 'new_post'))[0];
        expect(trigger?.triggerType).toEqual("earnings");
        expect(trigger?.status).toEqual("pending");
        expect(trigger?.userId).toEqual(viewerId);
        expect(lastTriggerId < trigger.id);

        await dbService.updateNextWaveAtOfTrigger(trigger.id, trigger.updatedAt);
        await SshConnection.runProcessTriggerEvents();
        await page.waitForTimeout(1000);

        trigger = (await dbService.getTriggerById(trigger.id))[0];
        expect(trigger?.triggerType).toEqual("earnings");
        expect(trigger?.status).toEqual("sent");
        expect(trigger?.userId).toEqual(viewerId);
    });


    await mu.as("ContentMaker", "Reply", async (page) => {
        // const channelPublicPage = new ChannelPublicPage(page);


        // await page.goto(url);
        // await channelPublicPage.donateButtonInCard.click();

    });

    await mu.close();
});