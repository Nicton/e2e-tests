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

function isUserHackDisabled(): boolean {
    const raw = (process.env.DISABLE_USER_HACK ?? process.env.SKIP_USER_PASSWORD_HACK ?? '').trim().toLowerCase();
    return ['1', 'true', 'yes', 'on'].includes(raw);
}

function storageStateExists(filePath: string): boolean {
    try {
        const stat = fs.statSync(filePath);
        if (!stat.isFile() || stat.size <= 0) return false;

        const content = fs.readFileSync(filePath, 'utf-8');

        // если origin не совпал — удаляем и форсим пересоздание
        if (!content.includes(`"https://${process.env.ENVIRONMENT}`)) {
            fs.unlinkSync(filePath);
            return false;
        }

        return true;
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

    const disableUserHack = isUserHackDisabled();

    if (!hasCreator) {
        if (!disableUserHack) {
            await dbService.updateUserPassword("creator");
        }
        await loginAndSaveState(browser, "creator", CREATOR_STATE);
    }
    if (!hasViewer) {
        if (!disableUserHack) {
            await dbService.updateUserPassword("viewer");
        }
        await loginAndSaveState(browser, "viewer", VIEWER_STATE);
    }
    if (!hasAnonim) {
        await loginAndSaveState(browser, '', ANONIM_STATE);
    }
});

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

        // Hard auth check before saving storageState:
        // open user menu in header and ensure we are NOT prompted with Login modal.
        const header = new (await import('../pages/components/Header')).Header(page);
        const loginTitle = page.getByRole('heading', { name: /log\s*in/i }).first();

        await header.expectVisible();
        await header.openUserMenu();

        // If login modal appears, auth did not persist.
        if (await loginTitle.isVisible({ timeout: 1500 }).catch(() => false)) {
            throw new Error(`[auth.setup] Login did not persist for ${type}: Log In modal appeared after opening user menu`);
        }

        if (await acceptTermsModal.acceptTermsAndPrivacyCheckbox.isVisible({ timeout: 3000 })) {
            await acceptTermsModal.acceptAndContinue();
            await feedCustomizeModal.chooseThreeAndSave(['Literature', 'Technology & Science', 'Music']);
        }
        await sideMenu.closeSidebar();
    }
    await ctx.storageState({ path: state });
    await ctx.close();
}