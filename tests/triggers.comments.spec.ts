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


test("Trigger/Comment: new comment notification is sent", async ({ browser }, testInfo) => {
    const mu = new MultiUser(browser);
    let url = '';
    let lastTriggerId = 10000;
    const dbService = new DbService();

    await mu.add("Creator", { storageState: "storage/Creator.json" });
    await mu.add("Viewer", { storageState: "storage/Viewer.json" });
    let creatorId =  mu.userId('Creator');
    let viewerId =  mu.userId('Viewer');

    await mu.as("Creator", "Create channel and seed posts", async (page) => {
        lastTriggerId = await dbService.getIdOfLastTrigger();

        const sideMenu = new SideMenu(page);
        const channelAfterCreationPage = new ChannelAfterCreationPage(page);
        const myChannelPage = new MyChannelPage(page);
        const sharedSteps = new SharedSteps();

        await sideMenu.open();

        await sharedSteps.createNewFreeChannel(page, 'public');
        await channelAfterCreationPage.openIntroPost();
        await sharedSteps.createNewFreePost(page);

        await myChannelPage.copyLinkButton.first().click();
        url = await page.evaluate(() => navigator.clipboard.readText());
        console.log("url: " + url);

        for (let i = 0; i < 2; i++) {
            await myChannelPage.startNewPostLabel.click();
            await sharedSteps.createNewFreePost(page);
        }

        await sideMenu.goToWallet();
    });

    await mu.as("Viewer", "Donate from viewer account", async (page) => {
        const sideMenu = new SideMenu(page);
        const channelPublicPage = new ChannelPage(page);
        const postsFeed = new PostsFeed(page);

        await page.goto(url);
        await sideMenu.closeSidebar();
        await channelPublicPage.channelFollowButton.click();
        await postsFeed.lastCard().openCommentEditor();
        await postsFeed.lastCard().getTextArea.fill(`Wow! I really liked the post! Something new on the platform. I've been looking for this for ${randomInt(2, 10000)} days. Thanks ${randomInt(2, 10000)} million times!`);
        await postsFeed.lastCard().sendComment();
        await sideMenu.goToWallet();
        await page.waitForTimeout(2000);
        await dbService.updateStatusOfComment(mu.userId("Viewer"));
        await page.waitForTimeout(5000); // time for comment analizer
        await dbService.updateStatusOfComment(mu.userId("Viewer"));

        let trigger = (await dbService.getLastTriggerByUserAndType(creatorId, lastTriggerId, 'comment'))[0];
        expect.soft(trigger?.triggerType).toEqual("comment");
        expect.soft(trigger?.status).toEqual("pending");
        expect.soft(trigger?.userId).toEqual(creatorId);
        expect.soft(lastTriggerId < trigger.id);

        await dbService.updateNextWaveAtOfTrigger(trigger.id, trigger.updatedAt);
        await SshConnection.runProcessTriggerEvents();
    });


    await mu.as("Creator", "Reply to viewer comment", async (page) => {
        const postsFeed = new PostsFeed(page);
        const sideMenu = new SideMenu(page);

        await page.goto(url);
        await sideMenu.closeSidebar();
        await page.waitForTimeout(1000);
        postsFeed.lastCard().replyComment(`I am very pleased. I have read it ${randomInt(2, 10000)} times, but each time it is very enjoyable. And ${randomInt(2, 10000)} million thanks to you! With love`);
        await page.waitForTimeout(8000); // time for comment analizer
        await sideMenu.goToWallet();

        await dbService.updateStatusOfComment(viewerId);
        let trigger = (await dbService.getLastTriggerByUserAndType(viewerId, lastTriggerId, 'reply'))[0];
        expect.soft(trigger?.triggerType).toEqual("reply");
        expect.soft(trigger?.status).toEqual("pending");
        expect.soft(trigger?.userId).toEqual(viewerId);
        expect.soft(lastTriggerId < trigger.id);

        await dbService.updateNextWaveAtOfTrigger(trigger.id, trigger.updatedAt);
        await SshConnection.runProcessTriggerEvents();

        trigger = (await dbService.getLastTriggerByUserAndType(viewerId, lastTriggerId, 'reply'))[0];
        expect.soft(trigger?.triggerType).toEqual("reply");
        expect.soft(trigger?.status).toEqual("sent");
        expect.soft(trigger?.userId).toEqual(viewerId);
        expect.soft(lastTriggerId < trigger.id);
    });

    await mu.close();
});





test("Trigger/Reply: reply notification is sent", async ({ browser }, testInfo) => {
    const mu = new MultiUser(browser);
    let url = '';
    let lastTriggerId = 10000;
    let creatorId = '';
    let viewerId = '';
    const dbService = new DbService();

    await mu.add("Creator", { storageState: "storage/Creator.json" });
    await mu.add("Viewer", { storageState: "storage/Viewer.json" });

    await mu.as("Creator", "Create channel and seed posts", async (page) => {
        creatorId = mu.userId('Creator');
        lastTriggerId = await dbService.getIdOfLastTrigger();

        const channelAfterCreationPage = new ChannelAfterCreationPage(page);
        const myChannelPage = new MyChannelPage(page);
        const sharedSteps = new SharedSteps();
        const sideMenu = new SideMenu(page);

        await sideMenu.open();
        await page.waitForLoadState();

        await sharedSteps.createNewFreeChannel(page, 'public');
        await channelAfterCreationPage.openIntroPost();
        await sharedSteps.createNewFreePost(page);

        await myChannelPage.copyLinkButton.first().click();
        url = await page.evaluate(() => navigator.clipboard.readText());
        console.log("url: " + url);

        for (let i = 0; i < 2; i++) {
            await myChannelPage.startNewPostLabel.click();
            await sharedSteps.createNewFreePost(page);
        }

        await sideMenu.goToWallet();
    });

    await mu.as("Viewer", "Donate from viewer account", async (page) => {
        viewerId = mu.userId('Viewer');
        const sideMenu = new SideMenu(page);
        const channelPublicPage = new ChannelPage(page);
        const postsFeed = new PostsFeed(page);

        await sideMenu.open();
        await page.goto(url);
        await sideMenu.closeSidebar();
        await page.waitForLoadState();
        await sideMenu.toggle();
        await channelPublicPage.channelFollowButton.click();
        await postsFeed.lastCard().openCommentEditor();
        await postsFeed.lastCard().getTextArea.fill(`Wow! I really liked the post! Something new on the platform. I've been looking for this for ${randomInt(2, 10000)} days. Thanks ${randomInt(2, 10000)} million times!`);
        await postsFeed.lastCard().sendComment();
        await sideMenu.goToWallet();
        await page.waitForTimeout(2000);
        await dbService.updateStatusOfComment(mu.userId("Viewer"));
        await page.waitForTimeout(8000); // time for comment analizer
        await dbService.updateStatusOfComment(mu.userId("Viewer"));

        let trigger = (await dbService.getLastTriggerByUserAndType(creatorId, lastTriggerId, 'comment'))[0];
        expect.soft(trigger?.triggerType).toEqual("comment");
        expect.soft(trigger?.status).toEqual("pending");
        expect.soft(trigger?.userId).toEqual(creatorId);
        expect.soft(lastTriggerId < trigger.id);

        await dbService.updateNextWaveAtOfTrigger(trigger.id, trigger.updatedAt);
        await SshConnection.runProcessTriggerEvents();
    });


    await mu.as("Creator", "Reply to viewer comment", async (page) => {
        const postsFeed = new PostsFeed(page);
        const sideMenu = new SideMenu(page);

        await page.goto(url);
        await sideMenu.closeSidebar();
        await page.waitForTimeout(1000);
        postsFeed.lastCard().replyComment(`I am very pleased. I have read it ${randomInt(2, 10000)} times, but each time it is very enjoyable. And ${randomInt(2, 10000)} million thanks to you! With love`);
        await page.waitForTimeout(8000); // time for comment analizer
        await sideMenu.goToWallet();

        let trigger = (await dbService.getLastTriggerByUserAndType(viewerId, lastTriggerId, 'reply'))[0];
        expect.soft(trigger?.triggerType).toEqual("reply");
        expect.soft(trigger?.status).toEqual("pending");
        expect.soft(trigger?.userId).toEqual(viewerId);
        expect.soft(lastTriggerId < trigger.id);

        await dbService.updateNextWaveAtOfTrigger(trigger.id, trigger.updatedAt);
        await SshConnection.runProcessTriggerEvents();
    });

    await mu.as("Viewer", "Validate trigger delivery", async (page) => {
        viewerId = mu.userId("Viewer");
        let trigger = (await dbService.getLastTriggerByUserAndType(viewerId, lastTriggerId, 'reply'))[0];
        expect.soft(trigger?.triggerType).toEqual("reply");
        expect.soft(trigger?.status).toEqual("pending");
        expect.soft(trigger?.userId).toEqual(viewerId);
        expect.soft(lastTriggerId < trigger.id);

        await dbService.updateNextWaveAtOfTrigger(trigger.id, trigger.updatedAt);
        await SshConnection.runProcessTriggerEvents();
    });

    await mu.close();
});