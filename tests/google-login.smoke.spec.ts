import { test, expect } from '@playwright/test';
import { SharedSteps } from './shared-steps';

const GOOGLE_TEST_EMAIL = 'sociala.testacc1@gmail.com';
const GOOGLE_TEST_PASSWORD = 'Qwerty!23456';

test('SMOKE: Login with Google on sociala', async ({ page, context }) => {
  const sharedSteps = new SharedSteps();

  await page.goto(`https://${process.env.ENVIRONMENT}.sociala.online/auth/login`, { waitUntil: 'domcontentloaded' });

  await sharedSteps.loginWithGoogle(page, context, GOOGLE_TEST_EMAIL, GOOGLE_TEST_PASSWORD);

  await page.waitForURL(/.*auth_status=success.*/, { timeout: 30000 });
  await expect(page).toHaveURL(/.*auth_status=success.*/);
});
