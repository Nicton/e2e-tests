import { test, expect } from '@playwright/test';
import { SignUpPage } from '../pages/SignUpPage';

test.describe('Registration', () => {
  test('Success Registration (Full Cycle)', async ({ page }) => {
    const signUp = new SignUpPage(page);
    const ts = Date.now();
    const email = `quaznetsov+reg_${ts}@gmail.com`;
    const password = 'StrongPass123!';

    await signUp.open();
    await signUp.openSignUp();

    // step1: email + terms + next
    await signUp.fillStep1(email, true);

    // step2: first/last/password/confirm + final next
    await signUp.fillStep2('Alex', 'Goose', password);

    // Успешный outcome (гибко)
    await expect
      .poll(() => page.url(), { timeout: 20_000 })
      .toMatch(/\/$|\/auth\/login|\/verify|\/welcome|\/registration/);

    await expect.soft(
      page.getByText(/check your email|verify|welcome|success|registration/i).first()
    ).toBeVisible({ timeout: 7_000 });
  });

  test('Registration with existing Email', async ({ page }) => {
  test.setTimeout(30_000);

  const signUp = new SignUpPage(page);
  const existingEmail = process.env.VIEWER_E2E_EMAIL;
  if (!existingEmail) throw new Error('VIEWER_E2E_EMAIL is not set');

  await signUp.open();
  await signUp.openSignUp();
  await expect(signUp.emailInput).toBeVisible({ timeout: 10_000 });

  await signUp.fillStep1(existingEmail, true);

  await expect(page).toHaveURL(/\/auth\/register/);
  await expect(page).not.toHaveURL(/\/auth\/complete_registration/);
  await expect(signUp.emailInput).toBeVisible();
});

  test('Validation: Short password (<8 chars)', async ({ page }) => {
    const signUp = new SignUpPage(page);
    const ts = Date.now();
    const email = `quaznetsov+short_${ts}@gmail.com`;

    await signUp.open();
    await signUp.openSignUp();
    await signUp.fillStep1(email, true);

    await expect(signUp.firstNameInput).toBeVisible({ timeout: 15_000 });
    await signUp.firstNameInput.fill('Alex');
    await signUp.lastNameInput.fill('Goose');
    await signUp.passwordInput.fill('1234567'); // < 8

    // ключевой ассерт: confirm не активируется
    await expect(signUp.confirmPasswordInput).toBeDisabled();

    // и/или сообщение валидации
    await expect(
  page.getByText(/at least 8|too short|minimum 8|password/i).first()).toBeVisible({ timeout: 10_000 });
  });

  test('Validation: Unchecked Terms & Conditions', async ({ page }) => {
    const signUp = new SignUpPage(page);
    const ts = Date.now();
    const email = `quaznetsov+terms_${ts}@gmail.com`;

    await signUp.open();
    await signUp.openSignUp();

    // terms НЕ отмечаем на шаге 1
    await signUp.fillStep1(email, false);

    await expect(
      page.getByText(/terms|conditions|must accept|required/i).first()
    ).toBeVisible({ timeout: 10_000 });

    // не должны перейти в step2/final success
    await expect(page).not.toHaveURL(/\/verify|\/welcome/);
  });
});
