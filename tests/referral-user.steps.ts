import { Browser, BrowserContext, expect, Page } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { CompleteRegistrationPage } from '../pages/CompleteRegistrationPage';
import { FeedCustomizeModal } from '../pages/components/modals/FeedCustomizeModal';
import { MailpitService } from '../utils/mailpitService';

export type ReferralActor = {
  email: string;
  context: BrowserContext;
  page: Page;
};

export async function registerReferralUserFromLink(
  browser: Browser,
  referralLink: string,
  email: string,
  log: (step: string) => void,
  mailpit = new MailpitService(),
): Promise<ReferralActor> {
  log('Signup: creating anon context');
  const context = await browser.newContext(); // start as anonymous (no storageState)
  const page = await context.newPage();

  const loginPage = new LoginPage(page);
  const url = new URL(referralLink);
  const registerUrl = `${url.origin}/auth/register${url.search}`;

  log(`Signup: goto register ${registerUrl}`);
  await page.goto(registerUrl, { waitUntil: 'domcontentloaded' });

  let effectiveEmail = email.startsWith('test') ? email : `test${String(Math.floor(Math.random() * 10_000)).padStart(4, '0')}@${email.split('@')[1] ?? 'gmail.com'}`;
  const makeRetryEmail = (baseEmail: string): string => {
    const [, domain] = baseEmail.split('@');
    const digits = String(Math.floor(Math.random() * 10_000)).padStart(4, '0');
    return `test${digits}@${domain ?? 'gmail.com'}`;
  };

  const invalidEmailError = page.getByText(/invalid\s*email/i).first();

  for (let attempt = 1; attempt <= 10; attempt++) {
    log(`Signup: submit email ${effectiveEmail} (attempt ${attempt}/10)`);
    await page.goto(registerUrl, { waitUntil: 'domcontentloaded' });

    await expect(loginPage.registerEmailInput).toBeVisible({ timeout: 10_000 });
    await loginPage.registerEmailInput.fill(effectiveEmail);
    await expect(loginPage.registerEmailInput).toHaveValue(effectiveEmail);
    await expect(loginPage.acceptTermsCheckbox).toBeVisible({ timeout: 10_000 });
    await loginPage.acceptTermsCheckbox.check();
    await expect(loginPage.acceptTermsCheckbox).toBeChecked();
    await loginPage.submit();

    // give UI chance to render validation/confirmation state
    await page.waitForTimeout(1200);
    const hasInvalidEmail = await invalidEmailError.isVisible().catch(() => false);

    if (!hasInvalidEmail) {
      log('Signup: invalid email not shown, email accepted');
      await page.screenshot({
        path: `openclaw-test-runs/signup-${Date.now()}-after-email-accepted.png`,
        fullPage: true,
      }).catch(() => {});
      break;
    }

    log(`Signup: invalid email detected for ${effectiveEmail}`);
    if (attempt === 10) {
      throw new Error(`Signup failed: Invalid email after 10 attempts (last=${effectiveEmail})`);
    }

    effectiveEmail = makeRetryEmail(effectiveEmail);
  }

  // Step 3: fill first/last name + password twice
  const completeRegistrationPage = new CompleteRegistrationPage(page);
  await completeRegistrationPage.waitForLoaded();

  const suffix = String(Math.floor(Math.random() * 10_000)).padStart(4, '0');
  const firstName = 'Test';
  const lastName = 'Auto';
  const password = `Qa!${suffix}zZ9`;

  log(`Signup: fill complete registration form (${firstName} ${lastName})`);
  await completeRegistrationPage.fillNameAndPassword({
    firstName,
    lastName,
    password,
    confirmPassword: password,
  });

  await expect(completeRegistrationPage.firstName).toHaveValue(firstName);
  await expect(completeRegistrationPage.lastName).toHaveValue(lastName);
  await expect(completeRegistrationPage.password).toHaveValue(password);
  await expect(completeRegistrationPage.confirmPassword).toHaveValue(password);

  await page.screenshot({
    path: `openclaw-test-runs/signup-${Date.now()}-form-filled.png`,
    fullPage: true,
  }).catch(() => {});

  await completeRegistrationPage.clickNext();

  // Sometimes first click does not transition; retry once more.
  await page.waitForTimeout(700);
  const stillOnCompleteRegistration = await completeRegistrationPage.form.isVisible().catch(() => false);
  if (stillOnCompleteRegistration) {
    log('Signup: Next did not transition, clicking Next second time');
    await completeRegistrationPage.nextBtn.click({ timeout: 10_000, force: true });
  }

  await page.screenshot({
    path: `openclaw-test-runs/signup-${Date.now()}-after-next.png`,
    fullPage: true,
  }).catch(() => {});

  // Step 4: verify code-wait screen is visible before Mailpit
  const codeScreenTitle = page.getByText(/we[’\']?ve sent you a code|enter verification code/i).first();
  const emailOnCodeScreen = page.getByText(new RegExp(effectiveEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')).first();
  const codeInputs = page.locator('input[name*="code"], input[autocomplete="one-time-code"], input[inputmode="numeric"], input[type="tel"]');

  await expect(codeScreenTitle).toBeVisible({ timeout: 10_000 });
  await expect(emailOnCodeScreen).toBeVisible({ timeout: 10_000 });

  await page.screenshot({
    path: `openclaw-test-runs/signup-${Date.now()}-code-screen.png`,
    fullPage: true,
  }).catch(() => {});

  // Step 5: fetch email code from Mailpit and enter it
  log(`Signup: waiting for mailpit message for ${effectiveEmail}`);
  const mail = await mailpit.waitForLatestMessage({
    to: effectiveEmail,
    timeoutMs: 30_000,
    pollIntervalMs: 3_000,
  });
  log(`Signup: mail captured subject="${mail.summary.Subject ?? ''}"`);

  const combined = `${mail.text}\n${mail.html}`;
  const code = mailpit.extractAuthCode6(combined);
  const authLink =
    mailpit.extractByRegex(combined, /(https?:\/\/[^\s"'<>]*\/auth[^\s"'<>]*)/, 1, 'i') ??
    mailpit.extractByRegex(combined, /(https?:\/\/[^\s"'<>]*sociala\.online[^\s"'<>]*)/, 1, 'i');

  if (code) {
    log('Signup: entering 6-digit code split across inputs 0..5');

    const splitInputs = page.locator('[name^="code-input-"]');
    const splitCount = await splitInputs.count();

    if (splitCount >= 6) {
      for (let i = 0; i < 6; i++) {
        await splitInputs.nth(i).click({ timeout: 10_000 });
        await splitInputs.nth(i).fill(code[i]);
      }
    } else {
      const firstCodeInput = codeInputs.first();
      await expect(firstCodeInput).toBeVisible({ timeout: 10_000 });
      await firstCodeInput.click({ timeout: 10_000 });
      await firstCodeInput.fill(code);
    }

    const verifyButton = page.getByRole('button', { name: /verify|continue|next|confirm/i }).first();
    if (await verifyButton.isVisible().catch(() => false)) await verifyButton.click();
  } else if (authLink) {
    log('Signup: code not found, opening auth link from email');
    await page.goto(authLink, { waitUntil: 'domcontentloaded' });

    const continueButton = page.getByRole('button', { name: /continue|next|verify|confirm|log in|zaloguj/i }).first();
    if (await continueButton.isVisible().catch(() => false)) {
      log('Signup: clicking continue/verify after auth link');
      await continueButton.click().catch(() => {});
    }
  } else {
    throw new Error(`Signup email for ${effectiveEmail} does not contain auth link or 6-digit code`);
  }

  const feedCustomizeModal = new FeedCustomizeModal(page);
  if (await feedCustomizeModal.isVisible(5_000)) {
    log('Signup: FeedCustomizeModal visible, choosing interests');
    await feedCustomizeModal.chooseThreeAndSave(['Literature', 'Technology & Science', 'Music']);
  }

  const signupSuccessContinue = page.getByTestId('signup-success-continue-button').first();
  if (await signupSuccessContinue.isVisible().catch(() => false)) {
    log('Signup: signup success modal visible, clicking Continue');
    await signupSuccessContinue.click({ timeout: 10_000 });
  }

  await page.screenshot({
    path: `openclaw-test-runs/signup-${Date.now()}-after-code-submit.png`,
    fullPage: true,
  }).catch(() => {});

  log('Signup: waiting to leave auth URL');
  await expect(page).not.toHaveURL(/\/auth(\/|$)/, { timeout: 20_000 });

  // hard auth check: wallet page must be accessible without auth redirect
  const walletUrl = `${url.origin}/wallet`;
  let authenticated = false;

  for (let attempt = 1; attempt <= 2 && !authenticated; attempt++) {
    log(`Signup: auth check via wallet ${walletUrl} (attempt ${attempt})`);
    await page.goto(walletUrl, { waitUntil: 'domcontentloaded' });

    try {
      await expect(page).not.toHaveURL(/\/auth(\/|$)/, { timeout: 15_000 });
      authenticated = true;
      break;
    } catch {
      if (!authLink || attempt === 2) break;
      log('Signup: still on auth, retrying auth link');
      await page.goto(authLink, { waitUntil: 'domcontentloaded' });
      const continueButton = page.getByRole('button', { name: /continue|next|verify|confirm|log in|zaloguj/i }).first();
      if (await continueButton.isVisible().catch(() => false)) {
        await continueButton.click().catch(() => {});
      }
    }
  }

  expect(authenticated).toBeTruthy();
  log('Signup: completed successfully');
  return { email: effectiveEmail, context, page };
}
