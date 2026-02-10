import { expect, Locator, Page } from "@playwright/test";

export type SubscriptionPeriod = "week" | "month";

export class SubscriptionPlansModal {
  readonly page: Page;

  // Root
  readonly root: Locator;

  // Header
  readonly title: Locator;
  readonly closeButton: Locator;

  // Channel block
  readonly channelAvatar: Locator;
  readonly channelName: Locator;
  readonly channelHandle: Locator;

  // Plans
  readonly planCards: Locator; // <label> ... <input type="radio" name="subscription_plan">
  readonly recommendedPlanCard: Locator;

  // Footer
  readonly startFreeTrialButton: Locator;

  constructor(page: Page) {
    this.page = page;

    // Root container has tailwind class `z-[1001]` + animation class
    this.root = page.locator("div.z-\\[1001\\].animate-fade-in-down");

    // Header
    this.title = this.root.getByText("Subscription plans", { exact: true });
    this.closeButton = this.root.getByRole("button", { name: "Close modal" });

    // Channel block
    this.channelAvatar = this.root.locator('img[alt$="\'s channel"], img[alt$="channel"]');
    this.channelName = this.root.locator("span.secondary-text").first();
    this.channelHandle = this.root.locator("span.bold-mini-text").first();

    // Plans
    this.planCards = this.root.locator('label:has(input[type="radio"][name="subscription_plan"])');
    this.recommendedPlanCard = this.planCards.filter({ hasText: /Recommended/i }).first();

    // Footer
    this.startFreeTrialButton = this.root.getByRole("button", { name: /Start free trial/i });
  }

  async waitForOpen(): Promise<void> {
    await expect(this.root).toBeVisible();
    await expect(this.title).toBeVisible();
  }

  async waitForClose(): Promise<void> {
    await expect(this.root).toBeHidden();
  }

  async close(): Promise<void> {
    await this.closeButton.click();
    await this.waitForClose();
  }

  planCard(period: SubscriptionPeriod): Locator {
    // Each card contains text "week" / "month"
    return this.planCards.filter({ hasText: new RegExp(`\\b${period}\\b`, "i") }).first();
  }

  planRadio(period: SubscriptionPeriod): Locator {
    return this.planCard(period).locator('input[type="radio"][name="subscription_plan"]');
  }

  async selectPlan(period: SubscriptionPeriod): Promise<void> {
    const card = this.planCard(period);
    await expect(card).toBeVisible();
    // Clicking label toggles the radio reliably
    await card.click();
    await expect(this.planRadio(period)).toBeChecked();
  }

  async selectRecommendedPlan(): Promise<void> {
    await expect(this.recommendedPlanCard).toBeVisible();
    await this.recommendedPlanCard.click();
    await expect(this.recommendedPlanCard.locator('input[type="radio"][name="subscription_plan"]')).toBeChecked();
  }

  async getSelectedPlanId(): Promise<string | null> {
    const checked = this.root.locator('input[type="radio"][name="subscription_plan"]:checked');
    return (await checked.count()) ? await checked.first().getAttribute("value") : null;
  }

  async getSelectedPeriod(): Promise<SubscriptionPeriod | null> {
    const checked = this.root.locator('input[type="radio"][name="subscription_plan"]:checked');
    if (!(await checked.count())) return null;

    const card = checked.first().locator("xpath=ancestor::label[1]");
    const text = (await card.innerText()).toLowerCase();

    if (text.includes("week")) return "week";
    if (text.includes("month")) return "month";
    return null;
  }

  async getFreeDaysLabel(period: SubscriptionPeriod): Promise<string | null> {
    const badge = this.planCard(period).getByText(/days free/i);
    return (await badge.count()) ? (await badge.first().innerText()).trim() : null;
  }

  async getChannelInfo(): Promise<{ name: string; handle: string }> {
    await expect(this.channelName).toBeVisible();
    await expect(this.channelHandle).toBeVisible();

    return {
      name: (await this.channelName.innerText()).trim(),
      handle: (await this.channelHandle.innerText()).trim(),
    };
  }

  async startFreeTrial(): Promise<void> {
    await expect(this.startFreeTrialButton).toBeEnabled();
    await this.startFreeTrialButton.click();
  }
}
