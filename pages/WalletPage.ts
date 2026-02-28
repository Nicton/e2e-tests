import { expect, type Locator, type Page } from "@playwright/test";

export class WalletPage {
  readonly page: Page;

  // ===== Root / load guards =====
  readonly root: Locator;
  readonly spinnerContainer: Locator;

  // ===== Balance card =====
  readonly balanceCard: Locator;
  readonly balanceAmount: Locator;
  readonly depositButton: Locator;
  readonly withdrawButton: Locator;

  // ===== Socialas card =====
  readonly socialasCard: Locator;
  readonly socialasAmount: Locator;

  // ===== Referral / Settings =====
  readonly referralsCount: Locator;
  readonly referralLinkText: Locator;
  readonly referralCopyButton: Locator;
  readonly settingsLink: Locator;

  // ===== Withdrawal account (aside) =====
  readonly withdrawalNewBlock: Locator;
  readonly addWithdrawalAccountButton: Locator;

  readonly stripeBlock: Locator;
  readonly stripeActionsButton: Locator;
  readonly stripeActionsMenu: Locator;
  readonly stripeActionManage: Locator;
  readonly stripeActionChange: Locator;
  readonly stripeActionDisconnect: Locator;

  // ===== Transactions =====
  readonly transactionsRoot: Locator;
  readonly transactionsTitle: Locator;
  readonly transactionsTotal: Locator;
  readonly transactionsItems: Locator;

  readonly filterPaymentsControl: Locator;
  readonly filterTypesControl: Locator;
  readonly filterPeriodControl: Locator;

  // ===== Modals =====
  readonly depositModal: DepositModal;
  readonly withdrawalRequiredModal: WithdrawalRequiredModal;
  readonly disconnectWithdrawalModal: DisconnectWithdrawalModal;
  readonly changeWithdrawalModal: ChangeWithdrawalModal;
  readonly cantPayoutModal: CantPayoutModal;

  constructor(page: Page) {
    this.page = page;

    // Root / loading
    this.root = page.locator(".wallet");
    this.spinnerContainer = page.locator(".spinner-container");

    // Balance
    this.balanceCard = this.root.locator(".wallet-card.wallet-card__balance");
    this.balanceAmount = this.balanceCard.locator(".wallet-card__balance-total").or(this.page.locator(".font-bold.text-base"));
    this.depositButton = this.page.getByText('Deposit').or(this.page.locator(".wallet-card__deposit")).first();
    this.withdrawButton = this.balanceCard.locator("button.wallet-card__withdraw");

    // Socialas
    this.socialasCard = this.root.locator(".wallet-card.wallet-card__socialas");
    this.socialasAmount = this.socialasCard.locator(".wallet-card__socialas-total");

    // Referral / settings
    this.referralsCount = this.root.locator(".wallet-aside__referral-count");
    this.referralLinkText = this.root.locator(".referral-link span");
    this.referralCopyButton = this.root.locator(".copy-ref-btn");
    this.settingsLink = this.root.locator("a.wallet-settings__link");

    // Withdrawal account
    this.withdrawalNewBlock = this.root.locator("#withdrawal-account__new");
    this.addWithdrawalAccountButton = this.withdrawalNewBlock.locator(
      "button.withdrawal-account__new-button"
    );

    this.stripeBlock = this.root.locator("#withdrawal-account-stripe");
    this.stripeActionsButton = this.stripeBlock.locator(
      "button.withdrawal-account-stripe__actions-btn"
    );
    this.stripeActionsMenu = this.stripeBlock.locator(
      "ul.withdrawal-account-stripe__actions-list"
    );

    this.stripeActionManage = this.stripeActionsMenu.getByRole("button", { name: /manage/i });
    this.stripeActionChange = this.stripeActionsMenu.getByRole("button", { name: /change/i });
    this.stripeActionDisconnect = this.stripeActionsMenu.getByRole("button", { name: /disconnect/i });

    // Transactions
    this.transactionsRoot = page.locator("#wallet-transactions");
    this.transactionsTitle = this.transactionsRoot.locator("h5", { hasText: "Transactions" });
    this.transactionsTotal = this.transactionsRoot.locator(
      ".TransactionsList-module_total__JTFdP__transactions"
    );
    this.transactionsItems = this.transactionsRoot.locator(
      "li.TransactionItem-module_item__EqAF2__transactions"
    );

    // react-select controls
    const paymentsLabel = page.locator(".my-select__single-value--label", { hasText: "All payments" });
    const typesLabel = page.locator(".my-select__single-value--label", { hasText: "All types" });
    const periodLabel = page.locator(".my-select__single-value--label", { hasText: /Last\s+7\s+days/i });

    this.filterPaymentsControl = this.transactionsRoot.locator(".custom-select").filter({ has: paymentsLabel });
    this.filterTypesControl = this.transactionsRoot.locator(".custom-select").filter({ has: typesLabel });
    this.filterPeriodControl = this.transactionsRoot.locator(".custom-select").filter({ has: periodLabel });

    // Modals
    this.depositModal = new DepositModal(page);
    this.withdrawalRequiredModal = new WithdrawalRequiredModal(page);
    this.disconnectWithdrawalModal = new DisconnectWithdrawalModal(page);
    this.changeWithdrawalModal = new ChangeWithdrawalModal(page);
    this.cantPayoutModal = new CantPayoutModal(page);
  }

  async goto() {
    await this.page.goto("/wallet");
    await this.expectOpened();
  }

  async expectOpened() {
    await this.waitForLoaded();
  }

  async waitForLoaded() {
    await expect.soft(this.root, "Wallet root should be visible").toBeVisible({ timeout: 10_000 });
    await expect.soft(this.spinnerContainer, "Spinner should be hidden").toBeHidden({ timeout: 10_000 });
  }

  async openDepositModal() {
    await this.waitForLoaded();

    const blockingOverlay = this.page.locator('.modal-root, .new__modal__backdrop, [data-state="open"][role="dialog"] .modal-root').first();
    if (await blockingOverlay.isVisible().catch(() => false)) {
      await this.page.keyboard.press('Escape').catch(() => {});
      await blockingOverlay.waitFor({ state: 'hidden', timeout: 10_000 }).catch(() => {});
    }

    await expect.soft(this.depositButton, 'Deposit button should be visible').toBeVisible({ timeout: 10_000 });
    await this.depositButton.click({ timeout: 10_000, force: true });
    await this.depositModal.expectOpened();
  }

  async clickWithdraw() {
    await expect.soft(this.withdrawButton).toBeVisible();
    await this.withdrawButton.click();
  }

  async expectTransactionsVisible() {
    await expect.soft(this.transactionsTitle).toBeVisible();
    await expect.soft(this.transactionsItems.first()).toBeVisible();
  }

  async getTransactionsCountFromHeader(): Promise<number> {
    await expect.soft(this.transactionsTotal).toBeVisible();
    const text = (await this.transactionsTotal.innerText()).trim(); // "All transactions 2"
    const match = text.match(/(\d+)/);
    return match ? Number(match[1]) : NaN;
  }

  async filterPayments(optionText: string) {
    await this.selectReactOption(this.filterPaymentsControl, optionText);
  }

  async filterTypes(optionText: string) {
    await this.selectReactOption(this.filterTypesControl, optionText);
  }

  async filterPeriod(optionText: string) {
    await this.selectReactOption(this.filterPeriodControl, optionText);
  }

  private async selectReactOption(control: Locator, optionText: string) {
    await expect.soft(control).toBeVisible();
    await control.locator(".my-select__control").click();

    const safe = this.escapeRegex(optionText);
    const roleOption = this.page.getByRole("option", { name: new RegExp(safe, "i") });

    if (await roleOption.count()) {
      await roleOption.first().click();
      return;
    }

    const cssOption = this.page.locator('[class*="option"]').filter({ hasText: optionText });
    await expect.soft(cssOption.first(), `Option "${optionText}" should be visible`).toBeVisible();
    await cssOption.first().click();
  }

  private escapeRegex(text: string) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  async withdrawExpectingOneOf(): Promise<"required-account" | "cant-payout" | "proceeded"> {
    await this.clickWithdraw();

    if (await this.withdrawalRequiredModal.isOpened()) return "required-account";
    if (await this.cantPayoutModal.isOpened()) return "cant-payout";

    return "proceeded";
  }
}

class DepositModal {
  readonly page: Page;
  readonly root: Locator;
  readonly title: Locator;
  readonly closeButton: Locator;
  readonly amountInput: Locator;
  readonly minHint: Locator;
  readonly submitButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.root = page.locator("#wallet-deposit-modal");
    this.title = this.root.locator(".new__modal__title", { hasText: "Deposit" });
    this.closeButton = this.root.locator(".new__modal__close");
    this.amountInput = this.page.locator('[inputmode="decimal"]').or(this.root.locator("input.wallet-deposit__input"));
    this.minHint = this.root.locator(".wallet-deposit__helper-text", { hasText: /Min:\s*\$2/i });
    this.submitButton = this.page.locator(".flex-col.gap-2 button").or(this.root.locator("button.wallet-deposit__btn"));
  }

  async expectOpened() {
    await expect.soft(this.root).toBeVisible({ timeout: 10_000 });
    await expect.soft(this.title).toBeVisible({ timeout: 10_000 });
  }

  async isOpened(): Promise<boolean> {
    return this.root.isVisible();
  }

  async close() {
    await this.closeButton.click();
    await expect.soft(this.root).toBeHidden();
  }

  async fillAmount(amount: number | string) {
    const val = typeof amount === "number" ? amount.toFixed(2) : amount;
    await expect.soft(this.amountInput).toBeVisible();
    await this.amountInput.fill(val);
  }

  async submit() {
    await expect.soft(this.submitButton).toBeEnabled();
    await this.submitButton.click();
  }
}

class WithdrawalRequiredModal {
  readonly root: Locator;
  readonly title: Locator;
  readonly backButton: Locator;
  readonly connectAccountButton: Locator;

  constructor(page: Page) {
    this.root = page.locator("#withdrawal-account-required-modal");
    this.title = this.root.locator(".delete-channel-modal__title", { hasText: /Withdrawal account required/i });
    this.backButton = this.root.getByRole("button", { name: /Back/i });
    this.connectAccountButton = this.root.getByRole("button", { name: /Connect account/i });
  }

  async isOpened(): Promise<boolean> {
    return this.root.isVisible();
  }

  async expectOpened() {
    await expect.soft(this.root).toBeVisible();
    await expect.soft(this.title).toBeVisible();
  }
}

class DisconnectWithdrawalModal {
  readonly root: Locator;
  readonly yesButton: Locator;
  readonly noButton: Locator;

  constructor(page: Page) {
    this.root = page.locator("#disconnect-withdrawal-account-modal");
    this.yesButton = this.root.getByRole("button", { name: /^Yes$/i });
    this.noButton = this.root.getByRole("button", { name: /^No$/i });
  }

  async expectOpened() {
    await expect.soft(this.root).toBeVisible();
  }
}

class ChangeWithdrawalModal {
  readonly root: Locator;
  readonly yesButton: Locator;
  readonly noButton: Locator;

  constructor(page: Page) {
    this.root = page.locator("#change-withdrawal-account-modal");
    this.yesButton = this.root.getByRole("button", { name: /^Yes$/i });
    this.noButton = this.root.getByRole("button", { name: /^No$/i });
  }

  async expectOpened() {
    await expect.soft(this.root).toBeVisible();
  }
}

class CantPayoutModal {
  readonly root: Locator;
  readonly okButton: Locator;

  constructor(page: Page) {
    this.root = page.locator("#withdrawal-account-cant-payout-modal");
    this.okButton = this.root.getByRole("button", { name: /^Ok$/i });
  }

  async isOpened(): Promise<boolean> {
    return this.root.isVisible();
  }

  async expectOpened() {
    await expect.soft(this.root).toBeVisible();
  }
}
