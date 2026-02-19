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
import { WalletPage } from "../pages/WalletPage";
import { Header } from "../pages/components/Header";


test("Trigger/Earnings: donation in profile", async ({ browser }, testInfo) => {
    const mu = new MultiUser(browser);
    let url = '';
    const dbService = new DbService();

    await mu.add("Creator", { storageState: "storage/Creator.json" });
    await mu.add("Viewer", { storageState: "storage/Viewer.json" });
    const creatorId = mu.userId("Creator");
    await dbService.updateTriggerEventStates(creatorId, 'earnings');
    var lastTriggerId = ((await dbService.getLastTrigger())[0]).id;

    await mu.as("Creator", "Create channel and seed posts", async (page) => {
        const sideMenu = new SideMenu(page);
        const header = new Header(page);

        await sideMenu.open();
        await page.waitForLoadState();
        await header.openUserMenu();
        await header.myProfileButton.click();

        url = page.url();
    });

    await mu.as("Viewer", "Donate from viewer account", async (page) => {
        const sideMenu = new SideMenu(page);
        const channelPublicPage = new ChannelPage(page);

        const sharedSteps = new SharedSteps();
        const amount = 20;
        await sideMenu.open();
        await page.waitForLoadState();
        await sharedSteps.deposit(page, amount * 5);
        for (let wave = 1; wave <= 3; wave++) {
            await page.goto(url);
            await sideMenu.closeSidebar();
            await channelPublicPage.donateButtonInCard.click({ timeout: 5000 });
            await sharedSteps.Donate(page, amount);

            await page.waitForTimeout(2000);
            let currentTrigger = (await dbService.getLastTriggerByUserAndType(creatorId, lastTriggerId, 'earnings'))[0];
            expect.soft(currentTrigger?.triggerType).toEqual("earnings");
            expect.soft(currentTrigger?.status).toEqual("pending");
            expect.soft(currentTrigger?.wave).toEqual(wave);
            expect.soft(currentTrigger?.userId).toEqual(creatorId);
            expect.soft(currentTrigger?.id > Number(lastTriggerId!));

            await dbService.updateNextWaveAtOfTrigger(currentTrigger.id, currentTrigger.updatedAt);
            await SshConnection.runProcessTriggerEvents();
            await page.waitForTimeout(1000);

            currentTrigger = (await dbService.getTriggerById(currentTrigger.id))[0];
            expect.soft(currentTrigger?.triggerType).toEqual("earnings");
            expect.soft(currentTrigger?.status).toEqual("sent");
            expect.soft(currentTrigger?.wave).toEqual(wave);
            expect.soft(currentTrigger?.userId).toEqual(creatorId);
        }

        await page.goto(url);
        await sideMenu.closeSidebar();
        await channelPublicPage.donateButtonInCard.click({ timeout: 5000 });
        await sharedSteps.Donate(page, amount);

        await page.waitForTimeout(2000);
        let currentTrigger = (await dbService.getLastTriggerByUserAndType(creatorId, lastTriggerId, 'earnings'))[0];
        expect.soft(currentTrigger?.id == Number(lastTriggerId!));
    });

    await mu.as("Creator", "Create channel and seed posts", async (page) => {
        const sideMenu = new SideMenu(page);
        const header = new Header(page);

        // await sideMenu.open(); //Кошелёк не сбрасывает волны
        // await page.waitForLoadState();
        // await sideMenu.goToWallet();
        // await page.waitForLoadState();

        await sideMenu.open();
        await header.notificationsButton.click();
        await header.seeAllNotificationsButton.click();
        await page.waitForLoadState();
    });

    await mu.as("Viewer", "Donate from viewer account", async (page) => {
        const sideMenu = new SideMenu(page);
        const channelPublicPage = new ChannelPage(page);
        const sharedSteps = new SharedSteps();
        const amount = 20;
        const wave = 1;
        await page.goto(url);
        await sideMenu.closeSidebar();
        await channelPublicPage.donateButtonInCard.click({ timeout: 5000 });
        await sharedSteps.Donate(page, amount);

        await page.waitForTimeout(2000);
        let currentTrigger = (await dbService.getLastTriggerByUserAndType(creatorId, lastTriggerId, 'earnings'))[0];
        expect.soft(currentTrigger?.triggerType).toEqual("earnings");
        expect.soft(currentTrigger?.status).toEqual("pending");
        expect.soft(currentTrigger?.wave).toEqual(wave);
        expect.soft(currentTrigger?.userId).toEqual(creatorId);
        expect.soft(currentTrigger?.id > Number(lastTriggerId!));

        await dbService.updateNextWaveAtOfTrigger(currentTrigger.id, currentTrigger.updatedAt);
        await SshConnection.runProcessTriggerEvents();
        await page.waitForTimeout(1000);

        currentTrigger = (await dbService.getTriggerById(currentTrigger.id))[0];
        expect.soft(currentTrigger?.triggerType).toEqual("earnings");
        expect.soft(currentTrigger?.status).toEqual("sent");
        expect.soft(currentTrigger?.wave).toEqual(wave);
        expect.soft(currentTrigger?.userId).toEqual(creatorId);
    });

    await mu.close();
});


test("Trigger/Earnings: paid post purchase in profile", async ({ browser }, testInfo) => {
    const mu = new MultiUser(browser);
    let url = '';
    const dbService = new DbService();

    await mu.add("Viewer", { storageState: "storage/Viewer.json" });
    await mu.add("Creator", { storageState: "storage/Creator.json" });
    const creatorId = mu.userId("Creator");
    await dbService.updateTriggerEventStates(creatorId, 'earnings');
    var lastTriggerId = ((await dbService.getLastTrigger())[0]).id;

    await mu.as("Creator", "Create paid posts in profile", async (page) => {
        const sideMenu = new SideMenu(page);
        const sharedSteps = new SharedSteps();

        await sideMenu.open();
        for (let i = 0; i < 4; i++) {
            await page.waitForLoadState();
            await sideMenu.openCreateNewPaidPostInProfile();
            await sharedSteps.createNewPaidPost(page);
        }

        url = page.url();
        console.log("url: " + url);
        url = 'https://delta.sociala.online/@creator?dk=2Sb';
        console.log("url: " + url);
    });

    await mu.as("Viewer", "Buy the paid posts", async (page) => {
        const sideMenu = new SideMenu(page);
        const channelPublicPage = new ChannelPage(page);

        const sharedSteps = new SharedSteps();
        const amount = 10;
        await sideMenu.open();
        await page.waitForLoadState();
        await sharedSteps.deposit(page, amount * 4);

        for (let wave = 1; wave <= 3; wave++) {
            await page.goto(url);
            await page.waitForLoadState('networkidle', { timeout: 10_000 });
            await page.waitForTimeout(1000);
            await channelPublicPage.showMoreButton.click({ timeout: 3000, force: true });
            await channelPublicPage.payButton.click({ timeout: 3000, force: true });

            let currentTrigger = (await dbService.getLastTriggerByUserAndType(creatorId, lastTriggerId, 'earnings'))[0];
            expect.soft(currentTrigger?.triggerType).toEqual("earnings");
            expect.soft(currentTrigger?.status).toEqual("pending");
            expect.soft(currentTrigger?.wave).toEqual(wave);
            expect.soft(currentTrigger?.userId).toEqual(creatorId);
            expect.soft(currentTrigger?.id > Number(lastTriggerId!));

            await dbService.updateNextWaveAtOfTrigger(currentTrigger.id, currentTrigger.updatedAt);
            await SshConnection.runProcessTriggerEvents();
            await page.waitForTimeout(1000);

            currentTrigger = (await dbService.getTriggerById(currentTrigger.id))[0];
            expect.soft(currentTrigger?.triggerType).toEqual("earnings");
            expect.soft(currentTrigger?.status).toEqual("sent");
            expect.soft(currentTrigger?.wave).toEqual(wave);
            expect.soft(currentTrigger?.userId).toEqual(creatorId);
        }

        await page.goto(url);
        await page.waitForLoadState();
        await channelPublicPage.showMoreButton.click({ timeout: 1000 });
        await channelPublicPage.payButton.click({ timeout: 1000 });

        let currentTrigger = (await dbService.getLastTriggerByUserAndType(creatorId, lastTriggerId, 'earnings'))[0];
        expect.soft(currentTrigger?.triggerType).toEqual("sent");
        expect.soft(currentTrigger?.status).toEqual("pending");
        expect.soft(currentTrigger?.wave).toEqual(3);
        expect.soft(currentTrigger?.userId).toEqual(creatorId);
        expect.soft(currentTrigger?.id > Number(lastTriggerId!));
    });

    await mu.as("Creator", "Reset trigger waves", async (page) => {
        const sideMenu = new SideMenu(page);
        const header = new Header(page);

        // await sideMenu.open(); //Кошелёк не сбрасывает волны
        // await page.waitForLoadState();
        // await sideMenu.goToWallet();
        // await page.waitForLoadState();

        await sideMenu.open();
        await header.notificationsButton.click();
        await header.seeAllNotificationsButton.click();
        await page.waitForLoadState();
    });

    await mu.as("Viewer", "Buy one more post", async (page) => {
        const channelPublicPage = new ChannelPage(page);
        const wave = 1;

        await page.goto(url);
        await page.waitForLoadState();
        await channelPublicPage.showMoreButton.click({ timeout: 1000 });
        await channelPublicPage.payButton.click({ timeout: 1000 });

        let currentTrigger = (await dbService.getLastTriggerByUserAndType(creatorId, lastTriggerId, 'earnings'))[0];
        expect.soft(currentTrigger?.triggerType).toEqual("earnings");
        expect.soft(currentTrigger?.status).toEqual("pending");
        expect.soft(currentTrigger?.wave).toEqual(wave);
        expect.soft(currentTrigger?.userId).toEqual(creatorId);
        expect.soft(currentTrigger?.id > Number(lastTriggerId!));

        await dbService.updateNextWaveAtOfTrigger(currentTrigger.id, currentTrigger.updatedAt);
        await SshConnection.runProcessTriggerEvents();
        await page.waitForTimeout(1000);

        currentTrigger = (await dbService.getTriggerById(currentTrigger.id))[0];
        expect.soft(currentTrigger?.triggerType).toEqual("earnings");
        expect.soft(currentTrigger?.status).toEqual("sent");
        expect.soft(currentTrigger?.wave).toEqual(wave);
        expect.soft(currentTrigger?.userId).toEqual(creatorId);
    });

    await mu.close();
});