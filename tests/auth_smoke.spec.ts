import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';

test.describe('Authorization & Log out', () => {
  test('Login with valid credentials', async ({ page }) => {
    const loginPage = new LoginPage(page);

    await loginPage.open();
    await loginPage.login(process.env.VIEWER_E2E_EMAIL!, process.env.TEST_PASSWORD!, true);

    await expect(page).not.toHaveURL(/\/auth\/login/);
  });

  test('Login with invalid password', async ({ page }) => {
    const loginPage = new LoginPage(page);

    await loginPage.open();
    await loginPage.login(process.env.VIEWER_E2E_EMAIL!, 'WrongPass123!', true);

    await loginPage.expectLoginError();
    await expect(page).toHaveURL(/\/auth\/login/);
  });

  test('Success Log out from system', async ({ page }) => {
    const loginPage = new LoginPage(page);

    await loginPage.open();
    await loginPage.login(process.env.VIEWER_E2E_EMAIL!, process.env.TEST_PASSWORD!, true);

    // Открыть меню через аватар -> logout -> confirm
    await loginPage.logout();

    await expect(page).toHaveURL(/\/auth\/login/);
    await expect(loginPage.emailInput).toBeVisible();
  });

  test('"Remember me" functionality check', async ({ browser }) => {
    // 1) Логинимся с remember me
    const ctx1 = await browser.newContext();
    const page1 = await ctx1.newPage();
    const loginPage1 = new LoginPage(page1);

    await loginPage1.open();
    await loginPage1.login(process.env.VIEWER_E2E_EMAIL!, process.env.TEST_PASSWORD!, true);
    await expect(page1).not.toHaveURL(/\/auth\/login/);

    // 2) Сохраняем состояние
    const state = await ctx1.storageState();
    await ctx1.close();

    // 3) Открываем новый контекст с этим state
    const ctx2 = await browser.newContext({ storageState: state });
    const page2 = await ctx2.newPage();
    const env = process.env.ENVIRONMENT ?? 'alpha';
    await page2.goto(`https://${env}.sociala.online/`, { waitUntil: 'domcontentloaded' });

    // 4) Ожидаем, что остались залогинены
    await expect(page2).not.toHaveURL(/\/auth\/login/);
    await ctx2.close();
  });
});

test.describe('Password Recovery', () => {
  test('Success password reset request', async ({ page }) => {
    const loginPage = new LoginPage(page);

    await loginPage.open();
    await loginPage.openRecovery();
    await loginPage.requestPasswordReset(process.env.VIEWER_E2E_EMAIL!);

    // По твоему UI это экран "Check Your Email"
    await expect(page.getByText('Check Your Email')).toBeVisible({ timeout: 10_000 });
  });

  test('Recovery with non-existent email', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const fakeEmail = `no-user-${Date.now()}@example.com`;

    await loginPage.open();
    await loginPage.openRecovery();
    await loginPage.requestPasswordReset(fakeEmail);

    // У вас security-поведение: success-экран даже для несуществующего email
    await expect(page.getByText('Check Your Email')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(fakeEmail)).toBeVisible({ timeout: 10_000 });
  });
});
