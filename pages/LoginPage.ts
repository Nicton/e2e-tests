import type { Locator, Page } from '@playwright/test';
import { expect } from '@playwright/test';

export class LoginPage {
  readonly page: Page;

  // Login form
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly rememberMeCheckbox: Locator;
  readonly submitButton: Locator;
  readonly forgotPasswordLink: Locator;
  readonly errorMessage: Locator;

  // Logout
  readonly logoutButton: Locator;
  readonly confirmLogoutButton: Locator;

  // Recovery form
  readonly recoveryEmailInput: Locator;
  readonly recoverySubmitButton: Locator;
  readonly recoverySuccessMessage: Locator;
  readonly recoveryErrorMessage: Locator;

  constructor(page: Page) {
    this.page = page;

    this.emailInput = page.locator('[data-testid="email"], #login_email, input[name="email"], input[type="email"], input[placeholder*="email" i]')
  .first();
    this.passwordInput = page.locator('[data-testid="password"], #login_password, input[name="password"], input[type="password"], input[placeholder*="password" i]')
  .first();
    this.rememberMeCheckbox = page.locator('#remember_me').first();

    this.submitButton = page.locator(
      '[data-testid="login-submit"], button[type="submit"], button:has-text("Next"), button:has-text("Log In")'
    ).first();

    this.forgotPasswordLink = page.locator(
      '[data-testid="forgotPassword"], a[href*="forgot"], a:has-text("Forgot")'
    ).first();

    this.errorMessage = page.locator(
      '#error-message, .alert-danger, [role="alert"]'
    ).first();

    this.logoutButton = page.getByTestId('logout-button');
    this.confirmLogoutButton = page.getByTestId('confirm-logout-button');

    this.recoveryEmailInput = page.locator(
      'input[data-testid="email"], input[type="email"], input[placeholder*="email" i]'
    ).first();

    this.recoverySubmitButton = page.locator(
      'button:has-text("Send"), button:has-text("Reset"), button:has-text("Recover"), button[type="submit"]'
    ).first();

    this.recoverySuccessMessage = page.locator(
      'text=/email sent|check your email|recovery link|if an account exists/i'
    ).first();

    this.recoveryErrorMessage = this.page
  .locator('text=/user not found|email not found|invalid email|error/i')
  .or(this.page.locator('#error-message'))
  .or(this.page.locator('.alert-danger'))
  .or(this.page.locator('[role="alert"]'))
  .first();
  }

  async open(): Promise<void> {
    const env = process.env.ENVIRONMENT ?? 'alpha';
    await this.page.goto(`https://${env}.sociala.online/auth/login`, {
      waitUntil: 'domcontentloaded',
    });
    await this.expectOpened();
  }

  async expectOpened(): Promise<void> {
  await expect(this.page.getByText(/log in/i)).toBeVisible({ timeout: 10_000 });
  await expect(this.emailInput).toBeVisible({ timeout: 10_000 });
  await expect(this.passwordInput).toBeVisible({ timeout: 10_000 });
}

  async setRememberMe(checked: boolean): Promise<void> {
    if (await this.rememberMeCheckbox.isVisible()) {
      if (checked) await this.rememberMeCheckbox.check();
      else await this.rememberMeCheckbox.uncheck();
    }
  }

  async fillCredentials(email: string, password: string): Promise<void> {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
  }

  async submit(): Promise<void> {
    await expect(this.submitButton).toBeEnabled();
    await this.submitButton.click();
  }

  async login(email: string, password: string, rememberMe = true): Promise<void> {
    await this.expectOpened();
    await this.setRememberMe(rememberMe);
    await this.fillCredentials(email, password);
    await this.submit();
  }

  async expectLoginError(timeoutMs = 10_000): Promise<void> {
    await expect(this.errorMessage).toBeVisible({ timeout: timeoutMs });
  }

  async logout(): Promise<void> {
  const env = process.env.ENVIRONMENT ?? 'alpha';

  // Открываем профиль в стабильном контексте
  const hrefWithDk = await this.page.locator('a[href*="?dk="]').first().getAttribute('href');
  const dk = hrefWithDk
    ? new URL(hrefWithDk, `https://${env}.sociala.online`).searchParams.get('dk')
    : null;

  const profileUrl = dk
    ? `https://${env}.sociala.online/user/profile?dk=${dk}`
    : `https://${env}.sociala.online/user/profile`;

  await this.page.goto(profileUrl, { waitUntil: 'domcontentloaded' });

  // В вашем DOM logout — часто текстовый item
  const logoutAction = this.page
    .getByTestId('logout-button')
    .or(this.page.getByRole('button', { name: /log out/i }))
    .or(this.page.getByText(/^Log Out$/i))
    .first();

  await expect(logoutAction).toBeVisible({ timeout: 15_000 });
  await logoutAction.click();

  const confirm = this.page
    .getByTestId('confirm-logout-button')
    .or(this.page.getByRole('button', { name: /^Yes$/i }))
    .first();

  if (await confirm.isVisible({ timeout: 3000 }).catch(() => false)) {
    await expect(confirm).toBeEnabled({ timeout: 5000 });
    await confirm.click();
  }

  // Каноничная проверка: реально вышли
  await expect.poll(() => this.page.url(), { timeout: 15_000 })
    .toMatch(/\/auth\/login(?:\?|$)|\/\??(?:dk=.*)?$/);

  // Если остались на home, проверяем login-форму через явный переход
  if (!/\/auth\/login/.test(this.page.url())) {
    await this.page.goto(`https://${env}.sociala.online/auth/login`, { waitUntil: 'domcontentloaded' });
  }

  await expect(
    this.page.locator('[data-testid="email"], #login_email, input[name="email"], input[type="email"]').first()
  ).toBeVisible({ timeout: 10_000 });
}

  async openRecovery(): Promise<void> {
    await expect(this.forgotPasswordLink).toBeVisible({ timeout: 10_000 });
    await this.forgotPasswordLink.click();
  }

  async requestPasswordReset(email: string): Promise<void> {
await expect(this.recoveryEmailInput).toBeVisible({ timeout: 10_000 });
    await this.recoveryEmailInput.fill(email);
    await expect(this.recoverySubmitButton).toBeEnabled();
    await this.recoverySubmitButton.click();
  }
}
