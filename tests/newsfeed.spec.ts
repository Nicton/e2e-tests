import { test, expect } from "@playwright/test";
import { SideMenu } from "../pages/components/SideMenu";
import { MultiUser } from "../utils/MultiUser";
import { SharedSteps } from "./shared-steps";
import { ChannelPage } from "../pages/ChannelPage";
import { MyChannelPage } from "../pages/MyChannelPage";
import { ChannelDetailsPage } from "../pages/ChannelDetailsPage";
import { ChannelsPage } from "../pages/ChannelsPage";
import { CreateChannelPage } from "../pages/CreateChannelPage";
import { NewsFeedPage } from "../pages/NewsFeedPage";

test("Leave comment on newsfeed page", async ({ browser }) => {
    const mu = new MultiUser(browser);
    await mu.add("Creator", { storageState: "storage/Creator.json" });

    await mu.as("Creator", "Leave comment on newsfeed page", async (page) => {
        const sideMenu = new SideMenu(page);
        const newsFeedPage = new NewsFeedPage(page);

        await sideMenu.open();
        await sideMenu.goToNewsfeed();

        await expect.soft((await newsFeedPage.getFirstPost()).title).toBeVisible();
        const firstPost = await newsFeedPage.getFirstPost();
        await firstPost.commentBox.click();
        await firstPost.commentEditor.fill('Test comment');
        await firstPost.submitCommentButton.click();
        await page.waitForTimeout(2000);

        await expect.soft(firstPost.commentEditor).toHaveValue("");
    });

    await mu.close();
});