import { Browser, BrowserContext, expect, Page } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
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

  log(`Signup: submit email ${email}`);
  await loginPage.signup(email);

  log('Signup: waiting for latest mailpit message');
  const mail = await mailpit.waitForLatestMessage({ timeoutMs: 60_000, pollIntervalMs: 1_500 });
  log(`Signup: mail captured subject="${mail.summary.Subject ?? ''}"`);

  const combined = `${mail.text}\n${mail.html}`;
  const authLink =
    mailpit.extractByRegex(combined, /(https?:\/\/[^\s"'<>]*\/auth[^\s"'<>]*)/, 1, 'i') ??
    mailpit.extractByRegex(combined, /(https?:\/\/[^\s"'<>]*sociala\.online[^\s"'<>]*)/, 1, 'i');

  const code = mailpit.extractAuthCode6(combined);

  if (authLink) {
    log('Signup: opening auth link from email');
    await page.goto(authLink, { waitUntil: 'domcontentloaded' });
  } else if (code) {
    log('Signup: using 6-digit code flow');
    const codeInputs = page.locator('input[name*="code"], input[autocomplete="one-time-code"], input[inputmode="numeric"]');
    const count = await codeInputs.count();

    if (count >= 6) {
      for (let i = 0; i < 6; i++) await codeInputs.nth(i).fill(code[i]);
    } else if (count > 0) {
      await codeInputs.first().fill(code);
    }

    const verifyButton = page.getByRole('button', { name: /verify|continue|next|confirm/i }).first();
    if (await verifyButton.isVisible().catch(() => false)) await verifyButton.click();
  } else {
    throw new Error(`Signup email for ${email} does not contain auth link or 6-digit code`);
  }

  log('Signup: waiting to leave auth URL');
  await expect.soft(page).not.toHaveURL(/\/auth(\/|$)/, { timeout: 10_000 });
  log('Signup: completed successfully');

  return { email, context, page };
}
