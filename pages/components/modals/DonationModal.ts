import { expect, Locator, Page } from "@playwright/test";

export type DonationCadence = "one-time" | "monthly";

export class DonationModal {
  readonly page: Page;

  // Root
  readonly dialog: Locator;
  readonly title: Locator;

  // Header
  readonly closeButton: Locator;

  // Recipient block
  readonly recipientNameLink: Locator;
  readonly recipientHandle: Locator;

  // Cadence
  readonly oneTimeButton: Locator;
  readonly monthlyButton: Locator;

  // Amount
  readonly chooseAmountSection: Locator;
  readonly customAmountSection: Locator;
  readonly customAmountInput: Locator;

  // Message
  readonly messageTextarea: Locator;

  // Submit
  readonly donateButton: Locator;

  constructor(page: Page) {
    this.page = page;

    // aria-label="modal" + role="dialog"
    this.dialog = page.getByRole("dialog", { name: "modal" });

    // Заголовок "Donation" внутри модалки
    this.title = this.dialog.getByText("Thanks happen here", { exact: true });

    this.closeButton = this.dialog.getByRole("button", { name: "Close" });

    // В блоке реципиента две ссылки data-action="link":
    // - на аватар (без текста)
    // - на название канала (с текстом)
    this.recipientNameLink = this.dialog
      .locator('a[data-action="link"]')
      .filter({ hasText: /\S/ })
      .first();

    // Хэндл вида @Test.Nick.name...
    this.recipientHandle = this.dialog.locator("span", { hasText: /^@/ });

    this.oneTimeButton = this.dialog.getByRole("button", { name: "One-time" });
    this.monthlyButton = this.dialog.getByRole("button", { name: "Monthly" });

    // Секции amount
    this.chooseAmountSection = this.dialog
      .getByText("Choose amount", { exact: true })
      .locator(".."); // parent блока "Choose amount"

    this.customAmountSection = this.dialog
      .getByText("or enter an amount", { exact: true })
      .locator(".."); // parent блока "or enter an amount"

    this.customAmountInput = this.customAmountSection.locator('input[type="text"]');

    this.messageTextarea = this.dialog.locator('textarea[name="message"]');

    // Кнопка доната содержит текст "Donate $20/month" (или similar)
    this.donateButton = this.dialog.getByRole("button", { name: /^Donate\b/i });
  }

  async waitForOpen(): Promise<void> {
    await expect(this.dialog).toBeVisible();
    await expect(this.title).toBeVisible();
  }

  async close(): Promise<void> {
    await this.closeButton.click();
    await expect(this.dialog).toBeHidden();
  }

  async getRecipientName(): Promise<string> {
    return (await this.recipientNameLink.innerText()).trim();
  }

  async getRecipientHandle(): Promise<string> {
    return (await this.recipientHandle.first().innerText()).trim();
  }

  async selectCadence(cadence: DonationCadence): Promise<void> {
    if (cadence === "one-time") {
      await this.oneTimeButton.click();
    } else {
      await this.monthlyButton.click();
    }
  }

  async choosePresetAmount(amount: number): Promise<void> {
    // Кнопки выглядят как "$10", "$15", "$20", "$25"
    const btn = this.chooseAmountSection.getByRole("button", { name: `$${amount}` });
    await btn.click();
  }

  async setCustomAmount(amount: number): Promise<void> {
    // Важно: input type=text, поэтому fill + валидация на стороне UI
    await this.customAmountInput.fill(String(amount));
  }

  async getAmount(): Promise<number> {
    const raw = await this.customAmountInput.inputValue();
    const value = Number(String(raw).replace(/[^\d.]/g, ""));
    return value;
  }

  async fillMessage(message: string): Promise<void> {
    await this.messageTextarea.fill(message);
  }

  async submit(): Promise<void> {
    await this.donateButton.click();
  }

  async expectDonateButtonContains(text: RegExp): Promise<void> {
    await expect(this.donateButton).toContainText(text);
  }
}
