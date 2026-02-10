import { expect, Locator, Page } from "@playwright/test";

export class CompleteRegistrationPage {
  readonly page: Page;

  // Root
  readonly root: Locator;
  readonly title: Locator;

  // Form
  readonly form: Locator;
  readonly recaptcha: Locator;

  // Name
  readonly firstName: Locator;
  readonly lastName: Locator;

  // Errors
  readonly firstNameError: Locator;
  readonly lastNameError: Locator;
  readonly passwordError: Locator;

  // Passwords + toggles
  readonly password: Locator;
  readonly confirmPassword: Locator;
  readonly togglePassword: Locator;
  readonly toggleConfirmPassword: Locator;

  // Password requirements
  readonly reqLatinLetters: Locator;
  readonly reqMinLength: Locator;
  readonly reqUppercase: Locator;
  readonly reqLowercase: Locator;
  readonly reqNumber: Locator;
  readonly reqSpecialChar: Locator;

  // Buttons
  readonly backBtn: Locator;
  readonly nextBtn: Locator;

  constructor(page: Page) {
    this.page = page;

    this.root = page.locator(".auth-form.form-wide");
    this.title = this.root.locator(".auth-form__title");

    this.form = page.locator("form#complete_registration_form");
    this.recaptcha = this.form.locator('input[type="hidden"][name="g-recaptcha-response"]');

    this.firstName = page.locator("#complete_registration_first_name");
    this.lastName = page.locator("#complete_registration_last_name");

    this.firstNameError = page.locator("#first_name_error");
    this.lastNameError = page.locator("#last_name_error");
    this.passwordError = page.locator("#password_error");

    this.password = page.locator("#complete_registration_password");
    this.confirmPassword = page.locator("#complete_registration_confirm_password");
    this.togglePassword = page.locator("#toggle_password");
    this.toggleConfirmPassword = page.locator("#toggle_confirm_password");

    this.reqLatinLetters = page.locator("#latinLetters");
    this.reqMinLength = page.locator("#minLength");
    this.reqUppercase = page.locator("#uppercase");
    this.reqLowercase = page.locator("#lowercase");
    this.reqNumber = page.locator("#number");
    this.reqSpecialChar = page.locator("#specialChar");

    this.backBtn = page.locator('a.auth-form__back-btn[href="/auth/register"]');
    this.nextBtn = page.locator('button.auth-form__submit-btn[type="submit"]');
  }

  async waitForLoaded() {
    await expect(this.root).toBeVisible();
    await expect(this.title).toHaveText("Sign Up");
    await expect(this.form).toBeVisible();
  }

  async fillFirstName(value: string) {
    await this.firstName.fill(value);
  }

  async fillLastName(value: string) {
    await this.lastName.fill(value);
  }

  async fillPassword(value: string) {
    await this.password.fill(value);
  }

  async fillConfirmPassword(value: string) {
    await this.confirmPassword.fill(value);
  }

  async fillNameAndPassword(data: {
    firstName: string;
    lastName: string;
    password: string;
    confirmPassword?: string;
  }) {
    await this.fillFirstName(data.firstName);
    await this.fillLastName(data.lastName);
    await this.fillPassword(data.password);
    await this.fillConfirmPassword(data.confirmPassword ?? data.password);
  }

  async togglePasswordVisibility() {
    await this.togglePassword.click();
  }

  async toggleConfirmPasswordVisibility() {
    await this.toggleConfirmPassword.click();
  }

  async expectNextDisabled() {
    await expect(this.nextBtn).toBeDisabled();
    await expect(this.nextBtn).toHaveClass(/disabled/);
  }

  async expectNextEnabled() {
    await expect(this.nextBtn).toBeEnabled();
    await expect(this.nextBtn).not.toHaveClass(/disabled/);
  }

  async clickNext() {
    await this.expectNextEnabled();
    await this.nextBtn.click();
  }

  async clickBack() {
    await this.backBtn.click();
  }

  async expectFirstNameError(text?: string) {
    await expect(this.firstNameError).toBeVisible();
    if (text) await expect(this.firstNameError).toHaveText(text);
  }

  async expectLastNameError(text?: string) {
    await expect(this.lastNameError).toBeVisible();
    if (text) await expect(this.lastNameError).toHaveText(text);
  }

  async expectPasswordsDontMatchError() {
    await expect(this.passwordError).toBeVisible();
    await expect(this.passwordError).toHaveText("Passwords donʼt match");
  }

  /**
   * Требования пароля: по верстке признак выполнения — класс "success" у li.requirement
   */
  async expectRequirement(locator: Locator, isSuccess: boolean) {
    if (isSuccess) {
      await expect(locator).toHaveClass(/success/);
    } else {
      await expect(locator).not.toHaveClass(/success/);
    }
  }

  async expectAllPasswordRequirementsSuccess() {
    await this.expectRequirement(this.reqLatinLetters, true);
    await this.expectRequirement(this.reqMinLength, true);
    await this.expectRequirement(this.reqUppercase, true);
    await this.expectRequirement(this.reqLowercase, true);
    await this.expectRequirement(this.reqNumber, true);
    await this.expectRequirement(this.reqSpecialChar, true);
  }
}
