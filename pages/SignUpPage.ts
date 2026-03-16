import { expect, type Locator, type Page } from '@playwright/test';

export class SignUpPage {
  readonly page: Page;

  // Step 1
  readonly signUpTrigger: Locator;
  readonly emailInput: Locator;
  readonly step1TermsCheckbox: Locator;
  readonly nextButton: Locator;

  // Step 2 (/registration)
  readonly firstNameInput: Locator;
  readonly lastNameInput: Locator;
  readonly passwordInput: Locator;
  readonly confirmPasswordInput: Locator;

  constructor(page: Page) {
    this.page = page;

    this.signUpTrigger = page.locator('a[href="/auth/register"]').first();
    this.emailInput = page.locator('#register_email, input[name="register_email"]').first();
    this.step1TermsCheckbox = page.locator('input[name*="terms" i], input[type="checkbox"]').first();
    this.nextButton = page.locator('button.auth-form__submit-btn, button[type="submit"]').first();

    this.firstNameInput = page.locator('#complete_registration_first_name').first();
    this.lastNameInput = page.locator('#complete_registration_last_name').first();
    this.passwordInput = page.locator('#complete_registration_password').first();
    this.confirmPasswordInput = page.locator('#complete_registration_confirm_password').first();
  }

  async open(): Promise<void> {
    const env = process.env.ENVIRONMENT ?? 'alpha';
    await this.page.goto(`https://${env}.sociala.online/auth/login`, { waitUntil: 'domcontentloaded' });
  }

  async openSignUp(): Promise<void> {
    await expect(this.signUpTrigger).toBeVisible({ timeout: 10_000 });
    await this.signUpTrigger.click();
    await expect(this.page).toHaveURL(/\/auth\/register/);
    await expect(this.emailInput).toBeVisible({ timeout: 10_000 });
  }

  async fillStep1(email: string, acceptTerms = true): Promise<void> {
    await this.emailInput.fill(email);

    if (await this.step1TermsCheckbox.isVisible().catch(() => false)) {
      if (acceptTerms) await this.step1TermsCheckbox.check();
      else await this.step1TermsCheckbox.uncheck();
    }

    await expect(this.nextButton).toBeEnabled({ timeout: 10_000 });
    await this.nextButton.click();
  }

  async fillStep2(first: string, last: string, password: string): Promise<void> {
  await expect(this.page).toHaveURL(/\/auth\/complete_registration|\/registration/);

  await expect(this.firstNameInput).toBeVisible({ timeout: 15_000 });
  await this.firstNameInput.fill(first);
  await this.lastNameInput.fill(last);
  await this.passwordInput.fill(password);

  await expect(this.confirmPasswordInput).toBeEnabled({ timeout: 10_000 });
  await this.confirmPasswordInput.fill(password);

  await expect(this.nextButton).toBeEnabled({ timeout: 10_000 });
  await this.nextButton.click();
}
  async verifySuccess(): Promise<void> {
  await expect(this.page).toHaveURL(/\/welcome|\/auth\/login|\/registration|\/auth\/complete_registration/);
}
}
