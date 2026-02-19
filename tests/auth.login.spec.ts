import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { MultiUser } from '../utils/MultiUser';
import { SideMenu } from '../pages/components/SideMenu';

test.describe('Auth / Login', () => {
  test('User can log in with email + password', async ({ page }) => {
    const loginPage = new LoginPage(page);

    const email = process.env.VIEWER_E2E_EMAIL!;
    const password = process.env.TEST_PASSWORD!;

    await loginPage.open();
    await loginPage.login(email, password, true);

    await expect.soft(page).not.toHaveURL(/\/auth(\/|$)/, { timeout: 15_000 });
  });

  test("User cannot log in with invalid password", async ({ browser }) => {
    const mu = new MultiUser(browser);
    await mu.add("Anonim", { storageState: "storage/Anonim.json" });

    await mu.as("Anonim", "Invalid password shows error", async (page) => {
      const loginPage = new LoginPage(page);

      const email = process.env.VIEWER_E2E_EMAIL!;
      const badPassword = 'wrong-password-123';

      await loginPage.open();
      await loginPage.login(email, badPassword);

      // Ожидаем ошибку
      await loginPage.expectErrorVisible();
    });
  });
});
