import type { Locator, Page } from '@playwright/test';
import { expect } from '@playwright/test';

export type AvailableSubscriptionPlan = 'Week' | 'Month';
export type UpcomingSubscriptionPlan = '3 months' | '6 months' | 'Year';
export type FreeTrialPlanType = 'weekly' | 'monthly';

export class ChannelDetailsPage {
    readonly page: Page;

    // Root / header
    readonly title: Locator;      // h2 "Channel details"
    readonly root: Locator;       // .channel-details.user-settings
    readonly backLink: Locator;   // #backLink

    // Left menu
    readonly menu: Locator;
    readonly channelInfoTabLink: Locator;    // "Channel info"
    readonly channelDetailsTabLink: Locator; // "Channel details" (active)

    // Options block (read-only info about channel)
    readonly optionsSection: Locator;
    readonly channelAvatarImg: Locator;
    readonly channelNameText: Locator;
    readonly channelTypePaidText: Locator; // "paid,"
    readonly channelTypeModeText: Locator; // "subscription"
    readonly changesNotAllowedText: Locator;

    // Subscription plans
    readonly subscriptionPlansSection: Locator;
    readonly subscriptionAvailableWrapper: Locator; // --available
    readonly subscriptionUpcomingWrapper: Locator;  // --upcoming
    readonly subscriptionPlansError: Locator;       // .subscriptions-plans__error
    readonly subscriptionFreeTrial: Locator;       // .subscriptions-plans__error

    // Available plans (Week/Month)
    readonly weeklyToggle: Locator;  // input[name="rule_weekly"]
    readonly weeklyPriceInput: Locator; // input[name="price_weekly"]
    readonly weeklyNote: Locator;    // Min/Max
    readonly weeklyError: Locator;

    readonly monthlyToggle: Locator; // input[name="rule_monthly"]
    readonly monthlyPriceInput: Locator; // input[name="price_monthly"]
    readonly monthlyBenefit: Locator; // "-10%"
    readonly monthlyNote: Locator;
    readonly monthlyError: Locator;
    readonly monthlyTooltipIcon: Locator; // info tooltip icon (optional)

    // Commissions calculator
    readonly commissionsCalculator: Locator;
    readonly commissionsToggleButton: Locator; // "Commissions calculator"
    readonly commissionsContainer: Locator;
    readonly commissionsAmountInput: Locator; // input[name="price"] inside calculator
    readonly commissionsCalculateButton: Locator;

    readonly commissionsPriceValue: Locator; // [data-el="price"]
    readonly commissionsPaymentAmount: Locator; // [data-el="payment-amount"]
    readonly commissionsPlatformAmount: Locator; // [data-el="platform-amount"]
    readonly commissionsOwnProfileCommission: Locator; // [data-el="own-profile-commission"]
    readonly commissionsRepostReferralCommission: Locator; // [data-el="repost-referral-commission"]
    readonly commissionsDefaultReferralCommission: Locator; // [data-el="default-referral-commission"]
    readonly commissionsTotalOwnProfile: Locator; // [data-el="total-own-profile-commission"]
    readonly commissionsTotalRepost: Locator; // [data-el="total-repost-referral-commission"]
    readonly commissionsTotalDefault: Locator; // [data-el="total-default-referral-commission"]

    // Free trial
    readonly freeTrialSection: Locator;
    readonly freeTrialHintIcon: Locator;

    // Buttons
    readonly buttonsBar: Locator;
    readonly discardButton: Locator; // #discard-user-settings
    readonly saveButton: Locator;    // #save-channel
    readonly deleteButton: Locator;    // .delete-channel

    constructor(page: Page) {
        this.page = page;

        this.title = page.getByRole('heading', { name: /^Channel details$/i }).first();
        this.root = this.title.locator('xpath=ancestor::div[contains(@class,"channel-details")][1]');
        this.backLink = this.root.locator('#backLink');

        // left menu
        this.menu = this.root.locator('.user-settings__menu').first();
        this.channelInfoTabLink = this.menu.getByRole('link', { name: /^Channel info$/i }).first();
        this.channelDetailsTabLink = this.page.locator('[href*="/settings/details"]').or(this.page.getByText('Channel details'));

        // Options
        this.optionsSection = this.root.locator('.channel-details__options').first();
        this.channelAvatarImg = this.optionsSection.locator('.channel-options__img img').first();
        this.channelNameText = this.optionsSection.locator('.channel-options__name').first().or(this.page.locator('.sticky .text-base'));
        this.channelTypePaidText = this.optionsSection.locator('.channel-options__type span').first().or(this.page.locator('b'));
        this.channelTypeModeText = this.optionsSection.locator('.channel-options__type span').nth(1);
        this.changesNotAllowedText = this.optionsSection.getByText(/Changes aren't allowed after creating/i).first();

        // Subscription plans
        this.subscriptionPlansSection = this.root.locator('.subscriptions-plans').first();
        this.subscriptionAvailableWrapper = this.subscriptionPlansSection.locator('.subscriptions-plans__wrapper--available').first();
        this.subscriptionUpcomingWrapper = this.subscriptionPlansSection.locator('.subscriptions-plans__wrapper--upcoming').first();
        this.subscriptionPlansError = this.subscriptionPlansSection.locator('.subscriptions-plans__error').first();
        this.subscriptionFreeTrial = this.subscriptionPlansSection.locator('.free-trial');

        this.weeklyToggle = this.subscriptionPlansSection.locator('input[name="rule_weekly"]').first();
        this.weeklyPriceInput = this.subscriptionPlansSection.locator('input[name="price_weekly"]').first();
        this.weeklyNote = this.weeklyPriceInput.locator('xpath=following::span[contains(@class,"note")][1]');
        this.weeklyError = this.weeklyPriceInput.locator('xpath=following::span[contains(@class,"error-message")][1]');

        this.monthlyToggle = this.subscriptionPlansSection.locator('input[name="rule_monthly"]').first();
        this.monthlyPriceInput = this.subscriptionPlansSection.locator('input[name="price_monthly"]').first();
        this.monthlyBenefit = this.subscriptionPlansSection.locator('.subscription-plan__benefit').first();
        this.monthlyNote = this.monthlyPriceInput.locator('xpath=following::span[contains(@class,"note")][1]');
        this.monthlyError = this.monthlyPriceInput.locator('xpath=following::span[contains(@class,"error-message")][1]');
        this.monthlyTooltipIcon = this.subscriptionPlansSection.locator('.hint__icon-box .icon-InfoTooltip').first();

        // Commissions calculator
        this.commissionsCalculator = this.subscriptionPlansSection.locator('.channel-commissions-calculator').first();
        this.commissionsToggleButton = this.commissionsCalculator.locator('.channel-commissions-calculator__button').first();
        this.commissionsContainer = this.commissionsCalculator.locator('.channel-commissions-calculator__container').first();
        this.commissionsAmountInput = this.commissionsCalculator.locator('input[name="price"]').first();
        this.commissionsCalculateButton = this.commissionsCalculator.locator('.channel-commissions-calculator__calculate-button').first();

        this.commissionsPriceValue = this.commissionsCalculator.locator('[data-el="price"]').first();
        this.commissionsPaymentAmount = this.commissionsCalculator.locator('[data-el="payment-amount"]').first();
        this.commissionsPlatformAmount = this.commissionsCalculator.locator('[data-el="platform-amount"]').first();
        this.commissionsOwnProfileCommission = this.commissionsCalculator.locator('[data-el="own-profile-commission"]').first();
        this.commissionsRepostReferralCommission = this.commissionsCalculator.locator('[data-el="repost-referral-commission"]').first();
        this.commissionsDefaultReferralCommission = this.commissionsCalculator.locator('[data-el="default-referral-commission"]').first();

        this.commissionsTotalOwnProfile = this.commissionsCalculator.locator('[data-el="total-own-profile-commission"]').first();
        this.commissionsTotalRepost = this.commissionsCalculator.locator('[data-el="total-repost-referral-commission"]').first();
        this.commissionsTotalDefault = this.commissionsCalculator.locator('[data-el="total-default-referral-commission"]').first();

        // Free trial
        this.freeTrialSection = this.root.locator('.free-trial.--show').first();
        this.freeTrialHintIcon = this.freeTrialSection.locator('.hint__icon-box .icon-QuestionCircle').first();

        // Buttons
        this.buttonsBar = this.root.locator('.user-settings__buttons').first();
        this.discardButton = this.root.locator('#discard-user-settings').first();
        this.saveButton = this.root.locator('#save-channel').first();
        this.deleteButton = this.root.locator('.delete-channel button').first();
    }

    // =========================================================
    // Expectations / navigation
    // =========================================================

    async expectOpened(timeoutMs = 10_000): Promise<void> {
        await expect.soft(this.title).toBeVisible({ timeout: timeoutMs });
        await expect.soft(this.root).toBeVisible({ timeout: timeoutMs });
        await expect.soft(this.channelDetailsTabLink).toBeVisible({ timeout: timeoutMs });
    }

    async goBack(): Promise<void> {
        await expect.soft(this.backLink).toBeVisible();
        await this.backLink.click();
    }

    async openChannelInfoTab(): Promise<void> {
        await expect.soft(this.channelInfoTabLink).toBeVisible();
        await this.channelInfoTabLink.click();
    }

    // =========================================================
    // Read-only channel info
    // =========================================================

    async getChannelName(): Promise<string> {
        await expect.soft(this.channelNameText).toBeVisible();
        return (await this.channelNameText.innerText()).trim().replaceAll(':', '');
    }

    async getChannelType(): Promise<{ visibility: string; mode: string }> {
        await expect.soft(this.channelTypePaidText).toBeVisible();
        const visibility = (await this.channelTypePaidText.innerText()).trim().replace(/,$/, '');
        const mode = (await this.channelTypeModeText.innerText()).trim();
        return { visibility, mode };
    }

    // =========================================================
    // Subscription plans (available: week/month)
    // =========================================================

    async setWeeklyEnabled(enabled: boolean): Promise<void> {
        await expect.soft(this.weeklyToggle).toBeVisible();
        await this.weeklyToggle.setChecked(enabled, { force: true });
    }

    async setMonthlyEnabled(enabled: boolean): Promise<void> {
        await expect.soft(this.monthlyToggle).toBeVisible();
        await this.monthlyToggle.setChecked(enabled, { force: true });
    }

    async fillWeeklyPrice(value: string | number): Promise<void> {
        await expect.soft(this.weeklyPriceInput).toBeVisible();
        await this.weeklyPriceInput.fill(String(value));
    }

    async fillMonthlyPrice(value: string | number): Promise<void> {
        await expect.soft(this.monthlyPriceInput).toBeVisible();
        await this.monthlyPriceInput.fill(String(value));
    }

    async setSubscriptionPlan(plan: AvailableSubscriptionPlan, params: { enabled?: boolean; price?: string | number }): Promise<void> {
        if (plan === 'Week') {
            if (typeof params.enabled === 'boolean') await this.setWeeklyEnabled(params.enabled);
            if (params.price !== undefined) await this.fillWeeklyPrice(params.price);
            return;
        }

        if (typeof params.enabled === 'boolean') await this.setMonthlyEnabled(params.enabled);
        if (params.price !== undefined) await this.fillMonthlyPrice(params.price);
    }

    async getPriceRange(plan: AvailableSubscriptionPlan): Promise<{ min: number; max: number }> {
        const input = plan === 'Week' ? this.weeklyPriceInput : this.monthlyPriceInput;
        const minStr = (await input.getAttribute('data-min')) ?? '';
        const maxStr = (await input.getAttribute('data-max')) ?? '';
        return { min: Number(minStr), max: Number(maxStr) };
    }

    async expectUpcomingPlanDisabled(plan: UpcomingSubscriptionPlan): Promise<void> {
        const option = this.subscriptionUpcomingWrapper
            .locator('.subscription-plan__option')
            .filter({ has: this.subscriptionUpcomingWrapper.getByText(new RegExp(`^${escapeRegExp(plan)}$`, 'i')) })
            .first();

        const checkbox = option.locator('input[type="checkbox"]').first();
        const priceInput = option.locator('input[type="text"]').first();

        await expect.soft(checkbox).toBeDisabled();
        await expect.soft(priceInput).toBeDisabled();
    }

    // =========================================================
    // Commissions calculator
    // =========================================================

    async toggleCommissionsCalculator(): Promise<void> {
        await expect.soft(this.commissionsToggleButton).toBeVisible();
        await this.commissionsToggleButton.click();
    }

    async openCommissionsCalculator(): Promise<void> {
        // контейнер может быть скрыт CSS-ом; просто обеспечиваем, что он появился
        await this.toggleCommissionsCalculator();
        await expect.soft(this.commissionsContainer).toBeVisible();
    }

    async calculateCommissions(amount: string | number): Promise<void> {
        // если калькулятор закрыт — откроем
        if (!(await this.commissionsContainer.isVisible().catch(() => false))) {
            await this.openCommissionsCalculator();
        }

        await expect.soft(this.commissionsAmountInput).toBeVisible();
        await this.commissionsAmountInput.fill(String(amount));

        await expect.soft(this.commissionsCalculateButton).toBeEnabled();
        await this.commissionsCalculateButton.click();

        // sanity: цена в таблице обновилась/есть
        await expect.soft(this.commissionsPriceValue).toBeVisible();
    }

    async readCommissionsSnapshot(): Promise<{
        price: string;
        payment: string;
        platform: string;
        ownProfile: string;
        repost: string;
        notYourReferral: string;
        totalOwnProfile: string;
        totalRepost: string;
        totalDefault: string;
    }> {
        return {
            price: (await this.commissionsPriceValue.innerText()).trim(),
            payment: (await this.commissionsPaymentAmount.innerText()).trim(),
            platform: (await this.commissionsPlatformAmount.innerText()).trim(),
            ownProfile: (await this.commissionsOwnProfileCommission.innerText()).trim(),
            repost: (await this.commissionsRepostReferralCommission.innerText()).trim(),
            notYourReferral: (await this.commissionsDefaultReferralCommission.innerText()).trim(),
            totalOwnProfile: (await this.commissionsTotalOwnProfile.innerText()).trim(),
            totalRepost: (await this.commissionsTotalRepost.innerText()).trim(),
            totalDefault: (await this.commissionsTotalDefault.innerText()).trim(),
        };
    }

    // =========================================================
    // Free trial (select2)
    // =========================================================

    private freeTrialRow(planType: FreeTrialPlanType): Locator {
        return this.freeTrialSection.locator(`.free-trial__option[data-plan-type="${planType}"]`).first();
    }

    private freeTrialNativeSelect(planType: FreeTrialPlanType): Locator {
        return this.freeTrialRow(planType).locator('select[name="trial_days"]').first();
    }

    private freeTrialSelect2Selection(planType: FreeTrialPlanType): Locator {
        return this.freeTrialRow(planType).locator('.select2-selection').first();
    }

    private freeTrialRenderedValue(planType: FreeTrialPlanType): Locator {
        return this.freeTrialRow(planType).locator('.select2-selection__rendered').first();
    }

    async setFreeTrialDays(planType: FreeTrialPlanType, days: number | 'No free trial' | 0): Promise<void> {
        await expect.soft(this.freeTrialSection).toBeVisible();

        const value = days === 'No free trial' ? '0' : String(days);

        const native = this.freeTrialNativeSelect(planType);

        // 1) Сначала пробуем через native select (часто самый стабильный путь)
        await native.selectOption(value);

        // 2) Проверяем, что select2 UI обновился; если нет — fallback на клики по select2
        try {
            const expectedText = value === '0' ? /No free trial/i : new RegExp(`^${escapeRegExp(value)}$`);
            await expect.soft(this.freeTrialRenderedValue(planType)).toHaveText(expectedText, { timeout: 1500 });
            return;
        } catch {
            // fallback: открываем select2 и выбираем опцию кликом
        }

        await this.freeTrialSelect2Selection(planType).click();

        const expected = value === '0' ? 'No free trial' : value;
        const option = this.page
            .locator('.select2-container--open .select2-results__option')
            .filter({ hasText: expected })
            .first();

        await expect.soft(option).toBeVisible();
        await option.click();

        const expectedText = value === '0' ? /No free trial/i : new RegExp(`^${escapeRegExp(value)}$`);
        await expect.soft(this.freeTrialRenderedValue(planType)).toHaveText(expectedText);
    }

    // =========================================================
    // Save / discard
    // =========================================================

    async expectSaveVisible(timeoutMs = 5_000): Promise<void> {
        await expect.soft(this.saveButton).toBeVisible({ timeout: timeoutMs });
        await expect.soft(this.discardButton).toBeVisible({ timeout: timeoutMs });
    }

    async save(): Promise<void> {
        await this.expectSaveVisible();
        await expect.soft(this.saveButton).toBeEnabled();
        await this.saveButton.click();
    }

    async discard(): Promise<void> {
        await this.expectSaveVisible();
        await expect.soft(this.discardButton).toBeEnabled();
        await this.discardButton.click();
    }
}

// helpers
function escapeRegExp(s: string): string {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
