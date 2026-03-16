// Перед запуском
//TEST_PASSWORD=...
//TEST_PASSWORD_HASH=...
//CREATOR_SOURCE_EMAIL=dev+z...@sociala.com
//VIEWER_SOURCE_EMAIL=dev+z...@sociala.com
//1) Обычный повторный запуск (быстро)
//Если уже есть storage/*.json, просто запускай:
//ENVIRONMENT=alpha npx playwright test tests/settings_smoke.spec.ts --project=e2e --headed --trace on (опционально)
//2) Чистый запуск (полная проверка setup)
//Перед запуском удаляй storage:
//rm -rf storage/
//ENVIRONMENT=alpha npx playwright test tests/settings_smoke.spec.ts --project=e2e --headed --trace on
//Что смотреть в логах setup
//[setup] creator source: ...
//[setup] viewer source: ...
//[setup] creator target: ...
//[setup] viewer target: ...
// Под ними можно зайти и проверить дынные creator target/viewer target + TEST_PASSWORD

import { test, expect } from '@playwright/test';
import { AccountInfoPage } from '../pages/AccountInfoPage';

test.describe('Settings / Profile Detailed Tests', () => {
  test('Profile Settings: Сверху вниз (Имя -> Категории)', async ({ page }) => {
    const accountPage = new AccountInfoPage(page);
    await accountPage.open();
    await page.getByText('Profile categories*').waitFor({ state: 'visible' });

    const uniqueUsername = `tester.goose.${Date.now()}`;

    await test.step('Блок 1: Username & Names', async () => {
      const usernameEditable = await accountPage.usernameInput.isEnabled();
      const firstNameEditable = await accountPage.firstNameInput.isEnabled();
      const lastNameEditable = await accountPage.lastNameInput.isEnabled();

      if (usernameEditable) await accountPage.usernameInput.fill(uniqueUsername);
      else console.log('[skip] Username disabled/readonly');

      if (firstNameEditable) await accountPage.firstNameInput.fill('Smoke');
      else console.log('[skip] First name disabled');

      if (lastNameEditable) await accountPage.lastNameInput.fill('Test');
      else console.log('[skip] Last name disabled');
    });

    await test.step('Username: Negative Cases', async () => {
      const usernameEditable = await accountPage.usernameInput.isEnabled();
      if (!usernameEditable) {
        console.log('[skip] Username negative cases (disabled)');
        return;
      }

      await accountPage.usernameInput.fill('abc');
      await expect(page.getByText('At least 6 and up to 30 characters')).toBeVisible();

      await accountPage.usernameInput.fill('тестер');
      await expect(page.getByText(/Only Latin letters/i)).toBeVisible();

      await accountPage.usernameInput.fill(uniqueUsername);
      await expect(page.getByText(/Username already taken/i)).toHaveCount(0);
    });

    await test.step('Блок 2: Категории', async () => {
      const categoriesRow = page.locator('div').filter({
        has: page.getByText('Profile categories*', { exact: true }),
      }).first();

      const categoriesInput = categoriesRow
        .locator('input[id^="react-select-"][id$="-input"]')
        .first();

      await categoriesInput.click();
      await page.getByRole('option', { name: 'Personal Blog', exact: true }).click();
      await page.getByRole('option', { name: 'Business', exact: true }).click();
      await page.getByRole('option', { name: 'Travel', exact: true }).click();
      await categoriesInput.press('Escape');
    });

    await test.step('Блок 3: Bio', async () => {
      if (await accountPage.bioTextArea.isEnabled()) {
        await accountPage.bioTextArea.fill('This is a test bio for goose4');
      } else {
        console.log('[skip] Bio disabled');
      }

      if (await accountPage.websiteInput.isEnabled()) {
        await accountPage.websiteInput.fill('https://google.com');
      } else {
        console.log('[skip] Website disabled');
      }
    });

    await test.step('Блок 4.2: Change Phone', async () => {
      if (await accountPage.phoneInput.isEnabled()) {
        await accountPage.phoneInput.fill('+77052235566');
        await expect(accountPage.phoneInput).toHaveValue('+77052235566');
      } else {
        console.log('[skip] Phone disabled');
      }
    });

    await test.step('Блок 5: Сохранение', async () => {
      if (await accountPage.saveButton.isEnabled()) {
        await accountPage.saveButton.click();
      } else {
        console.log('[skip] Save disabled');
      }
    });
  });
});
