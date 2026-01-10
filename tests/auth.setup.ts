import { Browser, test } from "@playwright/test";
import fs from "fs";
import path from "path";
import { LoginPage } from "../pages/LoginPage";
import { SideMenu } from "../pages/components/SideMenu";
import { DbService } from "../utils/DbService";
import { AcceptTermsModal } from "../pages/components/modals/AcceptTermsModal";
import { FeedCustomizeModal } from "../pages/components/modals/FeedCustomizeModal";

const STORAGE_DIR = "storage";
const CONTENT_MAKER_STATE = path.join(STORAGE_DIR, "ContentMaker.json");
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

test("save storage state for ContentMaker and Viewer", async ({ browser }) => {
    fs.mkdirSync(STORAGE_DIR, { recursive: true });

    const hasContentMaker = storageStateExists(CONTENT_MAKER_STATE);
    const hasViewer = storageStateExists(VIEWER_STATE);
    const hasAnonim = storageStateExists(ANONIM_STATE);

    // Если все файлы уже есть — пропускаем setup
    test.skip(hasContentMaker && hasViewer && hasAnonim, "Storage states already exist");

    if (!hasContentMaker) {
        await loginAndSaveState(browser, process.env.CONTENT_MAKER_E2E_EMAIL!, CONTENT_MAKER_STATE);
    }
    if (!hasViewer) {
        await loginAndSaveState(browser, process.env.VIEWER_E2E_EMAIL!, VIEWER_STATE);
    }
    if (!hasAnonim) {
        await loginAndSaveState(browser, '', ANONIM_STATE);
    }
});

async function loginAndSaveState(browser: Browser, email: string, state: string): Promise<void> {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();

    if (email != '') {
        const dbService = new DbService();
        await dbService.updateUserPassword(email);

        const loginPage = new LoginPage(page);
        const sideMenu = new SideMenu(page);
        const acceptTermsModal = new AcceptTermsModal(page);
        const feedCustomizeModal = new FeedCustomizeModal(page);

        await loginPage.open();
        await loginPage.login(email, process.env.TEST_PASSWORD!);
        await sideMenu.toggleButton.waitFor({ state: 'visible' });

        if (await acceptTermsModal.dialog.isVisible({ timeout: 500 })) {
            await acceptTermsModal.acceptAndContinue();
            await feedCustomizeModal.chooseThreeAndSave(['Literature', 'Technology & Science', 'Music']);
        }

        await sideMenu.toggleButton.click();
        await sideMenu.toggleButton.click();
    }
    await ctx.storageState({ path: state });
    await ctx.close();
}