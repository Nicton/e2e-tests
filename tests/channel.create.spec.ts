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

test("Create a new free public channel", async ({ browser }) => {
  const mu = new MultiUser(browser);

  await mu.add("ContentMaker", { storageState: "storage/ContentMaker.json" });
  await mu.add("Viewer", { storageState: "storage/Viewer.json" });
  var url = '';

  await mu.as("ContentMaker", "Create a channel", async (page) => {
    const sideMenu = new SideMenu(page);
    const newChannelModal = new NewChannelModal(page);
    const createChannelPage = new CreateChannelPage(page);
    const channelPage = new ChannelPage(page);

    await sideMenu.open();
    await sideMenu.openCreateNew('New channel');

    await newChannelModal.chooseFree('public');
    await newChannelModal.setDontShowAgain(false);

    await newChannelModal.submitCreate();

    const channelName = "ChannelName" + randomInt(1, 1000)
    await createChannelPage.fillChannelName(channelName);
    await createChannelPage.fillDescription("Description" + randomInt(1, 1000));
    await createChannelPage.fillNickname("Nick.name" + randomInt(1, 1000));
    await createChannelPage.addCategories('Business', 'Coaching');
    await createChannelPage.submit();

    expect(channelPage.channelName.isVisible());
    expect(channelPage.donateButtonInCard.isVisible());
    expect(channelPage.lockIcon.isHidden());
    expect(channelPage.startNewPostCard.isHidden());

    channelPage.editChannelButton.click();

    const userFeedPage = new UserFeedPage(page);
    const channelDetailsPage = new ChannelDetailsPage(page);
    userFeedPage.editProfileButton.click();
    channelDetailsPage.channelDetailsTabLink.click();
    expect(channelDetailsPage.subscriptionFreeTrial.isVisible());
    expect(channelDetailsPage.deleteButton.isVisible());
    expect((await channelDetailsPage.getChannelName()) == channelName + ':');
    expect((await channelDetailsPage.channelTypePaidText.textContent()!)?.includes('paid'));
    expect((await channelDetailsPage.channelTypePaidText.textContent()!)?.includes('public'));

    url = page.url();
  });

  await mu.as("Viewer", "Create a channel", async (page) => {
    page.goto(url);
  });


  await mu.close();
});

test("Create a new free private channel", async ({ browser }) => {
  const mu = new MultiUser(browser);

  await mu.add("ContentMaker", { storageState: "storage/ContentMaker.json" });

  await mu.as("ContentMaker", "Create a channel", async (page) => {
    const sideMenu = new SideMenu(page);
    const newChannelModal = new NewChannelModal(page);
    const createChannelPage = new CreateChannelPage(page);
    const channelPage = new ChannelPage(page);

    await sideMenu.open();
    await sideMenu.openCreateNew('New channel');

    await newChannelModal.chooseFree('public');
    await newChannelModal.setDontShowAgain(false);

    await newChannelModal.submitCreate();

    const channelName = "ChannelName" + randomInt(1, 1000);
    await createChannelPage.fillChannelName(channelName);
    await createChannelPage.fillDescription("Description" + randomInt(1, 1000));
    await createChannelPage.fillNickname("Nick.name" + randomInt(1, 1000));
    await createChannelPage.addCategories('Business', 'Coaching');
    await createChannelPage.submit();

    const sharedSteps = new SharedSteps();
    await channelPage.startNewPostCard.click();
        for (let i = 0; i < 4; i++) {
            await myChannelPage.startNewPostLabel.click();
            await sharedSteps.createNewPost(page);
        }

    expect(channelPage.channelName.isVisible());
    expect(channelPage.donateButtonInCard.isVisible());
    expect(channelPage.lockIcon.isVisible());
    expect(channelPage.startNewPostCard.isVisible());

    channelPage.editChannelButton.click();

    const userFeedPage = new UserFeedPage(page);
    const channelDetailsPage = new ChannelDetailsPage(page);
    userFeedPage.editProfileButton.click();
    channelDetailsPage.channelDetailsTabLink.click();
    expect(channelDetailsPage.subscriptionFreeTrial.isVisible());
    expect(channelDetailsPage.deleteButton.isVisible());
    expect((await channelDetailsPage.getChannelName()) == channelName + ':');
    expect((await channelDetailsPage.channelTypePaidText.textContent()!)?.includes('free'));
    expect((await channelDetailsPage.channelTypePaidText.textContent()!)?.includes('private'));
  });

  await mu.close();
});


test("Create a new paid One-time payment channel", async ({ browser }) => {
  const mu = new MultiUser(browser);

  await mu.add("ContentMaker", { storageState: "storage/ContentMaker.json" });

  await mu.as("ContentMaker", "Create a channel", async (page) => {
    const sideMenu = new SideMenu(page);
    const newChannelModal = new NewChannelModal(page);
    const createChannelPage = new CreateChannelPage(page);
    const channelPage = new ChannelPage(page);

    await sideMenu.open();
    await sideMenu.openCreateNew('New channel');

    await newChannelModal.choosePaid('One-time payment');
    await newChannelModal.setDontShowAgain(false);

    await newChannelModal.submitCreate();

    var channelName = "ChannelName" + randomInt(1, 1000);
    await createChannelPage.fillChannelName(channelName);
    await createChannelPage.fillDescription("Description" + randomInt(1, 1000));
    await createChannelPage.fillNickname("Nick.name" + randomInt(1, 1000));
    await createChannelPage.addCategories('Business', 'Coaching');
    createChannelPage.setOneTimePlan(1, { period: '3 months', price: 12.34 });
    createChannelPage.setOneTimePlan(2, { period: '4 months', price: 5.34 });
    createChannelPage.setOneTimePlan(3, { period: '5 months', price: 62.34 });
    await createChannelPage.submit();

    expect(channelPage.channelName.isVisible());
    expect(channelPage.donateButtonInCard.isHidden());
    expect(channelPage.paidChannel.isVisible());
    expect(channelPage.startNewPostCard.isVisible());

    channelPage.editChannelButton.click();

    const userFeedPage = new UserFeedPage(page);
    const channelDetailsPage = new ChannelDetailsPage(page);
    userFeedPage.editProfileButton.click();
    channelDetailsPage.channelDetailsTabLink.click();
    expect(channelDetailsPage.subscriptionFreeTrial.isVisible());
    expect(channelDetailsPage.deleteButton.isHidden());
    expect((await channelDetailsPage.getChannelName()) == channelName + ':');
    expect((await channelDetailsPage.channelTypePaidText.textContent()!)?.includes('paid'));
    expect((await channelDetailsPage.channelTypePaidText.textContent()!)?.includes('one-time payment'));
  });

  await mu.close();
});



test("Create a new paid Subscription channel", async ({ browser }) => {
  const mu = new MultiUser(browser);

  await mu.add("ContentMaker", { storageState: "storage/ContentMaker.json" });

  await mu.as("ContentMaker", "Create a channel", async (page) => {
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
    await createChannelPage.addCategories('Business', 'Coaching');

    await createChannelPage.choosePaidSubscription();

    await createChannelPage.setSubscriptionPlan('Week', { enabled: true, amount: 10 });
    await createChannelPage.setSubscriptionPlan('Month', { enabled: true, amount: 37.8 });

    await createChannelPage.setFreeTrial({ weekDays: 2, monthDays: 6 });

    await createChannelPage.submit();

    expect(channelPage.channelName.isVisible());
    expect(channelPage.donateButtonInCard.isHidden());
    expect(channelPage.paidChannel.isVisible());
    expect(channelPage.startNewPostCard.isHidden());

    channelPage.editChannelButton.click();

    const userFeedPage = new UserFeedPage(page);
    const channelDetailsPage = new ChannelDetailsPage(page);
    userFeedPage.editProfileButton.click();
    channelDetailsPage.channelDetailsTabLink.click();
    expect(channelDetailsPage.subscriptionFreeTrial.isVisible());
    expect(channelDetailsPage.deleteButton.isHidden());
    expect((await channelDetailsPage.getChannelName()) == channelName + ':');
    expect((await channelDetailsPage.channelTypePaidText.textContent()!)?.includes('paid'));
    expect((await channelDetailsPage.channelTypePaidText.textContent()!)?.includes('subscription'));
  });

  await mu.close();
});

test("create intro post skeleton", async ({ browser }) => {
  const mu = new MultiUser(browser);

  await mu.add("ContentMaker", { storageState: "storage/ContentMaker.json" });

  await mu.as("ContentMaker", "open feed and create post", async (page) => {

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

