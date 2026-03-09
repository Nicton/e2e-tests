import type { Locator, Page } from '@playwright/test';
import { expect } from '@playwright/test';

export type SubscriptionPlan = 'Week' | 'Month' | '3 months' | '6 months' | 'Year';
export type FreeTrialPlan = 'Week' | 'Month';

export type ChannelCategory =
  | 'Personal Blog'
  | 'Business'
  | 'Entrepreneurship'
  | 'Beauty'
  | 'Travel'
  | 'Public Figure'
  | 'Community'
  | 'Model'
  | 'Media'
  | 'Coaching'
  | 'Creator'
  | 'Sports'
  | 'Technology'
  | 'Health & Fitness'
  | 'Food & Cooking'
  | 'Home & Garden'
  | 'Education & Learning'
  | 'AI & Machine Learning'
  | 'Gaming'
  | 'Parenting'
  | 'Mental Health'
  | 'Investing'
  | 'Digital Marketing'
  | 'Self-Improvement'
  | 'Fashion'
  | 'Music'
  | 'Photography'
  | 'Acting & Theatre'
  | 'Art & Design'
  | 'DIY'
  | 'Animals'
  | 'Nature'
  | 'Spirituality'
  | 'Personal Finance'
  | 'Trainer'
  | 'Literature'
  | 'Lifestyle';

export class CreateChannelPage {
  readonly root: Locator;
  readonly page: Page;

  // Header
  readonly title: Locator;
  readonly backButton: Locator;

  // Channel info
  readonly nameInput: Locator;
  readonly nicknameInput: Locator;

  // Categories (react-select multiselect)
  readonly categoriesHidden: Locator;    // input[name="categories"]
  readonly categoriesCombobox: Locator;  // preceding combobox before hidden categories

  // Description
  readonly descriptionTextarea: Locator;

  // Options
  readonly freeToggleLabel: Locator; // label[for="free"]
  readonly paidToggleLabel: Locator; // label[for="paid"]
  readonly oneTimeRadio: Locator; // "One-time payment"
  readonly subscriptionRadio: Locator; // "Subscription"
  readonly publicRadio: Locator;
  readonly privateRadio: Locator;

  // Subscription plans
  readonly subscriptionPlansHeading: Locator;
  readonly subscriptionPlansBlock: Locator;

  // Free trial
  readonly freeTrialHeading: Locator;

  // Footer
  readonly cancelButton: Locator;
  readonly createButton: Locator;

  // One-time payment plans block
  readonly oneTimePlansHeading: Locator;

  // Fees calculator (one-time)
  readonly feesCalculatorButton: Locator; // "Fees calculator"
  readonly feesCalculatorAmountInput: Locator; // name="one-time-calculator"
  readonly feesCalculatorCalculateButton: Locator; // "Calculate"

  readonly loader: Locator;

  constructor(page: Page) {
    this.page = page;
    this.title = page.getByRole('heading', { name: /^Create channel$/i }).first();
    this.root = this.title.locator(
      'xpath=ancestor::div[contains(@class,"bg-white")][1]'
    );

    this.loader = page.getByTestId('loaderTag').or(page.getByTestId('global-loader'));
    const headerRow = this.title.locator('xpath=..');
    this.backButton = headerRow.getByRole('button').first();

    this.nameInput = this.root.locator('input[name="name"]');
    this.nicknameInput = this.root.locator('input[name="nickname"]');
    this.descriptionTextarea = this.root.locator('textarea[name="description"]');

    // Categories: самый стабильный якорь — hidden input name="categories"
    this.categoriesHidden = this.root.locator('input[type="hidden"][name="categories"]').first();
    this.categoriesCombobox = this.categoriesHidden.locator(
      'xpath=preceding::input[@role="combobox"][1]'
    );

    this.freeToggleLabel = this.root.locator('label[for="free"]').first();
    this.paidToggleLabel = this.root.locator('label[for="paid"]').first();

    this.publicRadio = this.root.locator('input[type="radio"][name="type"][value="1-1"]').first();
    this.privateRadio = this.root.locator('input[type="radio"][name="type"][value="2-1"]').first();

    this.oneTimeRadio = this.root.getByRole('radio', { name: /^One-time payment$/i }).first();
    this.subscriptionRadio = this.root.getByRole('radio', { name: /^Subscription$/i }).first();

    this.cancelButton = this.root.getByRole('button', { name: /^Cancel$/i }).last();
    this.createButton = this.root.getByText(/^Create$/i).last();

    this.oneTimePlansHeading = this.root.getByRole('heading', { name: /^One-time payment plans$/i }).first();

    this.feesCalculatorButton = this.root.getByRole('button', { name: /^Fees calculator$/i }).first();
    this.feesCalculatorAmountInput = this.root.locator('input[name="one-time-calculator"]').first();
    this.feesCalculatorCalculateButton = this.root.getByRole('button', { name: /^Calculate$/i }).first();

    // Subscription plans anchor
    this.subscriptionPlansHeading = this.root
      .getByRole('heading', { name: /^Subscription’s plans$/i })
      .first();

    // Контейнер сразу после заголовка (там лежат строки Week/Month/...)
    this.subscriptionPlansBlock = this.subscriptionPlansHeading.locator(
      'xpath=following-sibling::div[contains(@class,"space-y-2")][1]'
    );

    // Free trial anchor
    this.freeTrialHeading = this.root.getByRole('heading', { name: /^Free trial$/i }).first();

  }

  async expectOpened(timeoutMs = 10_000): Promise<void> {
    await expect.soft(this.title).toBeVisible({ timeout: timeoutMs });
    await expect.soft(this.root).toBeVisible({ timeout: timeoutMs });
    await expect.soft(this.nameInput).toBeVisible({ timeout: timeoutMs });
    await expect.soft(this.nicknameInput).toBeVisible({ timeout: timeoutMs });
  }

  async fillChannelName(value: string): Promise<void> {
    await expect.soft(this.nameInput).toBeVisible({ timeout: 5000 });
    await this.nameInput.fill(value);
  }

  async fillNickname(value: string): Promise<void> {
    await expect.soft(this.nicknameInput).toBeVisible();
    await this.nicknameInput.fill(value);
  }

  async fillDescription(value: string): Promise<void> {
    await expect.soft(this.descriptionTextarea).toBeVisible();
    await this.descriptionTextarea.fill(value);
  }

  /**
   * Универсальный селект для react-select:
   * - поддерживает и editable combobox (categories), и readonly dummyInput (access period)
   * - привязывается к listbox через aria-controls (самый надежный способ)
   */
  private async pickReactSelectOption(combobox: Locator, optionText: string): Promise<void> {
    await expect.soft(combobox).toBeVisible();
    await combobox.click();

    const ariaReadonly = (await combobox.getAttribute('aria-readonly')) ?? 'false';
    if (ariaReadonly !== 'true') {
      // categories combobox: можно печатать
      await combobox.fill(optionText);
    }

    await this.page.getByText(optionText, { exact: true }).last().click();
    await combobox.click();
  }

  private subscriptionPlanToggle(plan: SubscriptionPlan): Locator {
    return this.subscriptionPlanRow(plan).locator('input[type="checkbox"]').first();
  }

  private subscriptionPlanAmountInput(plan: SubscriptionPlan): Locator {
    // В строке есть checkbox и text input с одинаковым name — поэтому фильтруем по type="text"
    return this.subscriptionPlanRow(plan).locator('input[type="text"]').first();
  }

  private subscriptionPlanMinMaxText(plan: SubscriptionPlan): Locator {
    return this.subscriptionPlanRow(plan).getByText(/Min:\s*\$/i).first();
  }

  private async assertSubscriptionPlanInteractive(plan: SubscriptionPlan): Promise<void> {
    const row = this.subscriptionPlanRow(plan);
    await expect.soft(row).toBeVisible();

    const cls = (await row.getAttribute('class')) ?? '';
    if (cls.includes('opacity-50')) {
      throw new Error(`Subscription plan "${plan}" is disabled in UI (opacity-50).`);
    }
  }

  async setSubscriptionPlanEnabled(plan: Extract<SubscriptionPlan, 'Week' | 'Month'>, enabled: boolean): Promise<void> {
    await this.assertSubscriptionPlanInteractive(plan);

    const checkbox = this.subscriptionPlanToggle(plan);
    if (!checkbox.isChecked!)
      await checkbox.setChecked(enabled, { force: true });
  }

  async fillSubscriptionAmount(plan: Extract<SubscriptionPlan, 'Week' | 'Month'>, amount: string | number): Promise<void> {
    await this.assertSubscriptionPlanInteractive(plan);

    const input = this.subscriptionPlanAmountInput(plan);
    await expect.soft(input).toBeVisible();
    await input.fill(String(amount));
  }

  async setSubscriptionPlan(plan: Extract<SubscriptionPlan, 'Week' | 'Month'>, params: {
    enabled?: boolean;
    amount?: string | number;
  }): Promise<void> {
    if (typeof params.enabled === 'boolean') {
      await this.setSubscriptionPlanEnabled(plan, params.enabled);
    }
    if (params.amount !== undefined) {
      await this.fillSubscriptionAmount(plan, params.amount);
    }
  }

  async expectSubscriptionMinMax(plan: Extract<SubscriptionPlan, 'Week' | 'Month'>, expectedRegex: RegExp): Promise<void> {
    // полезно для asserts в тестах (опционально)
    await this.assertSubscriptionPlanInteractive(plan);
    await expect.soft(this.subscriptionPlanMinMaxText(plan)).toHaveText(expectedRegex);
  }

  async expectSubscriptionPlanDisabled(plan: Extract<SubscriptionPlan, '3 months' | '6 months' | 'Year'>): Promise<void> {
    const row = this.subscriptionPlanRow(plan);
    await expect.soft(row).toBeVisible();
    await expect.soft(row).toHaveClass(/opacity-50/);
  }

  // =========================================================
  // ✅ Free trial: locators (private helpers)
  // =========================================================

  private freeTrialDaysHiddenInput(i: number): Locator {
    return this.root.locator(`input[type="hidden"][name="trialPeriod.${i}.trial_days"]`).first();
  }

  private freeTrialDaysCombobox(i: number): Locator {
    // combobox стоит прямо перед hidden input внутри react-select
    const hidden = this.freeTrialDaysHiddenInput(i);
    return hidden.locator('xpath=preceding::input[@role="combobox"][1]');
  }

  // =========================================================
  // ✅ Free trial: methods ввода
  // =========================================================

  async setFreeTrialDays(plan: FreeTrialPlan, days: number | string): Promise<void> {
    await expect.soft(this.freeTrialHeading).toBeVisible();

    const idx = plan === 'Week' ? 0 : 1;
    const combobox = this.freeTrialDaysCombobox(idx);

    await this.pickReactSelectOption(combobox, String(days));

    // sanity check: значение записалось в hidden input
    await expect.soft(this.freeTrialDaysHiddenInput(idx)).toHaveValue(String(days));
  }

  async setFreeTrial(params: { weekDays?: number | string; monthDays?: number | string }): Promise<void> {
    if (params.weekDays !== undefined) await this.setFreeTrialDays('Week', params.weekDays);
    if (params.monthDays !== undefined) await this.setFreeTrialDays('Month', params.monthDays);
  }

  private subscriptionPlanRow(plan: SubscriptionPlan): Locator {
    // Важно: "Week" встречается ещё и в Free trial, поэтому строго внутри subscriptionPlansBlock
    return this.subscriptionPlansBlock.locator(
      `xpath=./div[contains(@class,"flex") and .//label[normalize-space()="${plan}"]]`
    ).first();
  }

  /**
   * Categories: мультиселект. Можно вызывать несколько раз.
   */
  async addCategory(category: ChannelCategory): Promise<void> {
    await this.pickReactSelectOption(this.categoriesCombobox, category);
  }

  async addCategories(...categories: readonly ChannelCategory[]): Promise<void> {
    for (const c of categories) 
      await this.addCategory(c);
  }

  async addMore(): Promise<void> {
    await this.page.getByText('Add more').click();
  }

  /**
   * Toggle выбора типа (free/paid).
   * Checkbox sr-only, поэтому кликаем label.
   */
  async setPaid(isPaid: boolean): Promise<void> {
    const label = isPaid ? this.paidToggleLabel : this.freeToggleLabel;
    await expect.soft(label).toBeVisible();
    await label.click();
  }

  async choosePaidOneTime(): Promise<void> {
    await this.setPaid(true);
    await expect.soft(this.oneTimeRadio).toBeVisible();
    await this.oneTimeRadio.check();
    // после выбора one-time появляется блок планов
    await expect.soft(this.oneTimePlansHeading).toBeVisible();
  }

  async choosePaidSubscription(): Promise<void> {
    await this.setPaid(true);
    await expect.soft(this.subscriptionRadio).toBeVisible();
    await this.subscriptionRadio.click();
  }

  /**
   * Блок конкретного one-time плана по индексу (0-based):
   * - period combobox ищем через hidden input oneTimeRules.{i}.rule
   * - price input по name oneTimeRules.{i}.price
   */
  private async oneTimePlanPeriodCombobox(i: number): Promise<Locator> {
    const hiddenRule = this.page.locator(`input[type="hidden"][name="oneTimeRules.${i}.rule"]`).first();
    return hiddenRule.locator('xpath=preceding::input[@role="combobox"][1]');
  }

  oneTimePlanPriceInput(i: number): Locator {
    return this.page.locator(`input[name="oneTimeRules.${i}.price"]`).last();
  }

  async setOneTimePlan(i: number, params: {
    period: '3 months' | '4 months' | '5 months' | '6 months' | '7 months' | '8 months' | '9 months' | '10 months' | '11 months' | '12 months';
    price: string | number
  }): Promise<void> {
    await this.page.locator('.css-fdbcdi-singleValue').last().click();
    await this.page.getByText(params.period).last().click();
    await this.page.getByText(params.period).last().click();

    // price
    const priceInput = this.oneTimePlanPriceInput(i);
    await expect.soft(priceInput).toBeVisible();
    await priceInput.fill(String(params.price));
  }

  async openFeesCalculator(): Promise<void> {
    await expect.soft(this.feesCalculatorButton).toBeVisible();
    await this.feesCalculatorButton.click();
  }

  async calculateFees(amount: string | number): Promise<void> {
    await this.openFeesCalculator();
    await expect.soft(this.feesCalculatorAmountInput).toBeVisible();
    await this.feesCalculatorAmountInput.fill(String(amount));
    await expect.soft(this.feesCalculatorCalculateButton).toBeEnabled();
    await this.feesCalculatorCalculateButton.click();
  }

  async expectCreateEnabled(timeoutMs = 10_000): Promise<void> {
    await expect.soft(this.createButton).toBeEnabled({ timeout: timeoutMs });
  }

  async submit(): Promise<void> {
    await this.expectCreateEnabled();
    await this.createButton.click();
    await this.waitForLoaderToDisappear().catch(() => { });
  }

  async cancel(): Promise<void> {
    await expect.soft(this.cancelButton).toBeEnabled();
    await this.cancelButton.click();
    await this.waitForLoaderToDisappear().catch(() => { });
  }

  async waitForLoaderToDisappear(timeoutMs = 15_000): Promise<void> {
    await this.loader.first().waitFor({ state: 'hidden', timeout: timeoutMs });
  }

  async choosePublicChannelType(): Promise<void> {
    await expect(this.freeToggleLabel).toBeVisible();
    await this.freeToggleLabel.click();
    await expect(this.publicRadio).toBeVisible();
    await this.publicRadio.check({ force: true });
    await expect(this.publicRadio).toBeChecked();
  }

  async choosePrivateChannelType(): Promise<void> {
    await expect(this.freeToggleLabel).toBeVisible();
    await this.freeToggleLabel.click();
    await expect(this.privateRadio).toBeVisible();
    await this.privateRadio.check({ force: true });
    await expect(this.privateRadio).toBeChecked();
  }
}

// helpers
function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// CSS escape для id с двоеточиями/прочими символами (на всякий случай)
function cssEscape(id: string): string {
  // минимальный safe-escape для CSS id selector
  return id.replace(/([ !"#$%&'()*+,.\/:;<=>?@[\\\]^`{|}~])/g, '\\$1');
}
