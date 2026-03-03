import { expect, Locator, Page } from '@playwright/test';

export class ReferralsPage {
  readonly page: Page;

  readonly title: Locator;
  readonly copyLinkButton: Locator;
  readonly referralLinkInput: Locator;

  readonly invitedCard: Locator;
  readonly invitedValue: Locator;
  readonly earningsCard: Locator;
  readonly earningsValue: Locator;

  readonly noReferralsTitle: Locator;

  readonly summaryTab: Locator;
  readonly detailsTab: Locator;
  readonly detailsRows: Locator;
  readonly detailsBackLink: Locator;
  readonly detailsTitle: Locator;
  readonly detailsEarningsHeader: Locator;
  readonly detailsDateHeader: Locator;
  readonly detailsSourceHeader: Locator;
  readonly detailsEarnedHeader: Locator;

  constructor(page: Page) {
    this.page = page;

    this.title = page.getByText('Referrals summary', { exact: true }).first();

    this.copyLinkButton = page.getByTestId('copy-link-button').first();
    this.referralLinkInput = page.locator('div').filter({ hasText: /^https?:\/\//i }).first();

    this.invitedCard = page.locator('div.bg-white').filter({ hasText: /Referrals invited/i }).first();
    this.invitedValue = this.invitedCard.locator('div.font-bold').first();

    this.earningsCard = page.locator('div.bg-white').filter({ hasText: /Total referral earnings/i }).first();
    this.earningsValue = this.earningsCard.locator('div.font-bold').first();

    this.noReferralsTitle = page.getByText('No referrals yet', { exact: true }).first();

    this.summaryTab = page.getByRole('tab', { name: /summary/i }).first();
    this.detailsTab = page.getByRole('tab', { name: /details/i }).first();

    // Summary list rows: #1, #2, ... with details links
    this.detailsRows = page.locator('a[href*="/referrals/history?"]').locator('xpath=ancestor::div[contains(@class,"flex")][1]');

    // Details page
    this.detailsBackLink = page.locator('a[href*="/referrals?dk="]').first();
    this.detailsTitle = page.getByText(/Referral\s+#\d+/i).first();
    this.detailsEarningsHeader = page.getByText(/Earnings\s+\$[\d,.]+/i).first();
    this.detailsDateHeader = page.getByText(/^Date$/i).first();
    this.detailsSourceHeader = page.getByText(/Earning source/i).first();
    this.detailsEarnedHeader = page.getByText(/^Earned$/i).first();
  }

  async expectLoaded(): Promise<void> {
    await expect.soft(this.title).toBeVisible({ timeout: 15_000 });
    await expect.soft(this.copyLinkButton).toBeVisible({ timeout: 15_000 });
    await expect.soft(this.invitedCard).toBeVisible({ timeout: 15_000 });
    await expect.soft(this.earningsCard).toBeVisible({ timeout: 15_000 });
  }

  async copyReferralLinkFromClipboard(): Promise<string> {
    await expect.soft(this.copyLinkButton).toBeVisible();
    await this.copyLinkButton.click();
    const value = await this.page.evaluate(async () => navigator.clipboard.readText());
    return value.trim();
  }

  async getInvitedCount(): Promise<number> {
    const raw = (await this.invitedValue.innerText()).trim();
    const n = Number(raw.replace(/[^\d.-]/g, ''));
    return Number.isFinite(n) ? n : 0;
  }

  async getTotalEarningsText(): Promise<string> {
    return (await this.earningsValue.innerText()).trim();
  }

  async getTotalEarningsNumber(): Promise<number> {
    const raw = await this.getTotalEarningsText();
    const n = Number(raw.replace(/[^\d.-]/g, ''));
    return Number.isFinite(n) ? n : 0;
  }

  async openDetailsTabIfExists(): Promise<boolean> {
    if (await this.detailsTab.isVisible().catch(() => false)) {
      await this.detailsTab.click();
      await expect.soft(this.title.or(this.detailsTitle)).toBeVisible({ timeout: 10_000 });
      return true;
    }
    return false;
  }

  async getSummaryRowsCount(): Promise<number> {
    return this.page.locator('a[href*="/referrals/history?"]').count();
  }

  async expectHasSummaryRows(minRows = 1): Promise<void> {
    await expect.soft(this.page.locator('a[href*="/referrals/history?"]').last()).toBeVisible({ timeout: 10_000 });
    const rows = await this.getSummaryRowsCount();
    expect.soft(rows).toBeGreaterThanOrEqual(minRows);
  }

  async openDetailByIndex(index: number): Promise<void> {
    const link = this.page.locator('a[href*="/referrals/history?"]').nth(index);
    await expect.soft(link).toBeVisible({ timeout: 10_000 });
    await link.click();
    await this.expectDetailsPageLoaded();
  }

  async openLastDetails(): Promise<void> {
    const link = this.page.locator('a[href*="/referrals/history?"]').last();
    await expect.soft(link).toBeVisible({ timeout: 10_000 });
    await link.click();
    await this.expectDetailsPageLoaded();
  }

  async expectDetailsPageLoaded(): Promise<void> {
    await expect.soft(this.detailsTitle).toBeVisible({ timeout: 15_000 });
    await expect.soft(this.detailsEarningsHeader).toBeVisible({ timeout: 15_000 });
    await expect.soft(this.detailsDateHeader).toBeVisible({ timeout: 15_000 });
    await expect.soft(this.detailsSourceHeader).toBeVisible({ timeout: 15_000 });
    await expect.soft(this.detailsEarnedHeader).toBeVisible({ timeout: 15_000 });
  }

  async expectDonateSourceVisible(): Promise<void> {
    await expect.soft(this.page.getByText(/^Donate$/i).first()).toBeVisible({ timeout: 10_000 });
  }

  async getDetailsEarnedValues(): Promise<string[]> {
    const values = await this.page.locator('div').filter({ hasText: /^\$\d[\d,.]*$/ }).allInnerTexts();
    return values.map((x) => x.trim());
  }
}
