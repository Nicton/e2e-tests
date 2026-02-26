import { test, expect } from '@playwright/test';
import { SideMenu } from '../pages/components/SideMenu';
import { NewChannelModal } from '../pages/components/modals/NewChannelModal';
import { CreateChannelPage } from '../pages/CreateChannelPage';
import { randomInt } from 'node:crypto';
import { ChannelAfterCreationPage } from '../pages/ChannelAfterCreationPage';
import { MultiUser } from '../utils/MultiUser';
import { SharedSteps } from './shared-steps';
import { ChannelPage } from '../pages/ChannelPage';
import { UserFeedPage } from '../pages/UserFeedPage';
import { ChannelDetailsPage } from '../pages/ChannelDetailsPage';
import { MyChannelPage } from '../pages/MyChannelPage';
import { ChannelRequestsPage } from '../pages/ChannelRequestsPage';
import { SubscriptionPlansModal } from '../pages/SubscriptionPlansModal';
import { Header } from '../pages/components/Header';


test("Create a new fere post in a profile", async ({ browser }) => {
  const mu = new MultiUser(browser);

  await mu.add("Creator", { storageState: "storage/Creator.json" });
  await mu.add("Viewer", { storageState: "storage/Viewer.json" });
  var url = '';

  await mu.as("Creator", "Create a new free post in a profile", async (page) => {
    const sideMenu = new SideMenu(page);
    const newChannelModal = new NewChannelModal(page);
    const createChannelPage = new CreateChannelPage(page);
    const channelPage = new ChannelPage(page);
    const sharedSteps = new SharedSteps();
    const myChannelPage = new MyChannelPage(page);
    const header = new Header(page);

    await sideMenu.open();
    const post = await sharedSteps.createNewFreePostInProfile(page);

    expect.soft(await page.url.toString().includes(`https://${process.env.ENVIRONMENT}.sociala.online/?dk=`));

    await header.openUserMenu();
    await header.myProfileButton.click();

    expect.soft(await sharedSteps.expectPostExists(page, post))

  });
/*
  await mu.as("Viewer", "Open created channel as viewer", async (page) => {
    const sideMenu = new SideMenu(page);
    const channelPage = new ChannelPage(page);

    await sideMenu.open();
    await page.goto(url);
    await sideMenu.closeSidebar();
    await page.waitForLoadState();
    await sideMenu.toggle();
    await channelPage.clickFollowInFirstPost();
    await page.waitForLoadState();
    expect.soft(await channelPage.donateButtonInCard.isVisible({ timeout: 3_000 }));
    expect.soft(await channelPage.channelFollowingButton.isVisible());
    expect.soft(await channelPage.posts.first().isVisible());
  });


  await mu.as("Creator", "Verify subscriber count increment", async (page) => {
    const sideMenu = new SideMenu(page);
    const channelPage = new ChannelPage(page);
    await page.goto(url);
    await sideMenu.closeSidebar();
    await page.waitForLoadState();
    const subscribersAfter = Number((await channelPage.countOfSubscribers.innerText({ timeout: 3_000 })).trim());
    expect.soft(subscribersAfter).toEqual(subscribersBefore + 1);
  });
*/
  await mu.close();
});