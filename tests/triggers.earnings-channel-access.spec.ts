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

test("Trigger/Earnings: paid channel access purchase", async ({ browser }, testInfo) => { 
    const mu = new MultiUser(browser);
    let url = '';
    let lastTriggerId = 10000;
    const dbService = new DbService();

    await mu.add("Creator", { storageState: "storage/Creator.json" });
    await mu.add("Viewer", { storageState: "storage/Viewer.json" });
    let creatorId = mu.userId('Creator');
    let viewerId = mu.userId('Viewer');
    await dbService.updateTriggerEventStates(creatorId, 'earnings'); 

    await mu.as("Creator", "Create channel and seed posts", async (page) => {
        lastTriggerId = await dbService.getIdOfLastTrigger();

        const sideMenu = new SideMenu(page);
        const channelAfterCreationPage = new ChannelAfterCreationPage(page);
        const myChannelPage = new MyChannelPage(page);
        const sharedSteps = new SharedSteps();

        await sideMenu.open();
        await page.waitForLoadState();

        await sharedSteps.createNewPaidChannel(page, 'One-time payment');
        await channelAfterCreationPage.openIntroPost();
        await sharedSteps.createNewFreePost(page);

        
        for (let i = 0; i < 3; i++) {
            await myChannelPage.startNewPostLabel.click();
            await sharedSteps.createNewPaidPost(page);
        }   

        await myChannelPage.copyLinkButton.first().click();
        url = await page.evaluate(() => navigator.clipboard.readText());
        console.log("url: " + url);

        await sideMenu.goToWallet();
    });

    await mu.as("Viewer", "Donate from viewer account", async (page) => {
        const sideMenu = new SideMenu(page);
        const channelPublicPage = new ChannelPage(page);
        const sharedSteps = new SharedSteps();
        const amount = 20;

        await page.goto(url); 
        await sideMenu.closeSidebar();
        await channelPublicPage.acceptChannelFollowRequestButton.click({timeout: 5000});
        await channelPublicPage.donateButtonInCard.click({timeout: 5000});
        await sharedSteps.Donate(page, amount);
     
        await page.waitForTimeout(2000);
        let trigger = (await dbService.getLastTriggerByUserAndType(creatorId, lastTriggerId, 'earnings'))[0];
        expect.soft(trigger?.triggerType).toEqual("earnings");
        expect.soft(trigger?.status).toEqual("pending");
        expect.soft(trigger?.userId).toEqual(creatorId);
        expect.soft(lastTriggerId < Number(trigger.id!));

        await dbService.updateNextWaveAtOfTrigger(trigger.id, trigger.updatedAt);
        await SshConnection.runProcessTriggerEvents();
        await page.waitForTimeout(1000);

        trigger = (await dbService.getTriggerById(trigger.id))[0];
        expect.soft(trigger?.triggerType).toEqual("earnings");
        expect.soft(trigger?.status).toEqual("sent");
        expect.soft(trigger?.userId).toEqual(creatorId);
    });

    await mu.close();
});