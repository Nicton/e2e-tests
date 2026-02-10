import { expect, type Locator, type Page } from "@playwright/test";

export class DepositSuccessModal {
    readonly page: Page;

    // Root
    readonly root: Locator;

    // Controls
    readonly closeLink: Locator; // "X" icon
    readonly okButton: Locator;

    // Content
    readonly title: Locator;
    readonly textContent: Locator;
    readonly amount: Locator;
    readonly headIcon: Locator;

    constructor(page: Page) {
        this.page = page;

        this.root = page.locator(".success-content");
        this.closeLink = this.root.locator("a.link-back");
        this.okButton = this.page.getByText('ok').or(this.root.locator(".success-content__button-wrapper a.button, .success-content__button-wrapper a.button-form-action").or(this.page.locator('.SubmitButton-TextContainer')));

        this.title = this.root.locator("h2.title");
        this.textContent = this.root.locator("p.text-content");
        this.amount = this.root.locator("#amount");
        this.headIcon = this.root.locator(".head-icon");
    }

    async waitForVisible(timeoutMs = 10_000): Promise<void> {
        await this.root.waitFor({ state: "visible", timeout: timeoutMs });
    }

    async expectVisible(): Promise<void> {
        await expect.soft(this.root).toBeVisible();
    }

    async expectDefaultContent(): Promise<void> {
        await expect.soft(this.title).toHaveText("Deposit successful");
        await expect.soft(this.textContent).toContainText("The funds are now available for use.");
        await expect.soft(this.amount).not.toHaveText("");
    }

    async getAmountText(): Promise<string> {
        return (await this.amount.innerText()).trim();
    }

    async getAmountNumber(): Promise<number> {
        // Parses "$20", "€20.50", "20" etc. (best-effort)
        const raw = await this.getAmountText();
        const normalized = raw.replace(/\s/g, "").replace(/,/g, ".");
        const match = normalized.match(/-?\d+(\.\d+)?/);
        if (!match) throw new Error(`Cannot parse amount from "${raw}"`);
        return Number(match[0]);
    }

    async expectAmountText(expected: string): Promise<void> {
        await expect.soft(this.amount).toHaveText(expected);
    }

    async expectAmountNumber(expected: number): Promise<void> {
        const actual = await this.getAmountNumber();
        expect.soft(actual).toBe(expected);
    }

    async clickOkAndWaitForWallet(): Promise<void> {
        await Promise.all([
            this.page.waitForURL(/\/wallet(\?.*)?$/),
            this.okButton.click(),
        ]);
    }

    async clickCloseAndWaitForSettings(): Promise<void> {
        await Promise.all([
            this.page.waitForURL(/\/wallet\/settings(\?.*)?$/),
            this.closeLink.click(),
        ]);
    }
}
