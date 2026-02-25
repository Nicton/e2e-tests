// Example usage in Playwright tests:
//
// import { test, expect } from '@playwright/test';
// import { MailpitPlaywright, MailpitService } from '../utils/mailpitService';
//
// test('get auth code from mail', async () => {
//   const mailpit = new MailpitService({
//     baseUrl: 'http://65.108.33.53:8025',
//   });
//   const mp = new MailpitPlaywright(mailpit);
//
//   const code = await mp.getAuthCode6({
//     environment: 'alpha',
//     to: 'user@example.com',
//     headerContains: 'X-Correlation-ID',
//     timeoutMs: 90_000,
//   });
//
//   expect(code).toMatch(/^\d{6}$/);
// });
//
// test('get reset password link + attachments', async () => {
//   const mailpit = new MailpitService();
//
//   const mail = await mailpit.waitForLatestMessage({
//     environment: 'delta',
//     to: 'user@example.com',
//     subjectIncludes: 'password',
//     timeoutMs: 90_000,
//   });
//
//   const resetUrl = mailpit.extractResetPasswordUrl(`${mail.text}\n${mail.html}`);
//   expect(resetUrl).toBeTruthy();
//
//   for (const att of mail.attachments) {
//     const contentBase64 = await mailpit.downloadAttachment(mail.message.ID, att.PartID, { as: 'base64' });
//     expect(contentBase64).toBeTruthy();
//   }
// });

export {};
