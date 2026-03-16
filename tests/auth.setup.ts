import { Browser, test } from "@playwright/test";
import fs from "fs";
import path from "path";
import { LoginPage } from "../pages/LoginPage";
import { SideMenu } from "../pages/components/SideMenu";
import { DbService } from "../utils/DbService";
import { AcceptTermsModal } from "../pages/components/modals/AcceptTermsModal";
import { FeedCustomizeModal } from "../pages/components/modals/FeedCustomizeModal";
import { CREATOR_SOURCE_EMAIL, VIEWER_SOURCE_EMAIL } from "../utils/env";

const STORAGE_DIR = "storage";
const CREATOR_STATE = path.join(STORAGE_DIR, "Creator.json");
const VIEWER_STATE = path.join(STORAGE_DIR, "Viewer.json");
const ANONIM_STATE = path.join(STORAGE_DIR, "Anonim.json");

function isUserHackDisabled(): boolean {
  const raw = (process.env.DISABLE_USER_HACK ?? process.env.SKIP_USER_PASSWORD_HACK ?? "")
    .trim()
    .toLowerCase();
  return ["1", "true", "yes", "on"].includes(raw);
}

function storageStateExists(filePath: string): boolean {
  try {
    const stat = fs.statSync(filePath);
    return stat.isFile() && stat.size > 0;
  } catch {
    return false;
  }
}

async function loginAndSaveState(
  browser: Browser,
  type: "creator" | "viewer" | "",
  state: string,
  emailOverride?: string
): Promise<void> {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();

  if (type !== "") {
    const loginPage = new LoginPage(page);
    const sideMenu = new SideMenu(page);
    const acceptTermsModal = new AcceptTermsModal(page);
    const feedCustomizeModal = new FeedCustomizeModal(page);

    if (!emailOverride) throw new Error(`emailOverride is required for type=${type}`);

    await loginPage.open();
    await loginPage.login(emailOverride, process.env.TEST_PASSWORD!);

    if (await acceptTermsModal.acceptTermsAndPrivacyCheckbox.isVisible({ timeout: 3000 })) {
      await acceptTermsModal.acceptAndContinue();
      await feedCustomizeModal.chooseThreeAndSave([
        "Literature",
        "Technology & Science",
        "Music",
      ]);
    }

    await sideMenu.closeSidebar();
  }

  await ctx.storageState({ path: state });
  await ctx.close();
}
test("save storage state for Creator and Viewer", async ({ browser }) => {
  if (!process.env.TEST_PASSWORD) throw new Error("TEST_PASSWORD is not set");
  if (!process.env.TEST_PASSWORD_HASH) throw new Error("TEST_PASSWORD_HASH is not set");

  fs.mkdirSync(STORAGE_DIR, { recursive: true });

  const hasCreator = storageStateExists(CREATOR_STATE);
  const hasViewer = storageStateExists(VIEWER_STATE);
  const hasAnonim = storageStateExists(ANONIM_STATE);

  const dbService = new DbService();
  const disableUserHack = isUserHackDisabled();

  const runId = Date.now();
  const creatorTargetEmail = `quaznetsov+creator_${runId}@gmail.com`;
  const viewerTargetEmail = `quaznetsov+viewer_${runId}@gmail.com`;
  const creatorTargetUsername = `creator_${runId}`;
  const viewerTargetUsername = `viewer_${runId}`;

  let creatorSource = CREATOR_SOURCE_EMAIL;
  let viewerSource = VIEWER_SOURCE_EMAIL;

  const creatorExists = await dbService.userExists(creatorSource);
  if (!creatorExists) {
    creatorSource = await dbService.pickAnyDevSourceEmail();
  }

  const viewerExists = await dbService.userExists(viewerSource);
  if (!viewerExists || viewerSource === creatorSource) {
    viewerSource = await dbService.pickAnyDevSourceEmail(creatorSource);
  }

  console.log("[setup] creator source:", creatorSource);
  console.log("[setup] viewer source:", viewerSource);
  console.log("[setup] creator target:", creatorTargetEmail, creatorTargetUsername);
  console.log("[setup] viewer target:", viewerTargetEmail, viewerTargetUsername);

  if (!hasCreator) {
    if (!disableUserHack) {
      await dbService.updateUserPassword(
        creatorTargetUsername,
        creatorSource,
        creatorTargetEmail
      );
    }
    await loginAndSaveState(browser, "creator", CREATOR_STATE, creatorTargetEmail);
  }

  if (!hasViewer) {
    if (!disableUserHack) {
      await dbService.updateUserPassword(
        viewerTargetUsername,
        viewerSource,
        viewerTargetEmail
      );
    }
    await loginAndSaveState(browser, "viewer", VIEWER_STATE, viewerTargetEmail);
  }

  if (!hasAnonim) {
    await loginAndSaveState(browser, "", ANONIM_STATE);
  }
});
