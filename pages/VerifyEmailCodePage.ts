import { expect, Locator, Page } from "@playwright/test";

export class VerifyEmailCodePage {
  readonly page: Page;

  // Root / layout
  readonly root: Locator;
  readonly card: Locator;
  readonly title: Locator;

  // Form
  readonly form: Locator;
  readonly recaptcha: Locator;

  // Copy blocks
  readonly description: Locator;
  readonly emailLink: Locator;
  readonly hintLabel: Locator;

  // Verification code inputs
  readonly codeContainer: Locator;
  readonly codeInputs: Locator; // all 6
  readonly codeInputAt: (index: number) => Locator;

  // Error
  readonly errorMessage: Locator;

  // Info blocks / helper links
  readonly spamInfoBlock: Locator;
  readonly resendBlock: Locator;
  readonly resendItLink: Locator;
  readonly useDifferentEmailLink: Locator;

  // Buttons
  readonly backBtn: Locator;
  readonly nextBtn: Locator;

  constructor(page: Page) {
    this.page = page;

    this.root = page.locator(".personal-room__form");
    this.card = page.locator(".auth-form.form-wide");
    this.title = this.card.locator(".auth-form__title");

    this.form = page.locator("form#verify_email_form");
    this.recaptcha = this.form.locator('input[type="hidden"][name="g-recaptcha-response"]');

    this.description = this.form.locator(".auth-form__text-description.bold").first();
    this.emailLink = this.form.locator(".auth-form__email-link--wrapper .auth-form__email-link");
    this.hintLabel = this.form.locator(".auth-form__hint.auth-form__input-label");

    this.codeContainer = this.form.locator(".auth-form__verification-code");
    this.codeInputs = this.codeContainer.locator("input.verification-code-input");
    this.codeInputAt = (index: number) => this.codeInputs.nth(index);

    this.errorMessage = this.form.locator(".error-message.text-center");

    this.spamInfoBlock = this.form.locator(".auth-form__info-block");
    this.resendBlock = this.form.locator(".auth-form__group.text-center.my-32");
    this.resendItLink = this.form.locator('a.auth-form__resent-email--link[href="/auth/resend_email"]').first();
    this.useDifferentEmailLink = this.form.locator('a.auth-form__resent-email--link[href="/auth/resend_email"]').nth(1);

    this.backBtn = this.form.locator('a.auth-form__back-btn[href="/auth/complete_registration"]');
    this.nextBtn = this.form.locator('button.auth-form__submit-btn[type="submit"]');
  }

  async waitForLoaded() {
    await expect(this.root).toBeVisible();
    await expect(this.card).toBeVisible();
    await expect(this.title).toHaveText("We’ve sent you a code");
    await expect(this.form).toBeVisible();
    await expect(this.codeInputs).toHaveCount(6);
  }

  async expectEmail(expected: string) {
    await expect(this.emailLink).toHaveText(expected);
  }

  async expectNextDisabled() {
    await expect(this.nextBtn).toBeDisabled();
    await expect(this.nextBtn).toHaveClass(/disabled/);
  }

  async expectNextEnabled() {
    await expect(this.nextBtn).toBeEnabled();
    await expect(this.nextBtn).not.toHaveClass(/disabled/);
  }

  /**
   * Заполняет 6-значный код (строка/число), раскидывая по инпутам по 1 символу.
   * Важно: inputs имеют maxlength=1 и type=tel, поэтому вставляем строго цифры.
   */
  async fillCode(code: string | number) {
    const value = String(code).replace(/\D/g, "");
    if (value.length !== 6) {
      throw new Error(`Verification code must be 6 digits, got "${code}" -> "${value}"`);
    }

    // На практике часто работает ввод сразу в первый инпут с автопереходом.
    // Но надёжнее — проставить по одному.
    for (let i = 0; i < 6; i++) {
      const digit = value[i];
      const input = this.codeInputAt(i);
      await input.click();
      await input.fill(""); // очистка на случай повторного ввода
      await input.type(digit);
      await expect(input).toHaveValue(digit);
    }
  }

  /**
   * Альтернатива: если реализация поддерживает paste 6 цифр в первый инпут
   * и автодистрибуцию по остальным.
   */
  async pasteCodeToFirstInput(code: string | number) {
    const value = String(code).replace(/\D/g, "");
    if (value.length !== 6) {
      throw new Error(`Verification code must be 6 digits, got "${code}" -> "${value}"`);
    }
    await this.codeInputAt(0).click();
    await this.codeInputAt(0).fill("");
    await this.codeInputAt(0).pressSequentially(value);
  }

  async clickNext() {
    await this.expectNextEnabled();
    await this.nextBtn.click();
  }

  async clickBack() {
    await this.backBtn.click();
  }

  async clickResendIt() {
    await this.resendItLink.click();
  }

  async clickUseDifferentEmail() {
    await this.useDifferentEmailLink.click();
  }

  async expectErrorVisible(text?: string) {
    await expect(this.errorMessage).toBeVisible();
    if (text) await expect(this.errorMessage).toContainText(text);
  }

  async expectNoError() {
    // В верстке error-message скрывается через display:none
    await expect(this.errorMessage).toBeHidden();
  }

  /**
   * Утилита: собрать введённый код из инпутов (для ассершенов/дебага).
   */
  async readCode(): Promise<string> {
    const values = await this.codeInputs.evaluateAll((els) =>
      els.map((e) => (e as HTMLInputElement).value || "")
    );
    return values.join("");
  }
}
