import { test } from "@playwright/test";
import { MultiUser } from "../utils/MultiUser";
import { SideMenu } from "../pages/components/SideMenu";
import { ConnectionsPage } from "../pages/ConnectionsPage";
import { PeopleYouMayKnowModal } from "../pages/components/modals/PeopleYouMayKnowModal";
import { BasedOnYourInterestsModal } from "../pages/components/modals/BasedOnYourInterestsModal";

test("Connections: top navigation and inner tabs work", async ({ browser }) => {
  const mu = new MultiUser(browser);
  await mu.add("Creator", { storageState: "storage/Creator.json" });

  await mu.as("Creator", "Open Connections,switch tabs, check empty states", async (page) => {
    const sideMenu = new SideMenu(page);
    const connectionsPage = new ConnectionsPage(page);

    await sideMenu.open();
    await sideMenu.goToConnections();
    await connectionsPage.waitUntilLoaded();
    await connectionsPage.expectOnConnectionsPage();

    await connectionsPage.openFollowersTop();
    await connectionsPage.expectFollowersEmptyStateIfVisible();

    await connectionsPage.openFollowingTop();
    await connectionsPage.expectFollowingEmptyStateIfVisible();

    await connectionsPage.openFriendsTop();
    await connectionsPage.waitUntilLoaded();

    await connectionsPage.openRequestsTab();
    await connectionsPage.openFriendsTab();
    await connectionsPage.expectFriendsEmptyStateIfVisible();
  });

  await mu.close();
});

test("Connections: requests filter switches between Sent and Pending and shows list or empty state", async ({ browser }) => {
  const mu = new MultiUser(browser);
  await mu.add("Creator", { storageState: "storage/Creator.json" });

  await mu.as("Creator", "Requests: switch sent/pending + validate list/empty", async (page) => {
    const sideMenu = new SideMenu(page);
    const connectionsPage = new ConnectionsPage(page);

    await sideMenu.open();
    await sideMenu.goToConnections();
    await connectionsPage.waitUntilLoaded();
    await connectionsPage.openRequestsTab();

    await connectionsPage.chooseRequestsFilterSent();
    await connectionsPage.expectSentRequestsEmptyStateIfVisible();

    await connectionsPage.chooseRequestsFilterPending();
    await connectionsPage.expectPendingRequestsEmptyStateIfVisible();
  });

  await mu.close();
});

test("Connections: Creator receives friend request from Viewer and accepts it, unfriend, check status", async ({ browser }) => {
  const mu = new MultiUser(browser);
  await mu.add("Viewer", { storageState: "storage/Viewer.json" });
  await mu.add("Creator", { storageState: "storage/Creator.json" });

  const viewerUsername = "@viewer"; // <-- підстав свій viewer @username

  await mu.as("Viewer", "Open Creator profile and send friend request", async (page) => {
    const connections = new ConnectionsPage(page);

    await connections.gotoProfile("creator"); // creator
    await connections.sendFriendRequestFromProfileExpectRequested();
  });

  await mu.as("Creator", "Verify pending request from Viewer exists and accept it", async (page) => {
    const sideMenu = new SideMenu(page);
    const connections = new ConnectionsPage(page);

    await sideMenu.open();
    await sideMenu.goToConnections();
    await connections.waitUntilLoaded();

    await connections.expectPendingRequestFromUserVisible(viewerUsername);
    await connections.acceptPendingRequestFromUser(viewerUsername);
  });

  await mu.as("Creator", "Verify Viewer is in friends after reload", async (page) => {
    const sideMenu = new SideMenu(page);
    const connections = new ConnectionsPage(page);

    await sideMenu.open();
    await sideMenu.goToConnections();
    await connections.waitUntilLoaded();

    await connections.expectFriendVisibleInFriendsTabAfterReload(viewerUsername);
  });

  await mu.as("Creator", "Open Viewer profile and unfriend", async (page) => {
    const connections = new ConnectionsPage(page);

    await connections.gotoProfile("viewer"); // creator
    await connections.unfriendFromProfileExpectAddFriend();
  });

  await mu.as("Creator", "Open friends and verify Viewer is not in list", async (page) => {
    const sideMenu = new SideMenu(page);
    const connections = new ConnectionsPage(page);

    await sideMenu.open();
    await sideMenu.goToConnections();
    await connections.waitUntilLoaded();

    await connections.openFriendsTop();
    await connections.openFriendsTab();

    await connections.expectUserNotInFriends(viewerUsername);
  });

  await mu.as("Creator", "Verify Viewer exists in the Folloews and Following lists", async (page) => {
    const sideMenu = new SideMenu(page);
    const connections = new ConnectionsPage(page);

    await sideMenu.open();
    await sideMenu.goToConnections();
    await connections.waitUntilLoaded();

    await connections.expectUserInFollowers(viewerUsername);
    await connections.expectUserInFollowing(viewerUsername);

  });

  await mu.close();
});

test("Connections: Creator receives friend request from Viewer and rejects it, check status", async ({ browser }) => {
  const mu = new MultiUser(browser);
  await mu.add("Viewer", { storageState: "storage/Viewer.json" });
  await mu.add("Creator", { storageState: "storage/Creator.json" });

  const viewerUsername = "@viewer"; // <-- підстав свій viewer @username

  await mu.as("Viewer", "Open Creator profile and send friend request", async (page) => {
    const connections = new ConnectionsPage(page);

    await connections.gotoProfile("creator"); // creator
    await connections.sendFriendRequestFromProfileExpectRequested();
  });

  await mu.as("Creator", "Verify pending request from Viewer exists and reject it", async (page) => {
    const sideMenu = new SideMenu(page);
    const connections = new ConnectionsPage(page);

    await sideMenu.open();
    await sideMenu.goToConnections();
    await connections.waitUntilLoaded();

    await connections.expectPendingRequestFromUserVisible(viewerUsername);
    await connections.rejectPendingRequestFromUser(viewerUsername);
  });

  await mu.as("Creator", "Open friends and verify Viewer is not in list", async (page) => {
    const sideMenu = new SideMenu(page);
    const connections = new ConnectionsPage(page);

    await sideMenu.open();
    await sideMenu.goToConnections();
    await connections.waitUntilLoaded();

    await connections.openFriendsTop();
    await connections.openFriendsTab();

    await connections.expectUserNotInFriends(viewerUsername);
  });

  await mu.as("Creator", "Verify Viewer exists in the Followers list", async (page) => {
    const sideMenu = new SideMenu(page);
    const connections = new ConnectionsPage(page);

    await sideMenu.open();
    await sideMenu.goToConnections();
    await connections.waitUntilLoaded();

    await connections.expectUserInFollowers(viewerUsername);
  });

  await mu.close();
});

test("Connections: People you may know section and popup work", async ({ browser }) => {
  const mu = new MultiUser(browser);
  await mu.add("Creator", { storageState: "storage/Creator.json" });

  await mu.as("Creator", "People you may know: section + popup", async (page) => {
    const sideMenu = new SideMenu(page);
    const connectionsPage = new ConnectionsPage(page);
    const peopleYouMayKnowModal = new PeopleYouMayKnowModal(page);

    await sideMenu.open();
    await sideMenu.goToConnections();
    await connectionsPage.waitUntilLoaded();

    await connectionsPage.expectPeopleYouMayKnowSectionVisible();
    await connectionsPage.expectPeopleYouMayKnowCardVisible(0);

    await connectionsPage.openPeopleYouMayKnowProfileFromName(0);
    await page.goBack();
    await connectionsPage.waitUntilLoaded();

    await connectionsPage.clickPeopleYouMayKnowAddFriendExpectRequested(0);

    await connectionsPage.openPeopleYouMayKnowModal();

    await peopleYouMayKnowModal.expectCardVisible(0);
    await peopleYouMayKnowModal.clickAddFriendExpectRequested(0);
    await peopleYouMayKnowModal.openProfileFromName(0);
  });

  await mu.close();
});

test("Connections: Based on your interests section and popup work", async ({ browser }) => {
  const mu = new MultiUser(browser);
  await mu.add("Creator", { storageState: "storage/Creator.json" });

  await mu.as("Creator", "Based on your interests: section + popup", async (page) => {
    const sideMenu = new SideMenu(page);
    const connectionsPage = new ConnectionsPage(page);
    const basedOnYourInterestsModal = new BasedOnYourInterestsModal(page);

    await sideMenu.open();
    await sideMenu.goToConnections();
    await connectionsPage.waitUntilLoaded();

    await connectionsPage.expectBasedOnYourInterestsSectionVisible();
    await connectionsPage.expectBasedOnYourInterestsCardVisible(0);
    await connectionsPage.clickInterestsFollowExpectFollowing(0);

    await connectionsPage.openBasedOnYourInterestsProfileFromName(0);
    await page.goBack();
    await connectionsPage.waitUntilLoaded();

    await connectionsPage.openBasedOnYourInterestsModal()

    await basedOnYourInterestsModal.expectCardVisible(0);
    await basedOnYourInterestsModal.clickFollowExpectFollowing(0);
    await basedOnYourInterestsModal.openProfileFromName(0);
  });

  await mu.close();
});