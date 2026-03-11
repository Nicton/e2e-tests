import { test, expect, Page } from "@playwright/test";
import { SideMenu } from "../pages/components/SideMenu";
import { MultiUser } from "../utils/MultiUser";
import { SharedSteps } from "./shared-steps";
import { ChannelPage } from "../pages/ChannelPage";
import { MyChannelPage } from "../pages/MyChannelPage";
import { ChannelDetailsPage } from "../pages/ChannelDetailsPage";
import { ChannelsPage } from "../pages/ChannelsPage";
import { CreateChannelPage } from "../pages/CreateChannelPage";
import { ForYouChannelsModal } from "../pages/components/modals/ForYouChannelsModal";

  test("Channels page basic checks: tabs visible, empty states, create form opens", async ({ browser }) => {
    const mu = new MultiUser(browser);
    await mu.add("Creator", { storageState: "storage/Creator.json" });

    let url = "";

    await mu.as("Creator", "Open Channels page and verify tabs", async (page) => {
      const sideMenu = new SideMenu(page);
      const channelsPage = new ChannelsPage(page);

      await sideMenu.open();
      await sideMenu.goToChannels();
      await channelsPage.waitUntilLoaded();

      // Tabs visibility
      await expect.soft(channelsPage.joinedChannelsNavLink).toBeVisible();
      await expect.soft(channelsPage.pendingTabButton).toBeVisible();
      await expect.soft(channelsPage.myChannelsNavLink).toBeVisible();
    });

    await mu.as("Creator", "Check empty states in all tabs", async (page) => {
      const sideMenu = new SideMenu(page);
      const channelsPage = new ChannelsPage(page);
      const forYouChannelsModal = new ForYouChannelsModal(page);
      const createChannelPage = new CreateChannelPage(page);

      await sideMenu.open();
      await sideMenu.goToChannels();
      await channelsPage.waitUntilLoaded();

      // Joined tab empty state
      await channelsPage.openJoinedChannels();
      await expect.soft(channelsPage.emptyStateTitle).toBeVisible();
      await channelsPage.clickSeeAllChannels();
      await forYouChannelsModal.waitForOpen();
      await forYouChannelsModal.close();

      // Pending tab empty state 
      await channelsPage.switchToPendingTab();
      await expect.soft(channelsPage.emptyStateTitlePending).toBeVisible();

      // My Channels tab empty state 
      await channelsPage.openMyChannels();
      await expect.soft(channelsPage.emptyStateTitleMyChannels).toBeVisible();
      await channelsPage.clickCreateChannelButtonEmptyStateMyChannels();
      await expect.soft(createChannelPage.title).toBeVisible();
    });

    await mu.as("Creator", "Click Create button and verify create form opens", async (page) => {
      const sideMenu = new SideMenu(page);
      const channelsPage = new ChannelsPage(page);
      const createChannelPage = new CreateChannelPage(page);

      await sideMenu.open();
      await sideMenu.goToChannels();
      await channelsPage.waitUntilLoaded();

      await channelsPage.clickCreateChannel();
      await expect.soft(createChannelPage.title).toBeVisible();
    });

    await mu.close();
  });

  test("Create a new free private channel and verify request approval flow", async ({ browser }) => {
    const mu = new MultiUser(browser);
    await mu.add("Creator", { storageState: "storage/Creator.json" });
    await mu.add("Viewer", { storageState: "storage/Viewer.json" });

    let url = "";
    let channelNickname = "";

    await mu.as("Creator", "Create a new free private channel", async (page) => {
      const sideMenu = new SideMenu(page);
      const channelPage = new ChannelPage(page);
      const sharedSteps = new SharedSteps();

      await sideMenu.open();
      await sharedSteps.createNewFreeChannel(channelPage.page, "private");

      const myChannelPage = new MyChannelPage(page);
      for (let i = 0; i < 4; i++) {
        await myChannelPage.startNewPostLabel.click();
        await sharedSteps.createNewFreePost(page);
      }

      expect.soft(await channelPage.channelName.isVisible());
      expect.soft(await channelPage.donateButtonInCard.isVisible());
      expect.soft(await channelPage.lockIcon.isVisible());
      expect.soft(await channelPage.startNewPostCard.isVisible());

      await expect(channelPage.channelName).toBeVisible();
      url = page.url();
      channelNickname = url.split("/@")[1]?.split("?")[0] ?? "";

      await channelPage.editChannelButton.click();

      const channelDetailsPage = new ChannelDetailsPage(page);
      await channelDetailsPage.channelDetailsTabLink.click();

      expect.soft(await channelDetailsPage.subscriptionFreeTrial.isVisible());
      expect.soft(await channelDetailsPage.deleteButton.isVisible());

      const channelName = await channelDetailsPage.getChannelName();
      expect.soft(channelName.length).toBeGreaterThan(0);
      expect.soft((await channelDetailsPage.channelTypePaidText.textContent() ?? "").includes("free"));
      expect.soft((await channelDetailsPage.channelTypePaidText.textContent() ?? "").includes("private"));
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

    await mu.as("Viewer", "Check pending request on Pending tab", async (page) => {
      const sideMenu = new SideMenu(page);
      const channelsPage = new ChannelsPage(page);

      await sideMenu.open();
      await sideMenu.closeSidebar();
      await sideMenu.goToChannels();

      await channelsPage.expectChannelInPendingByNickname(channelNickname);
    });

    await mu.close();
  });

  test("Create Public, Private, One-time payment, Subscription channels via + Channel button", async ({ browser }) => {
    const mu = new MultiUser(browser);
    await mu.add("Creator", { storageState: "storage/Creator.json" });

    let url = "";

    await mu.as("Creator", "Create a new free public channel", async (page) => {
      const sideMenu = new SideMenu(page);
      const channelsPage = new ChannelsPage(page);
      const sharedSteps = new SharedSteps();
      const createChannelPage = new CreateChannelPage(page);

      await sideMenu.open();
      await sideMenu.goToChannels();
      await channelsPage.waitUntilLoaded();
      await channelsPage.clickCreateChannel();
      await sharedSteps.feelAndCreateNewFreeChannel(page, 'public');

      await expect(page).toHaveURL(/\/@|\/channel/i);

      await sideMenu.open();
      await sideMenu.goToChannels();
      await channelsPage.waitUntilLoaded();
      await channelsPage.openMyChannels();
      await channelsPage.expectNoTypeIconsInChannelCard("public");

    });

    await mu.as("Creator", "Create a new free private channel", async (page) => {
      const sideMenu = new SideMenu(page);
      const channelsPage = new ChannelsPage(page);
      const sharedSteps = new SharedSteps();
      const createChannelPage = new CreateChannelPage(page);

      await sideMenu.open();
      await sideMenu.goToChannels();
      await channelsPage.waitUntilLoaded();
      await channelsPage.clickCreateChannel();
      await sharedSteps.feelAndCreateNewFreeChannel(page, 'private');

      await expect(page).toHaveURL(/\/@|\/channel/i);

      await sideMenu.open();
      await sideMenu.goToChannels();
      await channelsPage.waitUntilLoaded();
      await channelsPage.openMyChannels();
      await channelsPage.expectLockIconInChannelCard("private");

    });

    await mu.as("Creator", "Create a new one-time payment channel", async (page) => {
      const sideMenu = new SideMenu(page);
      const channelsPage = new ChannelsPage(page);
      const sharedSteps = new SharedSteps();
      const createChannelPage = new CreateChannelPage(page);

      await sideMenu.open();
      await sideMenu.goToChannels();
      await channelsPage.waitUntilLoaded();
      await channelsPage.clickCreateChannel();
      await sharedSteps.feelAndCreateNewPaidChannel(page, 'One-time payment');

      await expect(page).toHaveURL(/\/@|\/channel/i);

      await sideMenu.open();
      await sideMenu.goToChannels();
      await channelsPage.waitUntilLoaded();
      await channelsPage.openMyChannels();
      await channelsPage.expectPaidIconInChannelCard("One-time payment");

    });

     await mu.as("Creator", "Create a new Subscription channel", async (page) => {
      const sideMenu = new SideMenu(page);
      const channelsPage = new ChannelsPage(page);
      const sharedSteps = new SharedSteps();
      const createChannelPage = new CreateChannelPage(page);

      await sideMenu.open();
      await sideMenu.goToChannels();
      await channelsPage.waitUntilLoaded();
      await channelsPage.clickCreateChannel();
      await sharedSteps.feelAndCreateNewPaidChannel(page, 'Subscription');

      await expect(page).toHaveURL(/\/@|\/channel/i);

      await sideMenu.open();
      await sideMenu.goToChannels();
      await channelsPage.waitUntilLoaded();
      await channelsPage.openMyChannels();
      await channelsPage.expectPaidIconInChannelCard("Subscription");

    });

    await mu.close();
  });

  test("User can follow channels from For you section and popup, and they appear in Joined Channels after refresh", async ({ browser }) => {
    const mu = new MultiUser(browser);
    await mu.add("Creator", { storageState: "storage/Creator.json" });

    let url = "";
    let nicknameFromSection = "";

    await mu.as("Creator", "Follow channels from For you and popup", async (page) => {
      const sideMenu = new SideMenu(page);
      const channelsPage = new ChannelsPage(page);
      const forYouChannelsModal = new ForYouChannelsModal(page);
      

      await sideMenu.open();
      await sideMenu.goToChannels();
      await channelsPage.waitUntilLoaded();
      
      const nicknameFromSection = await channelsPage.followFromForYouByIndex(0);
      await channelsPage.expectForYouCardFollowingByNickname(nicknameFromSection);

      await channelsPage.clickSeeAllRecommended();
      await forYouChannelsModal.waitForOpen();

      const followedPopup = await forYouChannelsModal.followCardAndAssertApprovedByIndex(1);
      await forYouChannelsModal.close();

      await channelsPage.openJoinedChannels();
      await page.reload({ waitUntil: "domcontentloaded" });
      await channelsPage.openJoinedChannels();

      await channelsPage.expectChannelInJoinedByNickname(nicknameFromSection);
      await channelsPage.expectChannelInJoinedByNickname(followedPopup.nickname);

    });

    await mu.as("Creator", "Follow in popup updates the same channel button in For you section to Following", async (page) => {
      const sideMenu = new SideMenu(page);
      const channelsPage = new ChannelsPage(page);
      const forYouChannelsModal = new ForYouChannelsModal(page);

      await sideMenu.open();
      await sideMenu.goToChannels();
      await channelsPage.waitUntilLoaded();

      await channelsPage.clickSeeAllRecommended();
      await forYouChannelsModal.waitForOpen();

      const followed = await forYouChannelsModal.followCardAndAssertApprovedByIndex(0);
      await forYouChannelsModal.expectForYouSectionButtonApprovedAndCompare(page, followed);
    });

    await mu.close();
  });

  test("Verify search works on Joined, Pending, and My Channels tabs (by name and nickname)", async ({ browser }) => {
    const mu = new MultiUser(browser);
    await mu.add("Creator", { storageState: "storage/Creator.json" });
    await mu.add("Viewer", { storageState: "storage/Viewer.json" });

    let url = "";

    await mu.as("Creator", "Search works on Joined and My Channels tabs (by name and nickname)", async (page) => {
      const sideMenu = new SideMenu(page);
      const channelsPage = new ChannelsPage(page);

      await sideMenu.open();
      await sideMenu.goToChannels();
      await channelsPage.waitUntilLoaded();
      await channelsPage.expectSearchWorksOnJoined();
      await channelsPage.expectSearchWorksOnMyChannels();
    });

    await mu.as("Viewer", "Search works on Pending tab (by name and nickname)", async (page) => {
      const sideMenu = new SideMenu(page);
      const channelsPage = new ChannelsPage(page);

      await sideMenu.open();
      await sideMenu.goToChannels();
      await channelsPage.waitUntilLoaded();
      await channelsPage.expectSearchWorksOnPending();
    });

    await mu.close();
  });

test("Verify channel cards show avatar/name/nickname; optional categories/description validated via channel page (all tabs)", async ({ browser }) => {
  const mu = new MultiUser(browser);
  await mu.add("Creator", { storageState: "storage/Creator.json" });
  await mu.add("Viewer", { storageState: "storage/Viewer.json" });

  await mu.as("Creator", "Verify channel cards on all tabs", async (page) => {
    const sideMenu = new SideMenu(page);
    const channelsPage = new ChannelsPage(page);

    await sideMenu.open();
    await sideMenu.goToChannels();
    await channelsPage.waitUntilLoaded();

    // Joined
    await channelsPage.openJoinedChannels();
    await channelsPage.expectListCardsOnCurrentTab(1);

    // My Channels
    await channelsPage.openMyChannels();
    await channelsPage.expectListCardsOnCurrentTab(1);
    });

  await mu.as("Viewer", "Verify channel cards on pending tab", async (page) => {
    const sideMenu = new SideMenu(page);
    const channelsPage = new ChannelsPage(page);

    await sideMenu.open();
    await sideMenu.goToChannels();
    await channelsPage.waitUntilLoaded();
    
    await channelsPage.switchToPendingTab();
    await channelsPage.expectListCardsOnCurrentTab(1);
  });


  await mu.close();
});

  test("Verify recommended channel cards in For you section show required attributes (optional categories/bio fallback)", async ({ browser }) => {
    const mu = new MultiUser(browser);
    await mu.add("Creator", { storageState: "storage/Creator.json" });

    await mu.as("Creator", "Verify popup recommended card", async (page) => {
      const sideMenu = new SideMenu(page);
      const channelsPage = new ChannelsPage(page);

      await sideMenu.open();
      await sideMenu.goToChannels();
      await channelsPage.waitUntilLoaded();

      await channelsPage.expectRecommendedCardAttributesByIndex(0);
    });

    await mu.close();
  });

  test("Verify recommended channel cards in For you popup show required attributes (optional categories/bio fallback)", async ({ browser }) => {
    const mu = new MultiUser(browser);
    await mu.add("Creator", { storageState: "storage/Creator.json" });

    await mu.as("Creator", "Verify popup recommended card", async (page) => {
      const sideMenu = new SideMenu(page);
      const channelsPage = new ChannelsPage(page);
      const modal = new ForYouChannelsModal(page);

      await sideMenu.open();
      await sideMenu.goToChannels();
      await channelsPage.waitUntilLoaded();

      await channelsPage.clickSeeAllRecommended();
      await modal.waitForOpen();

      await modal.expectPopupRecommendedCardAttributesByIndex(0);
      await modal.close();
    });

    await mu.close();
  });

  test("Verify channel navigation works from all cards and sections", async ({ browser }) => {
    const mu = new MultiUser(browser);
    await mu.add("Creator", { storageState: "storage/Creator.json" });

    await mu.as("Creator", "Verify channel navigation", async (page) => {
      const sideMenu = new SideMenu(page);
      const channelsPage = new ChannelsPage(page);
      const forYouChannelsModal = new ForYouChannelsModal(page);
      
      await sideMenu.open();
      await sideMenu.goToChannels();
      await channelsPage.waitUntilLoaded();

      await channelsPage.openJoinedChannels();

      await channelsPage.openChannelFromListByAvatar(0);
      await page.goBack();

      await channelsPage.openChannelFromListByName(0);
      await page.goBack();

      await channelsPage.switchToPendingTab();

      await channelsPage.openChannelFromListByAvatar(0);
      await page.goBack();

      await channelsPage.openChannelFromListByName(0);
       await page.goBack();

      await channelsPage.openMyChannels();

      await channelsPage.openChannelFromListByAvatar(0);
      await page.goBack();

      await channelsPage.openChannelFromListByName(0);
      await page.goBack();

      await channelsPage.openJoinedChannels();

      await channelsPage.openChannelFromForYouSectionByAvatar(0);
      await page.goBack();

      await channelsPage.openChannelFromForYouSectionByName(0);
      await page.goBack();

      await channelsPage.clickSeeAllRecommended();
      await forYouChannelsModal.waitForOpen();
      await forYouChannelsModal.openChannelFromPopupByAvatar(0);
      await page.goBack();

      await channelsPage.clickSeeAllRecommended();
      await forYouChannelsModal.waitForOpen();
      await forYouChannelsModal.openChannelFromPopupByName(0);
      await page.goBack();
      
      await channelsPage.clickSeeAllRecommended();
      await forYouChannelsModal.waitForOpen();
      await forYouChannelsModal.openChannelFromPopupByCardClick(0);
    });

    await mu.close();
  });
