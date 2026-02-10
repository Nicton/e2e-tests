import { test, expect } from "@playwright/test";
import { ListOfChannelsPage } from "../pages/ListOfChannelsPage";
import { SideMenu } from "../pages/components/SideMenu";
import { MultiUser } from "../utils/MultiUser";
import { SharedSteps } from "./shared-steps";

test.skip("Joined channels: search and open channel", async ({ browser }) => {
  test.skip(true, 'I have to think about pre- and post- steps');
    const mu = new MultiUser(browser);
    await mu.add("Creator", { storageState: "storage/Creator.json" });
    await mu.as("Creator", "open feed and create post", async (page) => {

        const channels = new ListOfChannelsPage(page);
        const sideMenu = new SideMenu(page);

        await sideMenu.open();

        await sideMenu.goToChannels();
        await channels.openJoinedChannels();

        await channels.search("Sociala");
        const row = channels.channelRowByHandle("sociala.tech");

        await expect.soft(row.root).toBeVisible();
        await expect.soft(await row.getFollowersCount()).toBeGreaterThan(0);

        await row.open();
        await expect.soft(page).toHaveURL(/\/@sociala\.tech/);
    });

    await mu.close();
});
