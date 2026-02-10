import type { Page, Locator } from '@playwright/test';
import { expect } from '@playwright/test';
import { fieldByLabelOrName } from '../utils/selectors';

export class SignUpPage {
  readonly page: Page;

  readonly submitButton: Locator;

  constructor(page: Page) {
    this.page = page;

    this.submitButton = page.getByText('Next');
  }

  async assertOpened(): Promise<void> {
    await expect.soft(this.submitButton).toBeVisible();
  }

  async fill(): Promise<void> {
    const email = await fieldByLabelOrName(this.page, {
      label: /email/i,
      name: 'email',
      type: 'email',
      placeholder: /email/i
    });
    await email.fill(process.env.CREATOR_E2E_EMAIL!);

    // Password
    const password = await fieldByLabelOrName(this.page, {
      label: /password/i,
      name: 'password',
      type: 'password',
      placeholder: /password/i
    });
    await password.fill(process.env.TEST_PASSWORD!);

    const confirmCandidates = [
      { label: /confirm/i, name: 'confirmPassword' },
      { label: /repeat/i, name: 'repeatPassword' }
    ];

    for (const c of confirmCandidates) {
      try {
        const confirm = await fieldByLabelOrName(this.page, {
          label: c.label,
          name: c.name,
          type: 'password',
          placeholder: /confirm|repeat/i
        });
        await confirm.fill(process.env.TEST_PASSWORD!);
        break;
      } catch {
        // нет поля — нормально, идём дальше
      }
    }

    const termsCheckbox = this.page
      .getByRole('checkbox', { name: /terms|privacy|agree|accept/i })
      .or(this.page.locator('input[type="checkbox"][name*="terms" i], input[type="checkbox"][id*="terms" i]'));

    if ((await termsCheckbox.count()) > 0) {
      const cb = termsCheckbox.first();
      if (!(await cb.isChecked())) {
        await cb.check({ force: true });
      }
    }
  }

  async submit(): Promise<void> {
    await expect.soft(this.submitButton).toBeEnabled();
    await this.submitButton.click();
    await this.page.waitForTimeout(10_000);
  }
}
