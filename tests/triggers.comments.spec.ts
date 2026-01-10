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



test("The New comments trigger", async ({ browser }, testInfo) => {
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

        for (let i = 0; i < 2; i++) {
            await myChannelPage.startNewPostLabel.click();
            await sharedSteps.createNewPost(page);
        }

        await sideMenu.goToWallet();
    });

    await mu.as("Viewer", "First comment", async (page) => {
        viewerId = mu.userId('Viewer');
        const sideMenu = new SideMenu(page);
        const channelPublicPage = new ChannelPage(page);
        const postsFeed = new PostsFeed(page);

        await page.goto(url);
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

        let trigger = (await dbService.getLastTriggerOfUser(contentMakerId, lastTriggerId, 'comment'))[0];
        expect(trigger?.triggerType).toEqual("comment");
        expect(trigger?.status).toEqual("pending");
        expect(trigger?.userId).toEqual(contentMakerId);
        expect(lastTriggerId < trigger.id);

        await dbService.updateNextWaveAtOfTrigger(trigger.id, trigger.updatedAt);
        await SshConnection.runProcessTriggerEvents();
    });


    await mu.as("ContentMaker", "Reply", async (page) => {
        const postsFeed = new PostsFeed(page);
        const sideMenu = new SideMenu(page);
        
        await page.goto(url);
        await page.waitForTimeout(1000);
        postsFeed.lastCard().replyComment(`I am very pleased. I have read it ${randomInt(2, 10000)} times, but each time it is very enjoyable. And ${randomInt(2, 10000)} million thanks to you! With love`);
        await page.waitForTimeout(8000); // time for comment analizer
        await sideMenu.goToWallet();

        let trigger = (await dbService.getLastTriggerOfUser(viewerId, lastTriggerId, 'reply'))[0];
        expect(trigger?.triggerType).toEqual("reply");
        expect(trigger?.status).toEqual("pending");
        expect(trigger?.userId).toEqual(viewerId);
        expect(lastTriggerId < trigger.id);

        await dbService.updateNextWaveAtOfTrigger(trigger.id, trigger.updatedAt);
        await SshConnection.runProcessTriggerEvents();
    });

    await mu.as("Viewer", "open feed and comment", async (page) => {
        viewerId = mu.userId("Viewer");
        let trigger = (await dbService.getLastTriggerOfUser(viewerId, lastTriggerId, 'reply'))[0];
        expect(trigger?.triggerType).toEqual("reply");
        expect(trigger?.status).toEqual("pending");
        expect(trigger?.userId).toEqual(viewerId);
        expect(lastTriggerId < trigger.id);

        await dbService.updateNextWaveAtOfTrigger(trigger.id, trigger.updatedAt);
        await SshConnection.runProcessTriggerEvents();
    });

    await mu.close();
});





test("Earnings", async ({ browser }, testInfo) => {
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

        for (let i = 0; i < 2; i++) {
            await myChannelPage.startNewPostLabel.click();
            await sharedSteps.createNewPost(page);
        }

        await sideMenu.goToWallet();
    });

    await mu.as("Viewer", "First comment", async (page) => {
        viewerId = mu.userId('Viewer');
        const sideMenu = new SideMenu(page);
        const channelPublicPage = new ChannelPage(page);
        const postsFeed = new PostsFeed(page);

        await page.goto(url);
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

        let trigger = (await dbService.getLastTriggerOfUser(contentMakerId, lastTriggerId, 'comment'))[0];
        expect(trigger?.triggerType).toEqual("comment");
        expect(trigger?.status).toEqual("pending");
        expect(trigger?.userId).toEqual(contentMakerId);
        expect(lastTriggerId < trigger.id);

        await dbService.updateNextWaveAtOfTrigger(trigger.id, trigger.updatedAt);
        await SshConnection.runProcessTriggerEvents();
    });


    await mu.as("ContentMaker", "Reply", async (page) => {
        const postsFeed = new PostsFeed(page);
        const sideMenu = new SideMenu(page);
        
        await page.goto(url);
        await page.waitForTimeout(1000);
        postsFeed.lastCard().replyComment(`I am very pleased. I have read it ${randomInt(2, 10000)} times, but each time it is very enjoyable. And ${randomInt(2, 10000)} million thanks to you! With love`);
        await page.waitForTimeout(8000); // time for comment analizer
        await sideMenu.goToWallet();

        let trigger = (await dbService.getLastTriggerOfUser(viewerId, lastTriggerId, 'reply'))[0];
        expect(trigger?.triggerType).toEqual("reply");
        expect(trigger?.status).toEqual("pending");
        expect(trigger?.userId).toEqual(viewerId);
        expect(lastTriggerId < trigger.id);

        await dbService.updateNextWaveAtOfTrigger(trigger.id, trigger.updatedAt);
        await SshConnection.runProcessTriggerEvents();
    });

    await mu.as("Viewer", "open feed and comment", async (page) => {
        viewerId = mu.userId("Viewer");
        let trigger = (await dbService.getLastTriggerOfUser(viewerId, lastTriggerId, 'reply'))[0];
        expect(trigger?.triggerType).toEqual("reply");
        expect(trigger?.status).toEqual("pending");
        expect(trigger?.userId).toEqual(viewerId);
        expect(lastTriggerId < trigger.id);

        await dbService.updateNextWaveAtOfTrigger(trigger.id, trigger.updatedAt);
        await SshConnection.runProcessTriggerEvents();
    });

    await mu.close();
});