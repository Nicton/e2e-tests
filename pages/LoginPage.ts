import type { Locator, Page } from '@playwright/test';
import { expect } from '@playwright/test';

export class LoginPage {
  readonly title: Locator;

  readonly emailInput: Locator;
  readonly passwordInput: Locator;

  readonly rememberMeCheckbox: Locator;
  readonly rememberMeLabel: Locator;
  readonly acceptTermsCheckbox: Locator;

  readonly forgotPasswordLink: Locator;
  readonly submitButton: Locator;

  readonly googleOauthLink: Locator;
  readonly signUpLink: Locator;

  readonly errorMessage: Locator;
  readonly page: Page

  constructor(page: Page) {
    this.page = page;
    this.title = page.locator('[data-testid="login-title"], .auth-form__title').filter({ hasText: 'Log In' });

    this.emailInput = page.locator('[data-testid="login-email"], #login_email');
    this.passwordInput = page.locator('[data-testid="login-password"], #login_password');

    this.rememberMeCheckbox = page.locator('[data-testid="remember-me"], #remember_me');
    this.rememberMeLabel = page.locator('label[for="remember_me"]');
    this.acceptTermsCheckbox = page.locator('[name="accept_terms_and_privacy"]');

    this.forgotPasswordLink = page.getByTestId('forgotPassword');
    this.submitButton = page.getByRole('button', { name: /^Next$/ });

    this.googleOauthLink = page.locator('a[href^="/auth/login/google"]').first();
    this.signUpLink = page.locator('a[href="/auth/register"]').first();

    this.errorMessage = page.locator('#error-message');
  }

  async open(): Promise<void> {
    // Если baseURL настроен, лучше так:
    await this.page.goto(`https://${process.env.ENVIRONMENT}.sociala.online/auth/login`, { waitUntil: 'domcontentloaded' });
    await this.expectOpened();
  }

  async expectOpened(): Promise<void> {
    await this.title.waitFor({ state: 'visible', timeout: 5_000 });
    await expect.soft(this.title).toBeVisible();
    await expect.soft(this.emailInput).toBeVisible();
    await expect.soft(this.passwordInput).toBeVisible();
    await expect.soft(this.submitButton).toBeVisible();
  }

  async fillCredentials(email: string, password: string): Promise<void> {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
  }

  async setRememberMe(checked: boolean): Promise<void> {
    await expect.soft(this.rememberMeCheckbox).toBeVisible();
    if (checked) {
      await this.rememberMeCheckbox.check();
    } else {
      await this.rememberMeCheckbox.uncheck();
    }
  }

  async submit(): Promise<void> {
    await expect.soft(this.submitButton).toBeEnabled();
    await this.submitButton.click();
  }

  async login(email: string, password: string, rememberMe = true): Promise<void> {
    await this.expectOpened();
    await this.setRememberMe(rememberMe);
    await this.fillCredentials(email, password);
    await this.submit();
    await this.page.waitForLoadState('networkidle');
  }

  async signup(email: string): Promise<void> {
    await this.acceptTermsCheckbox.click();
    await this.emailInput.fill(email);
    await this.submit();
  }

  async expectErrorVisible(timeoutMs = 10_000): Promise<void> {
    await expect.soft(this.errorMessage).toBeVisible({ timeout: timeoutMs });
  }
}
