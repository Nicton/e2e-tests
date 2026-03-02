import { Browser, BrowserContext, expect, Page } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { CompleteRegistrationPage } from '../pages/CompleteRegistrationPage';
import { FeedCustomizeModal } from '../pages/components/modals/FeedCustomizeModal';
import { MailpitService } from '../utils/mailpitService';
import { SideMenu } from '../pages/components/SideMenu';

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
      }).catch(() => { });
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

  const firstName = 'Test';
  const lastName = 'Auto';
  const password = `Qwerty!23456`;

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
  }).catch(() => { });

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
  }).catch(() => { });

  // Step 4: verify code-wait screen is visible before Mailpit
  const codeScreenTitle = page.getByText(/we[’\']?ve sent you a code|enter verification code/i).first();
  const emailOnCodeScreen = page.getByText(new RegExp(effectiveEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')).first();
  const codeInputs = page.locator('input[name*="code"], input[autocomplete="one-time-code"], input[inputmode="numeric"], input[type="tel"]');

  await expect(codeScreenTitle).toBeVisible({ timeout: 10_000 });
  await expect(emailOnCodeScreen).toBeVisible({ timeout: 10_000 });

  await page.screenshot({
    path: `openclaw-test-runs/signup-${Date.now()}-code-screen.png`,
    fullPage: true,
  }).catch(() => { });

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
    log('Signup: entering 6-digit code split across inputs 0..5: ' + code);

    const splitInputs = await page.locator('input.verification-code-input');

    for (let i = 0; i < 6; i++) {
      await splitInputs.nth(i).fill(code[i]);
      await page.waitForTimeout(300);
    }

    const verifyButton = page.getByRole('button', { name: /verify|continue|next|confirm/i }).first();
    if (await verifyButton.isVisible().catch(() => false)) await verifyButton.click();
  } else if (authLink) {
    log('Signup: code not found, opening auth link from email');
    await page.goto(authLink, { waitUntil: 'domcontentloaded' });

    const continueButton = page.getByRole('button', { name: /continue|next|verify|confirm|log in|zaloguj/i }).first();
    if (await continueButton.isVisible().catch(() => false)) {
      log('Signup: clicking continue/verify after auth link');
      await continueButton.click().catch(() => { });
    }
  } else {
    throw new Error(`Signup email for ${effectiveEmail} does not contain auth link or 6-digit code`);
  }

  // In some runs app asks to authenticate again after code verification.
  const loginEmailInput = page.locator('#login_email, input[name="email"]').first();
  const loginPasswordInput = page.locator('#login_password, input[name="password"], input[type="password"]').first();
  if (await loginEmailInput.isVisible().catch(() => false)) {
    log('Signup: login form appeared after code, filling credentials');
    await loginEmailInput.fill(effectiveEmail);
    await loginPasswordInput.fill(password);
    await page.getByRole('button', { name: /log in|sign in|next|continue/i }).first().click();
  }

  const signupSuccessContinue = page.locator('.auth-form__submit-btn');
  await signupSuccessContinue.isVisible({ timeout: 5_000 })
    log('Signup: signup success modal visible, clicking Continue');
    await signupSuccessContinue.click({ timeout: 1_000 });
  

  await page.waitForTimeout(1000);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);
  var sideMenu = new SideMenu(page);
  await sideMenu.closeSidebar();

  const feedCustomizeModal = new FeedCustomizeModal(page);
  await feedCustomizeModal.isVisible(10_000);
  log('Signup: FeedCustomizeModal visible, choosing interests');
  await feedCustomizeModal.chooseThreeAndSave(['Literature', 'Technology & Science', 'Music']);


  await page.screenshot({
    path: `openclaw-test-runs/signup-${Date.now()}-after-code-submit.png`,
    fullPage: true,
  }).catch(() => { });

  // hard auth check: wallet page must be accessible; if redirected to auth, login again.
  const walletUrl = `${url.origin}/wallet`;
  let authenticated = false;

  for (let attempt = 1; attempt <= 3 && !authenticated; attempt++) {
    log(`Signup: auth check via wallet ${walletUrl} (attempt ${attempt})`);
    await page.goto(walletUrl, { waitUntil: 'domcontentloaded' });

    const onAuth = /\/auth(\/|$)/i.test(page.url());
    if (!onAuth) {
      authenticated = true;
      break;
    }

    log('Signup: redirected to auth, performing login with registered credentials');
    const emailInput = page.locator('#login_email, input[name="email"]').first();
    const passwordInput = page.locator('#login_password, input[name="password"], input[type="password"]').first();

    if (await emailInput.isVisible().catch(() => false)) {
      await emailInput.fill(effectiveEmail);
      await passwordInput.fill(password);
      await page.getByRole('button', { name: /log in|sign in|next|continue/i }).first().click();
    } else if (authLink) {
      await page.goto(authLink, { waitUntil: 'domcontentloaded' });
      const continueButton = page.getByRole('button', { name: /continue|next|verify|confirm|log in|zaloguj/i }).first();
      if (await continueButton.isVisible().catch(() => false)) {
        await continueButton.click();
      }
    }

    await page.waitForTimeout(1200);

    const successContinue = page.getByTestId('signup-success-continue-button').first();
    if (await successContinue.isVisible().catch(() => false)) {
      await successContinue.click();
    }

    const feedModal = new FeedCustomizeModal(page);
    if (await feedModal.isVisible(3000)) {
      await feedModal.chooseThreeAndSave(['Literature', 'Technology & Science', 'Music']);
    }
  }

  expect(authenticated).toBeTruthy();
  log('Signup: completed successfully');
  return { email: effectiveEmail, context, page };
}
