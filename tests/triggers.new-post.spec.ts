import { test, expect } from "@playwright/test";
import { randomInt } from "crypto";
import { SideMenu } from "../pages/components/SideMenu";
import { ChannelAfterCreationPage } from "../pages/ChannelAfterCreationPage";
import { MyChannelPage } from "../pages/MyChannelPage";
import { IntroPostPage as CreatePostPage } from "../pages/CreatePostPage";
import { ChannelPage } from "../pages/ChannelPage";
import { DbService } from "../utils/DbService";
import { SharedSteps } from "./shared-steps";
import { MultiUser } from "../utils/MultiUser";
import { SshConnection } from "../utils/SshMysqlDb";

test("Trigger/New Post: draft is not sent", async ({ browser }) => {
    const mu = new MultiUser(browser);
    let url = '';

    const dbService = new DbService();
    let lastTriggerId = await dbService.getIdOfLastTrigger();

    await mu.add("Creator", { storageState: "storage/Creator.json" });
    await mu.add("Viewer", { storageState: "storage/Viewer.json" });
    const viewerId = mu.userId("Viewer");
    await dbService.updateTriggerEventStates(viewerId, 'new_post'); 

    await mu.as("Creator", "Open feed and create post", async (page) => {
        const sideMenu = new SideMenu(page);
        const channelAfterCreationPage = new ChannelAfterCreationPage(page);
        const myChannelPage = new MyChannelPage(page);
        const sharedSteps = new SharedSteps();

        await sideMenu.open();
        await page.waitForLoadState();

        await sharedSteps.createNewFreeChannel(page, 'public');
        await channelAfterCreationPage.openIntroPost();
        await sharedSteps.createNewFreePost(page);

        await myChannelPage.copyLinkButton.first().click();
        url = await page.evaluate(() => navigator.clipboard.readText());
        console.log("url: " + url);

        for (let i = 0; i < 3; i++) {
            await myChannelPage.startNewPostLabel.click();
            await sharedSteps.createNewFreePost(page);
        }
    });

    await mu.as("Viewer", "Follow created channel", async (page) => {
        const sideMenu = new SideMenu(page);
        const channelPublicPage = new ChannelPage(page);

        await page.goto(url);
        await sideMenu.closeSidebar();
        await channelPublicPage.channelFollowButton.click();
    });

    await mu.as("Creator", "Create a new post", async (page) => {
        const myChannelPage = new MyChannelPage(page);
        await myChannelPage.startNewPostLabel.click();

        const createPostPage = new CreatePostPage(page);

        await createPostPage.postTitleTextarea.isVisible({ timeout: 5000 });
        await createPostPage.postTitleTextarea.fill("Test free intro post #" + + randomInt(1, 100000));
        await createPostPage.fillLastTextBlock('testTextLorem');
        await createPostPage.next();
        await page.waitForLoadState();
        await createPostPage.next();
        await page.waitForLoadState();
        await createPostPage.confirmCheckbox.check({ timeout: 2000 });
        await createPostPage.saveButton.click({timeout: 5000});
        await page.waitForTimeout(1000);
        let lastTrigger = await dbService.getIdOfLastTrigger();
        expect.soft(lastTriggerId == lastTrigger);
    });

    await mu.close();
});

test("Trigger/New Post: publication without title is sent", async ({ browser }) => {
    const mu = new MultiUser(browser);
    let url = '';

    const dbService = new DbService();
    let lastTriggerId = await dbService.getIdOfLastTrigger();

    await mu.add("Creator", { storageState: "storage/Creator.json" });
    await mu.add("Viewer", { storageState: "storage/Viewer.json" });

    const viewerId = mu.userId("Viewer");
    await dbService.updateTriggerEventStates(viewerId, 'new_post'); 

    await mu.as("Creator", "Open feed and create post", async (page) => {
        const sideMenu = new SideMenu(page);
        const channelAfterCreationPage = new ChannelAfterCreationPage(page);
        const myChannelPage = new MyChannelPage(page);
        const sharedSteps = new SharedSteps();

        await sideMenu.open();
        await page.waitForLoadState();

        await sharedSteps.createNewFreeChannel(page, 'public');

        await myChannelPage.copyLinkButton.first().click({timeout: 5000});
        url = await page.evaluate(() => navigator.clipboard.readText());
        console.log("url: " + url);

        for (let i = 0; i < 4; i++) {
            await myChannelPage.startNewPostLabel.click();
            await sharedSteps.createNewFreePost(page);
        }
    });

    await mu.as("Viewer", "Follow created channel", async (page) => {
        const sideMenu = new SideMenu(page);
        const channelPublicPage = new ChannelPage(page);

        await page.goto(url);
        await sideMenu.closeSidebar();
        await channelPublicPage.channelFollowButton.click();
    });

    await mu.as("Creator", "Create a new post", async (page) => {
        const myChannelPage = new MyChannelPage(page);
        await myChannelPage.startNewPostLabel.click();

        const createPostPage = new CreatePostPage(page);

        await createPostPage.postTitleTextarea.isVisible({ timeout: 5000 });
        await createPostPage.fillLastTextBlock('testTextLorem');
        await createPostPage.next();
        await page.waitForLoadState();
        await createPostPage.next();
        await page.waitForLoadState();
        await createPostPage.confirmCheckbox.check({ timeout: 2000 });
        await createPostPage.saveButton.click({timeout: 5000});
        await page.waitForTimeout(1000);
        await createPostPage.stepPublish.click({timeout: 5000});
    });
    
    await mu.as("Creator", "Create and publish post", async (page) => {
        const myChannelPage = new MyChannelPage(page);

        await myChannelPage.startNewPostLabel.click();

        const sharedSteps = new SharedSteps();
        await sharedSteps.createNewFreePost(page);
    });

    await mu.as("Viewer", "Validate trigger delivery", async (page) => {
        await page.waitForTimeout(1000);
        let trigger = (await dbService.getLastTriggerByUserAndType(viewerId, lastTriggerId, 'new_post'))[0];
        expect.soft(trigger?.triggerType).toEqual("new_post");
        expect.soft(trigger?.status).toEqual("pending");
        expect.soft(trigger?.userId).toEqual(viewerId);
        expect.soft(lastTriggerId < trigger.id);

        await dbService.updateNextWaveAtOfTrigger(trigger.id, trigger.updatedAt);
        await SshConnection.runProcessTriggerEvents();
        await page.waitForTimeout(2000);
    });

    await mu.close();
});

test("Trigger/New Post: sent for followed channels", async ({ browser }) => {
    const mu = new MultiUser(browser);
    let url = '';

    const dbService = new DbService();
    const lastTriggerId = await dbService.getIdOfLastTrigger();

    await mu.add("Creator", { storageState: "storage/Creator.json" });
    await mu.add("Viewer", { storageState: "storage/Viewer.json" });

    const viewerId = mu.userId("Viewer");
    await dbService.updateTriggerEventStates(viewerId, 'new_post'); 

    await mu.as("Creator", "Open feed and create post", async (page) => {
        const sideMenu = new SideMenu(page);
        const channelAfterCreationPage = new ChannelAfterCreationPage(page);
        const myChannelPage = new MyChannelPage(page);
        const sharedSteps = new SharedSteps();

        await sideMenu.open();
        await page.waitForLoadState();

        await sharedSteps.createNewFreeChannel(page, 'public');
        await channelAfterCreationPage.openIntroPost();
        await sharedSteps.createNewFreePost(page);

        await myChannelPage.copyLinkButton.first().click();
        url = await page.evaluate(() => navigator.clipboard.readText());
        console.log("url: " + url);

        for (let i = 0; i < 3; i++) {
            await myChannelPage.startNewPostLabel.click();
            await sharedSteps.createNewFreePost(page);
        }
    });

    await mu.as("Viewer", "Follow created channel", async (page) => {
        const sideMenu = new SideMenu(page);
        const channelPublicPage = new ChannelPage(page);

        await page.goto(url);
        await sideMenu.closeSidebar();
        await channelPublicPage.channelFollowButton.click();
    });

    await mu.as("Creator", "Create and publish post", async (page) => {
        const myChannelPage = new MyChannelPage(page);

        await myChannelPage.startNewPostLabel.click();

        const sharedSteps = new SharedSteps();
        await sharedSteps.createNewFreePost(page);
    });

    await mu.as("Viewer", "Validate trigger delivery", async (page) => {
        await page.waitForTimeout(1000);
        let trigger = (await dbService.getLastTriggerByUserAndType(viewerId, lastTriggerId, 'new_post'))[0];
        expect.soft(trigger?.triggerType).toEqual("new_post");
        expect.soft(trigger?.status).toEqual("pending");
        expect.soft(trigger?.userId).toEqual(viewerId);
        expect.soft(lastTriggerId < trigger.id);

        await dbService.updateNextWaveAtOfTrigger(trigger.id, trigger.updatedAt);
        await SshConnection.runProcessTriggerEvents();
        await page.waitForTimeout(2000);
    });

    await mu.close();
});

test("Trigger/New Post: respects 3-wave limit and resets", async ({ browser }) => {
    //Precondition: Viewer follows Creator's channel
    const mu = new MultiUser(browser);
    let url = '';

    const dbService = new DbService();
    let lastTriggerId = await dbService.getIdOfLastTrigger();

    await mu.add("Creator", { storageState: "storage/Creator.json" });
    await mu.add("Viewer", { storageState: "storage/Viewer.json" });
    const viewerId = mu.userId("Viewer");

    await dbService.updateTriggerEventStates(viewerId, 'new_post'); 

    await mu.as("Creator", "open feed and create 3 posts", async (page) => {
        const sideMenu = new SideMenu(page);
        const channelAfterCreationPage = new ChannelAfterCreationPage(page);
        const myChannelPage = new MyChannelPage(page);
        const sharedSteps = new SharedSteps();

        await sideMenu.open();
        await page.waitForLoadState();

        await sharedSteps.createNewFreeChannel(page, 'public');
        await channelAfterCreationPage.openIntroPost();
        await sharedSteps.createNewFreePost(page);

        await myChannelPage.copyLinkButton.first().click();
        url = await page.evaluate(() => navigator.clipboard.readText());
        console.log("url: " + url);

        for (let i = 0; i < 3; i++) {
            await myChannelPage.startNewPostLabel.click();
            await sharedSteps.createNewFreePost(page);
        }
    });

    await mu.as("Viewer", "Follow created channel", async (page) => {
        const sideMenu = new SideMenu(page);
        const channelPublicPage = new ChannelPage(page);

        await page.goto(url);
        await sideMenu.closeSidebar();
        await channelPublicPage.channelFollowButton.click();
    });

    await mu.as("Creator", "Create additional posts and validate waves", async (page) => {
        const myChannelPage = new MyChannelPage(page);
        for (let numberOfWave = 1; numberOfWave <= 3; numberOfWave++) {
            await myChannelPage.startNewPostLabel.click();

            const sharedSteps = new SharedSteps();
            await sharedSteps.createNewFreePost(page);

            await page.waitForTimeout(1000);
            let trigger = (await dbService.getLastTriggerByUserAndType(viewerId, lastTriggerId, 'new_post'))[0];
            expect.soft(trigger?.triggerType).toEqual("new_post");
            expect.soft(trigger?.status).toEqual("pending");
            expect.soft(trigger?.userId).toEqual(viewerId);
            expect.soft(trigger?.wave).toEqual(numberOfWave);
            expect.soft(lastTriggerId < trigger.id);
            lastTriggerId = trigger.id!;

            await dbService.updateNextWaveAtOfTrigger(trigger.id, trigger.updatedAt);
            await SshConnection.runProcessTriggerEvents();
            await page.waitForTimeout(2000);
        }
        await myChannelPage.startNewPostLabel.click();

        const sharedSteps = new SharedSteps();
        await sharedSteps.createNewFreePost(page);

        await page.waitForTimeout(1000);
        let triggerId = await dbService.getIdOfLastTrigger();
        expect.soft(triggerId).toEqual(lastTriggerId);

        url = page.url();
    });

    await mu.as("Viewer", "Reset trigger waves", async (page) => {
        const sharedSteps = new SharedSteps();
        sharedSteps.ResetPostWaves(page);
    });

    await mu.as("Creator", "Create additional posts and validate waves", async (page) => {
        const myChannelPage = new MyChannelPage(page);
        await myChannelPage.startNewPostLabel.click();

        const sharedSteps = new SharedSteps();
        await sharedSteps.createNewFreePost(page);

        await page.waitForTimeout(1000);
        let trigger = (await dbService.getLastTriggerByUserAndType(viewerId, lastTriggerId, 'new_post'))[0];
        expect.soft(trigger?.triggerType).toEqual("new_post");
        expect.soft(trigger?.status).toEqual("pending");
        expect.soft(trigger?.userId).toEqual(viewerId);
        expect.soft(trigger?.wave).toEqual(1);
        expect.soft(lastTriggerId < trigger.id);
        lastTriggerId = trigger.id!;

        await dbService.updateNextWaveAtOfTrigger(trigger.id, trigger.updatedAt);
        await SshConnection.runProcessTriggerEvents();
    });

    await mu.as("Viewer", "Reset trigger waves", async (page) => {
        const sharedSteps = new SharedSteps();
        sharedSteps.ResetPostWaves(page);
    });

    await mu.close();
});