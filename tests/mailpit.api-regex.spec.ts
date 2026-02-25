import { test, expect } from '@playwright/test';
import { MailpitService } from '../utils/mailpitService';

/**
 * Base API checks for Mailpit parsing via regex.
 *
 * Required envs for local run:
 * - MAILPIT_BASE_URL (defaulted in .env)
 * - MAILPIT_TEST_EMAIL (recipient mailbox to scan)
 */

test.describe('Mailpit API regex extraction', () => {
  test('extract latest verification code (6 digits) from signup mail', async () => {
    const targetEmail = (process.env.MAILPIT_TEST_EMAIL ?? '').trim();
    test.skip(!targetEmail, 'Set MAILPIT_TEST_EMAIL in .env to run this test locally');

    const mailpit = new MailpitService();

    const mail = await mailpit.waitForLatestMessage({
      to: targetEmail,
      environment: (process.env.ENVIRONMENT ?? 'delta').toLowerCase(),
      // From provided template: "Verification Code: 175004"
      // We do not hardcode exact subject, only key text.
      headerContains: 'Content-Type',
      timeoutMs: 90_000,
      pollIntervalMs: 1_500,
      listLimit: 200,
    });

    const content = `${mail.text}\n${mail.html}`;
    const code =
      mailpit.extractByRegex(content, /Verification\s*Code\s*:?\s*(\d{6})/i) ??
      mailpit.extractAuthCode6(content);

    expect(code, 'Expected 6-digit verification code').toBeTruthy();
    expect(code!).toMatch(/^\d{6}$/);
  });

  test('extract reset password URL with reset_token', async () => {
    const targetEmail = (process.env.MAILPIT_TEST_EMAIL ?? '').trim();
    test.skip(!targetEmail, 'Set MAILPIT_TEST_EMAIL in .env to run this test locally');

    const mailpit = new MailpitService();

    const mail = await mailpit.waitForLatestMessage({
      to: targetEmail,
      environment: (process.env.ENVIRONMENT ?? 'delta').toLowerCase(),
      // Password-reset template contains reset token URL
      subjectIncludes: 'reset',
      timeoutMs: 90_000,
      pollIntervalMs: 1_500,
      listLimit: 200,
    });

    const content = `${mail.text}\n${mail.html}`;

    const resetUrl =
      mailpit.extractByRegex(content, /(https?:\/\/[^\s"'<>]*\?reset_token=[^\s"'<>]+)/i) ??
      mailpit.extractByRegex(content, /(https?:\/\/[^\s"'<>]*[?&]reset_token=[^\s"'<>]+)/i) ??
      mailpit.extractResetPasswordUrl(content);

    expect(resetUrl, 'Expected password reset URL').toBeTruthy();
    expect(resetUrl!).toContain('reset_token=');
  });
});
