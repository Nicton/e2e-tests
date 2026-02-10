import { Browser, test } from "@playwright/test";
import fs from "fs";
import path from "path";
import { LoginPage } from "../pages/LoginPage";
import { SideMenu } from "../pages/components/SideMenu";
import { DbService } from "../utils/DbService";
import { AcceptTermsModal } from "../pages/components/modals/AcceptTermsModal";
import { FeedCustomizeModal } from "../pages/components/modals/FeedCustomizeModal";

const STORAGE_DIR = "storage";
const CREATOR_STATE = path.join(STORAGE_DIR, "Creator.json");
const VIEWER_STATE = path.join(STORAGE_DIR, "Viewer.json");
const ANONIM_STATE = path.join(STORAGE_DIR, "Anonim.json");

function storageStateExists(filePath: string): boolean {
    try {
        const stat = fs.statSync(filePath);
        return stat.isFile() && stat.size > 0;
    } catch {
        return false;
    }
}

test("save storage state for Creator and Viewer", async ({ browser }) => {
    fs.mkdirSync(STORAGE_DIR, { recursive: true });

    const hasCreator = storageStateExists(CREATOR_STATE);
    const hasViewer = storageStateExists(VIEWER_STATE);
    const hasAnonim = storageStateExists(ANONIM_STATE);
    const dbService = new DbService();

    // Если все файлы уже есть — пропускаем setup
    // test.skip(hasCreator && hasViewer && hasAnonim, "Storage states already exist");

    if (!hasCreator) {
        await dbService.updateUserPassword(process.env.CREATOR_E2E_EMAIL!, "creator");
        await loginAndSaveState(browser, "creator", CREATOR_STATE);

    }
    if (!hasViewer) {
        await dbService.updateUserPassword(process.env.VIEWER_E2E_EMAIL!, "viewer");
        await loginAndSaveState(browser, "viewer", VIEWER_STATE);

    }
    if (!hasAnonim) {
        await loginAndSaveState(browser, '', ANONIM_STATE);
    }
});
//process.env.VIEWER_E2E_EMAIL!   process.env.CREATOR_E2E_EMAIL!
async function loginAndSaveState(browser: Browser, type: 'creator' | 'viewer' | '', state: string): Promise<void> {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();

    if (type != '') {
        const loginPage = new LoginPage(page);
        const sideMenu = new SideMenu(page);
        const acceptTermsModal = new AcceptTermsModal(page);
        const feedCustomizeModal = new FeedCustomizeModal(page);

        await loginPage.open();
        await loginPage.login(`${type}@sociala.com`, process.env.TEST_PASSWORD!);

        if (await acceptTermsModal.acceptTermsAndPrivacyCheckbox.isVisible({ timeout: 3000 })) {
            await acceptTermsModal.acceptAndContinue();
            await feedCustomizeModal.chooseThreeAndSave(['Literature', 'Technology & Science', 'Music']);
        }
        await sideMenu.closeSidebar();
    }
    await ctx.storageState({ path: state });
    await ctx.close();
}