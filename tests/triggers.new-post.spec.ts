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

test("The New posts trigger in channels that the viewer follows", async ({ browser }) => {
    const mu = new MultiUser(browser);
    let url = '';

    const dbService = new DbService();
    const lastTriggerId = await dbService.getIdOfLastTrigger();
    console.log("lastTriggerId: " + lastTriggerId);

    await mu.add("ContentMaker", { storageState: "storage/ContentMaker.json" });
    await mu.add("Viewer", { storageState: "storage/Viewer.json" });

    await mu.as("ContentMaker", "open feed and create post", async (page) => {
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

        for (let i = 0; i < 3; i++) {
            await myChannelPage.startNewPostLabel.click();
            await sharedSteps.createNewPost(page);
        }
    });

    await mu.as("Viewer", "subscriber", async (page) => {
        const sideMenu = new SideMenu(page);
        const channelPublicPage = new ChannelPage(page);

        await page.goto(url);
        await sideMenu.toggle();
        await channelPublicPage.channelFollowButton.click();
    });

    await mu.as("ContentMaker", "verify B comment is visible", async (page) => {
        const myChannelPage = new MyChannelPage(page);

        await myChannelPage.startNewPostLabel.click();

        const sharedSteps = new SharedSteps();
        await sharedSteps.createNewPost(page);
    });

    const viewerId = mu.userId("Viewer");

    await mu.as("Viewer", "open feed and comment", async (page) => {
        await page.waitForTimeout(5000); 
        let trigger = (await dbService.getLastTriggerOfUser(viewerId, lastTriggerId, 'new_post'))[0];
        expect(trigger?.triggerType).toEqual("new_post");
        expect(trigger?.status).toEqual("pending");
        expect(trigger?.userId).toEqual(viewerId);
        expect(lastTriggerId < trigger.id);

        await dbService.updateNextWaveAtOfTrigger(trigger.id, trigger.updatedAt);
        await SshConnection.runProcessTriggerEvents();
        await page.waitForTimeout(5000); 
    });

    await mu.close();
});


