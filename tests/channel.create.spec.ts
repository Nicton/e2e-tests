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

test("Create a new paid public channel and verify follow flow", async ({ browser }) => {
  const mu = new MultiUser(browser);

  await mu.add("Creator", { storageState: "storage/Creator.json" });
  await mu.add("Viewer", { storageState: "storage/Viewer.json" });
  var url = '';
  let subscribersBefore = 0;

  await mu.as("Creator", "Create a new free public channel", async (page) => {
    const sideMenu = new SideMenu(page);
    const newChannelModal = new NewChannelModal(page);
    const createChannelPage = new CreateChannelPage(page);
    const channelPage = new ChannelPage(page);
    const sharedSteps = new SharedSteps();
    const myChannelPage = new MyChannelPage(page);

    await sideMenu.open();
    await sideMenu.openCreateNew('New channel');

    await newChannelModal.chooseFree('public');
    await newChannelModal.setDontShowAgain(false);

    await newChannelModal.submitCreate();

    const channelName = "ChannelName" + randomInt(1, 1000)
    await createChannelPage.fillChannelName(channelName);
    await createChannelPage.fillDescription("Description" + randomInt(1, 1000));
    await createChannelPage.fillNickname("Nick.name" + randomInt(1, 1000));
    await createChannelPage.addCategories('Business', 'Coaching', 'Art & Design');
    await createChannelPage.submit();

    expect.soft(await channelPage.channelName.isVisible());
    expect.soft(await channelPage.donateButtonInCard.isVisible());
    expect.soft(await channelPage.lockIcon.isHidden());
    expect.soft(await channelPage.startNewPostCard.isHidden());

    subscribersBefore = Number(await channelPage.countOfSubscribers.innerText());
    url = page.url();

    for (let i = 0; i < 2; i++) {
      await myChannelPage.startNewPostLabel.click();
      await sharedSteps.createNewPost(page);
    }

    channelPage.editChannelButton.click();

    const channelDetailsPage = new ChannelDetailsPage(page);
    channelDetailsPage.channelDetailsTabLink.click();
    expect.soft(channelDetailsPage.subscriptionFreeTrial.isVisible());
    expect.soft(channelDetailsPage.deleteButton.isVisible());
    expect.soft((await channelDetailsPage.getChannelName()) == channelName);
    expect.soft((await channelDetailsPage.channelTypePaidText.textContent()!)?.includes('paid'));
    expect.soft((await channelDetailsPage.channelTypePaidText.textContent()!)?.includes('public'));
  });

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

  await mu.close();
});

test("Create a new free private channel and verify request approval flow", async ({ browser }) => {
  const mu = new MultiUser(browser);

  await mu.add("Creator", { storageState: "storage/Creator.json" });
  await mu.add("Viewer", { storageState: "storage/Viewer.json" });
  var url = '';

  await mu.as("Creator", "Create a new free private channel", async (page) => {
    const sideMenu = new SideMenu(page);
    const newChannelModal = new NewChannelModal(page);
    const createChannelPage = new CreateChannelPage(page);
    const channelPage = new ChannelPage(page);

    await sideMenu.open();
    await sideMenu.openCreateNew('New channel');

    await newChannelModal.chooseFree('private');
    await newChannelModal.setDontShowAgain(false);

    await newChannelModal.submitCreate();

    const channelName = "ChannelName" + randomInt(1, 1000);
    await createChannelPage.fillChannelName(channelName);
    await createChannelPage.fillDescription("Description" + randomInt(1, 1000));
    await createChannelPage.fillNickname("Nick.name" + randomInt(1, 1000));
    await createChannelPage.addCategories('Business', 'Coaching', 'Food & Cooking');
    await createChannelPage.submit();

    const sharedSteps = new SharedSteps();
    const myChannelPage = new MyChannelPage(page);

    for (let i = 0; i < 4; i++) {
      await myChannelPage.startNewPostLabel.click();
      await sharedSteps.createNewPost(page);
    }

    expect.soft(await channelPage.channelName.isVisible());
    expect.soft(await channelPage.donateButtonInCard.isVisible());
    expect.soft(await channelPage.lockIcon.isVisible());
    expect.soft(await channelPage.startNewPostCard.isVisible());
    url = page.url();

    await channelPage.editChannelButton.click();

    const channelDetailsPage = new ChannelDetailsPage(page);
    await channelDetailsPage.channelDetailsTabLink.click();
    expect.soft(await channelDetailsPage.subscriptionFreeTrial.isVisible());
    expect.soft(await channelDetailsPage.deleteButton.isVisible());
    expect.soft((await channelDetailsPage.getChannelName()) == channelName);
    expect.soft((await channelDetailsPage.channelTypePaidText.textContent()!)?.includes('free'));
    expect.soft((await channelDetailsPage.channelTypePaidText.textContent()!)?.includes('private'));
  });

  await mu.as("Viewer", "Request or subscribe to channel", async (page) => {
    const sideMenu = new SideMenu(page);
    const channelPage = new ChannelPage(page);

    await sideMenu.open();
    await page.goto(url);
    await sideMenu.closeSidebar();
    await page.waitForLoadState();
    expect.soft(await channelPage.donateButtonInCard.isVisible({ timeout: 3_000 }));
    expect.soft(await channelPage.channelFollowButton.isVisible({ timeout: 3_000 }));
    expect.soft(await channelPage.posts.isHidden());

    await channelPage.channelFollowButton.click({ timeout: 5000 });
    await channelPage.acceptChannelFollowRequestButton.click({ timeout: 1000 });
    expect.soft(await channelPage.donateButtonInCard.isVisible());
    expect.soft(await channelPage.channelFollowButton.isHidden());
    expect.soft(await channelPage.posts.isHidden());
  });

  await mu.as("Creator", "Approve pending subscriber request", async (page) => {
    const sideMenu = new SideMenu(page);
    await page.goto(url);
    await sideMenu.closeSidebar();
    await page.waitForLoadState();
    const channelPage = new ChannelPage(page);
    const channelRequestsPage = new ChannelRequestsPage(page);
    await channelPage.pendingRequests.click({ timeout: 3_000 });
    await page.waitForLoadState('networkidle');
    await channelRequestsPage.acceptAll();
  });

  await mu.as("Viewer", "Verify private channel content availability", async (page) => {
    const sideMenu = new SideMenu(page);
    await page.goto(url);
    await sideMenu.closeSidebar();
    await page.waitForLoadState();
    const channelPage = new ChannelPage(page);
    expect.soft(await channelPage.donateButtonInCard.isVisible({ timeout: 3_000 }));
    expect.soft(await channelPage.channelFollowButton.isHidden());
    expect.soft(await channelPage.posts.isVisible());
  });
  await mu.close();
});


test("Create a new paid one-time payment channel", async ({ browser }) => {
  const mu = new MultiUser(browser);

  await mu.add("Creator", { storageState: "storage/Creator.json" });
  await mu.add("Viewer", { storageState: "storage/Viewer.json" });
  var url = '';

  await mu.as("Creator", "Create paid channel", async (page) => {
    const newChannelModal = new NewChannelModal(page);
    const createChannelPage = new CreateChannelPage(page);
    const channelPage = new ChannelPage(page);
    const sideMenu = new SideMenu(page);

    await sideMenu.open();
    await sideMenu.openCreateNew('New channel');

    await newChannelModal.choosePaid('One-time payment');
    await newChannelModal.setDontShowAgain(false);

    await newChannelModal.submitCreate();

    var channelName = "ChannelName" + randomInt(1, 1000);
    await createChannelPage.fillChannelName(channelName);
    await createChannelPage.fillDescription("Description" + randomInt(1, 1000));
    await createChannelPage.fillNickname("Nick.name" + randomInt(1, 1000));
    await createChannelPage.addCategories('Business', 'Coaching', 'Self-Improvement');
    await createChannelPage.setOneTimePlan(0, { period: '4 months', price: 12.34 });
    await createChannelPage.addMore();
    await createChannelPage.setOneTimePlan(1, { period: '6 months', price: 5.34 });
    await createChannelPage.addMore();
    await createChannelPage.setOneTimePlan(2, { period: '7 months', price: 62.34 });
    await createChannelPage.submit();

    expect.soft(await channelPage.channelName.isVisible());
    expect.soft(await channelPage.donateButtonInCard.isHidden());
    expect.soft(await channelPage.paidChannel.isVisible());
    expect.soft(await channelPage.startNewPostCard.isVisible());

    await page.waitForLoadState('networkidle');
    url = page.url();

    await channelPage.editChannelButton.click();

    const channelDetailsPage = new ChannelDetailsPage(page);
    await channelDetailsPage.channelDetailsTabLink.click();
    expect.soft(await channelDetailsPage.subscriptionFreeTrial.isVisible());
    expect.soft(await channelDetailsPage.deleteButton.isHidden());
    expect.soft((await channelDetailsPage.getChannelName()) == channelName);
    expect.soft((await channelDetailsPage.channelTypePaidText.textContent()!)?.includes('paid'));
    expect.soft((await channelDetailsPage.channelTypePaidText.textContent()!)?.includes('one-time payment'));
  });

  await mu.as("Viewer", "Request or subscribe to channel", async (page) => {
    const channelPage = new ChannelPage(page);
    const sideMenu = new SideMenu(page);
    await sideMenu.open();
    await page.goto(url);
    await sideMenu.closeSidebar();
    await page.waitForLoadState();
    expect.soft(await channelPage.donateButtonInCard.isVisible({ timeout: 5_000 }));
    expect.soft(await channelPage.channelFollowButton.isVisible());
    expect.soft(await channelPage.posts.isHidden());

    await channelPage.channelFollowButton.click();
    await channelPage.acceptChannelFollowRequestButton.click();
    expect.soft(await channelPage.donateButtonInCard.isVisible());
    expect.soft(await channelPage.channelFollowButton.isHidden());
    expect.soft(await channelPage.posts.isHidden());
  });

  await mu.close();
});



test("Create a new paid subscription channel", async ({ browser }) => {
  const mu = new MultiUser(browser);
  var url = '';

  await mu.add("Creator", { storageState: "storage/Creator.json" });
  await mu.add("Viewer", { storageState: "storage/Viewer.json" });

  await mu.as("Creator", "Create paid channel", async (page) => {
    const sideMenu = new SideMenu(page);
    const newChannelModal = new NewChannelModal(page);
    const createChannelPage = new CreateChannelPage(page);
    const channelPage = new ChannelPage(page);

    await sideMenu.open();
    await sideMenu.openCreateNew('New channel');

    await newChannelModal.choosePaid('Subscription');
    await newChannelModal.setDontShowAgain(false);

    await newChannelModal.submitCreate();

    var channelName = "ChannelName" + randomInt(1, 1000);
    await createChannelPage.fillChannelName(channelName);
    await createChannelPage.fillDescription("Description" + randomInt(1, 1000));
    await createChannelPage.fillNickname("Nick.name" + randomInt(1, 1000));
    await createChannelPage.addCategories('Business', 'Coaching', 'Education & Learning');

    await createChannelPage.setSubscriptionPlan('Week', { enabled: true, amount: 10 });
    await createChannelPage.setSubscriptionPlan('Month', { enabled: true, amount: 37.8 });

    await createChannelPage.submit();

    await page.waitForLoadState('networkidle');

    expect.soft(await channelPage.channelName.isVisible({ timeout: 3000 }));
    expect.soft(await channelPage.donateButtonInCard.isHidden());
    expect.soft(await channelPage.paidChannel.isVisible());
    expect.soft(await channelPage.startNewPostCard.isHidden());

    url = page.url();

    await page.waitForLoadState();
    await channelPage.editChannelButton.click({ timeout: 3000 });

    const channelDetailsPage = new ChannelDetailsPage(page);
    await channelDetailsPage.channelDetailsTabLink.click();
    expect.soft(await channelDetailsPage.subscriptionFreeTrial.isVisible());
    expect.soft(await channelDetailsPage.deleteButton.isHidden());
    expect.soft((await channelDetailsPage.getChannelName()) == channelName);
    expect.soft((await channelDetailsPage.channelTypePaidText.textContent()!)?.includes('paid'));
    expect.soft((await channelDetailsPage.channelTypePaidText.textContent()!)?.includes('subscription'));
  });

  await mu.as("Viewer", "Request or subscribe to channel", async (page) => {
    const sideMenu = new SideMenu(page);
    const channelPage = new ChannelPage(page);

    await sideMenu.open();
    await page.waitForLoadState('networkidle');
    await page.goto(url);
    await sideMenu.closeSidebar();
    await page.waitForLoadState('networkidle');
    await sideMenu.toggle();
    expect.soft(await channelPage.donateButtonInCard.isVisible({ timeout: 5_000 }));
    expect.soft(await channelPage.channelFollowButton.isVisible());
    expect.soft(await channelPage.posts.isHidden());

    await page.waitForLoadState('networkidle');
    expect.soft(await channelPage.accessWillBeAvailableSoon.isVisible({ timeout: 5_000 }));
    expect.soft(await channelPage.donateButtonInCard.isHidden());
    expect.soft(await channelPage.channelFollowButton.isHidden());
    expect.soft(await channelPage.posts.isHidden());
  });

  await mu.as("Creator", "Create paid channel", async (page) => {
    const sharedSteps = new SharedSteps();
    const myChannelPage = new MyChannelPage(page);
    const sideMenu = new SideMenu(page);

    await sideMenu.open();
    await page.waitForLoadState('networkidle');
    await page.goto(url);
    await sideMenu.closeSidebar();
    await page.waitForLoadState('networkidle');

    await myChannelPage.startNewPostLabel.click();
    await sharedSteps.createNewPost(page);
    for (let i = 0; i < 3; i++) {
      await myChannelPage.startNewPostLabel.click();
      await sharedSteps.createNewPaidPost(page);
    }
  });

  await mu.as("Viewer", "Request or subscribe to channel", async (page) => {
    const sideMenu = new SideMenu(page);
    const channelPage = new ChannelPage(page);
    const subscriptionPlansModal = new SubscriptionPlansModal(page);
    const sharedSteps = new SharedSteps();

    await sideMenu.open();
    await page.waitForLoadState('networkidle');
    await page.goto(url);
    await sideMenu.closeSidebar();
    await page.waitForLoadState('networkidle');
    expect.soft(await channelPage.subscribersButton.isVisible({ timeout: 5000 }));
    expect.soft(await channelPage.posts.isVisible());
    expect.soft(await channelPage.donateButtonInCard.isHidden());

    await channelPage.subscribeButton.click();
    await subscriptionPlansModal.startFreeTrial();
    expect.soft(await subscriptionPlansModal.title.isVisible());
    // await sharedSteps.fillPreFilledStripe(page);
  });

  await mu.close();
});

test("Create intro post skeleton", async ({ browser }) => {
  const mu = new MultiUser(browser);

  await mu.add("Creator", { storageState: "storage/Creator.json" });

  await mu.as("Creator", "Open feed and create post", async (page) => {

    // Предполагаем, что ты уже на нужной странице после создания канала
    const channel = new ChannelAfterCreationPage(page);
    const sideMenu = new SideMenu(page);
    const sharedSteps = new SharedSteps();
    await sideMenu.open();
    await sharedSteps.createNewFreeChannel(page, "public");
    await channel.assertLoaded();

    const intro = await channel.openIntroPost();
    await intro.setPostTitle('Welcome to my channel');
    await intro.fillLastTextBlock('Hi! This is my intro post.');

    // Добавим Image блок и загрузим пару картинок
    await intro.addBlock('Image');
    await intro.uploadImages(['fixtures/img1.png', 'fixtures/img2.jpg']);

    await intro.assertCtaBlockVisible();
    await intro.next();
  });

  await mu.close();
});

  await mu.add("Creator", { storageState: "storage/Creator.json" });
  await mu.add("Viewer", { storageState: "storage/Viewer.json" });
  var url = '';
  let subscribersBefore = 0;

  await mu.as("Creator", "Create a new free public channel", async (page) => {
    const sideMenu = new SideMenu(page);
    const newChannelModal = new NewChannelModal(page);
    const createChannelPage = new CreateChannelPage(page);
    const channelPage = new ChannelPage(page);
    const sharedSteps = new SharedSteps();
    const myChannelPage = new MyChannelPage(page);

    await sideMenu.open();
    await sideMenu.openCreateNew('New channel');

    await newChannelModal.chooseFree('public');
    await newChannelModal.setDontShowAgain(false);

    await newChannelModal.submitCreate();

    const channelName = "ChannelName" + randomInt(1, 1000);
    await createChannelPage.fillChannelName(channelName);
    await createChannelPage.fillDescription("Description" + randomInt(1, 1000));
    await createChannelPage.fillNickname("Nick.name" + randomInt(1, 1000));
    await createChannelPage.addCategories('Business', 'Coaching', 'Art & Design');
    await createChannelPage.submit();

    expect.soft(await channelPage.channelName.isVisible());
    expect.soft(await channelPage.donateButtonInCard.isVisible());
    expect.soft(await channelPage.lockIcon.isHidden());
    expect.soft(await channelPage.startNewPostCard.isHidden());

    subscribersBefore = Number(await channelPage.countOfSubscribers.innerText());
    url = page.url();

    for (let i = 0; i < 2; i++) {
      await myChannelPage.startNewPostLabel.click();
      await sharedSteps.createNewPost(page);
    }

    channelPage.editChannelButton.click();

    const channelDetailsPage = new ChannelDetailsPage(page);
    channelDetailsPage.channelDetailsTabLink.click();
    expect.soft(channelDetailsPage.subscriptionFreeTrial.isVisible());
    expect.soft(channelDetailsPage.deleteButton.isVisible());
    expect.soft((await channelDetailsPage.getChannelName()) == channelName);
    expect.soft((await channelDetailsPage.channelTypePaidText.textContent()!)?.includes('paid'));
    expect.soft((await channelDetailsPage.channelTypePaidText.textContent()!)?.includes('public'));
  });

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

  await mu.close();
});