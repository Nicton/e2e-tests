import { Page, Locator, FrameLocator, expect } from '@playwright/test';

export type TestCard = {
    number: string;   // e.g. '4242424242424242'
    exp: string;      // e.g. '12/34'
    cvc: string;      // e.g. '123'
    postal?: string;  // e.g. '12345' (optional, depends on config)
};

export class StripeEmbeddedCheckout {
    readonly page: Page;

    // Root container from your snippet
    readonly root: Locator;

    // The embedded checkout iframe
    readonly iframe: Locator;

    // Frame context for all Stripe interactions
    readonly frame: FrameLocator;
    readonly payButton: Locator;
    readonly fullAddressButton: Locator;

    constructor(page: Page, rootSelector: string = '#checkout') {
        this.page = page;

        this.root = page.locator(rootSelector);
        this.iframe = this.root
            .locator('iframe[name="embedded-checkout"], iframe[title="Embedded checkout"]')
            .first();

        // Scope frameLocator to #checkout so it does not accidentally match other iframes
        this.frame = page.frameLocator(
            `iframe[name="embedded-checkout"]`,
        );
        this.payButton = this.frame.locator('button:has(span.SubmitButton-Text--current)');
        this.fullAddressButton = this.frame.locator('.Button-textCheckoutSecondary').or(this.frame.locator('.AddressAutocomplete-manual-entry--below-form button'));
    }

    // Convenient presets for test mode (never use real card data in tests)
    public static readonly testCards = {
        success: { number: '4242424242424242', exp: '12/34', cvc: '123', postal: '12345' } satisfies TestCard,
        // 3DS challenge card (use only if your flow expects SCA)
        requires3DS: { number: '4000002500003155', exp: '12/34', cvc: '123', postal: '12345' } satisfies TestCard,
    };

    async waitForMounted(timeout: number = 30_000): Promise<void> {
        await expect.soft(this.root).toBeVisible({ timeout });
        await expect.soft(this.iframe).toBeVisible({ timeout });

        // Ensure Stripe iframe DOM is ready
        await this.frame.locator('body').waitFor({ state: 'visible', timeout });
    }

    async fillPreFilledShippingAddress() {
        await this.frame.locator('input#shippingName').isVisible({ timeout: 10000 });
        // await this.frame.locator('input#shippingName').fill('Elon Musk');
        await this.frame.locator('input#shippingAddressLine1').pressSequentially('Tab+Tab+Enter');
        // await this.frame.locator('input#shippingAddressLine2').fill('Starbase');
        // await this.frame.locator('input#shippingPostalCode').fill('78521');
        // await this.frame.locator('input#shippingLocality').fill('Texas');
    }

    async fillShippingAddress() {
        await this.frame.locator('input#shippingName').isVisible({ timeout: 10000 });
        // if(await this.fullAddressButton.isVisible({ timeout: 10000 })){
        //     await this.fullAddressButton.click({ timeout: 5000 });
        // }
        await this.frame.locator('input#shippingAddressLine1').press('Enter');
        await this.frame.locator('input#shippingLocality').press('Enter+Enter');
        await this.frame.locator('input#shippingName').fill('Elon Musk');
        await this.frame.locator('input#shippingAddressLine1').fill('1 Rocket Road');
        await this.frame.locator('input#shippingAddressLine2').fill('Starbase');
        await this.frame.locator('input#shippingPostalCode').fill('78521');
        await this.frame.locator('input#shippingLocality').fill('Texas');
    }

    /**
     * Some Embedded Checkout configurations show a payment method selector.
     * This method is defensive: it will click "Card" if the option exists.
     */
    async selectCardIfVisible(timeout: number = 5_000): Promise<void> {
        const secureFrame = this.frame.frameLocator(`iframe[name="embedded-checkout"]`);
        return secureFrame.locator(`input#payment-method-accordion-item-title-card`).click();
    }

    /**
     * Email field may or may not exist depending on how you configure Checkout.
     * This tries common labels/placeholders. If none found, it does nothing.
     */
    async fillEmailIfVisible(email: string, timeout: number = 2_000): Promise<void> {
        const candidates: Locator[] = [
            this.frame.getByLabel(/email/i),
            this.frame.getByPlaceholder(/email/i),
            this.frame.locator('input[type="email"]'),
        ];

        for (const c of candidates) {
            if (await c.count()) {
                await c.first().fill(email, { timeout });
                return;
            }
        }
    }

    /**
     * Stripe card fields are usually inside nested "secure" iframes.
     * We target them by iframe title fragments and standard Stripe input names.
     */

    async fillCard(card: TestCard, timeout: number = 30_000): Promise<void> {
        // 1) Embedded Checkout (обычные input в DOM)
        const numberDirect = this.frame.locator(
            'input[autocomplete="cc-number"], input[name="cardNumber"], input#cardNumber'
        );
        const expDirect = this.frame.locator(
            'input[autocomplete="cc-exp"], input[name="cardExpiry"], input#cardExpiry'
        );
        const cvcDirect = this.frame.locator(
            'input[autocomplete="cc-csc"], input[name="cardCvc"], input#cardCvc'
        );

        if (await numberDirect.count()) {
            const number = numberDirect.first();
            const exp = expDirect.first();
            const cvc = cvcDirect.first();

            await expect.soft(number).toBeVisible({ timeout });
            await number.scrollIntoViewIfNeeded();

            // Для Stripe-инпутов с маской надежнее "набирать", а не просто set value.
            // pressSequentially делает реальный ввод с клавиатуры.
            const digitsOnly = (v: string) => v.replace(/\D/g, "");

            await number.click({ timeout });
            await number.fill(""); // очистка на всякий случай
            await number.pressSequentially(digitsOnly(card.number), { delay: 30 });

            await exp.click({ timeout });
            await exp.fill("");
            await exp.pressSequentially(digitsOnly(card.exp), { delay: 30 }); // "MMYY" тоже ок

            await cvc.click({ timeout });
            await cvc.fill("");
            await cvc.pressSequentially(digitsOnly(card.cvc), { delay: 30 });

            return;
        }

        // 2) Fallback: Stripe Elements (secure iframes)
        await this.secureInput('card number', 'cardnumber').fill(card.number, { timeout });
        await this.secureInput('expiration', 'exp-date').fill(card.exp, { timeout });
        await this.secureInput('security code', 'cvc').fill(card.cvc, { timeout });
    }

    /**
     * Clicks the primary submit button in embedded checkout.
     * The label varies: Pay / Subscribe / Confirm / Place order, etc.
     */
    async clickPrimaryAction(timeout: number = 30_000): Promise<void> {
        const button = this.frame.locator('span.SubmitButton-Text--current');

        await expect.soft(button.first()).toBeEnabled({ timeout });
        await button.first().click({ timeout });
    }

    /**
     * Typical E2E pattern when Stripe redirects the top-level page to a success URL.
     */
    async payAndWaitForTopLevelRedirect(
        opts?: { timeout?: number },
    ): Promise<void> {
        const timeout = opts?.timeout ?? 20_000;

        await Promise.all([
            this.clickPrimaryAction(timeout),
        ]);
    }

    /**
     * If your integration does NOT redirect, you can assert by success text inside the iframe.
     * Adjust regex to what your Checkout configuration shows.
     */
    async waitForSuccessInIframe(timeout: number = 60_000): Promise<void> {
        // Common “done” states
        const successHeading = this.frame.getByRole('heading', { name: /thank|success|completed|confirmed/i });
        const successText = this.frame.getByText(/payment (successful|complete)|order (confirmed|complete)/i);

        if (await successHeading.count()) {
            await expect.soft(successHeading.first()).toBeVisible({ timeout });
            return;
        }
        await expect.soft(successText.first()).toBeVisible({ timeout });
    }

    // ---------- internals ----------

    private secureInput(titleContains: string, inputName: string): Locator {
        const secureFrame = this.frame.frameLocator(
            `iframe[title*="${titleContains}" i], iframe[title*="${this.capitalize(titleContains)}" i]`
        );
        return secureFrame.locator(`input[name="${inputName}"]`);
    }

    private trySecureInput(
        variants: Array<{ titleContains: string; inputName: string }>,
    ): Locator | null {
        for (const v of variants) {
            const secureFrame = this.frame.frameLocator(`iframe[title*="${v.titleContains}"], iframe[title*="${this.capitalize(v.titleContains)}"]`);
            const input = secureFrame.locator(`input[name="${v.inputName}"]`);

            return input;
        }
        return null;
    }

    private capitalize(s: string): string {
        return s.length ? s[0].toUpperCase() + s.slice(1) : s;
    }
}
