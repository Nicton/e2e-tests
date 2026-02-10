import { expect, Locator, Page } from '@playwright/test';

export type UserCategory =
  | 'Art & Design'
  | 'Music'
  | 'Literature'
  | 'Technology & Science'
  | 'Education & Career'
  | 'Sport & Outdoor Activities'
  | 'Health & Fitness'
  | 'Travel'
  | 'Entertainment & Media'
  | 'Fasion & Style'
  | 'Food & Cooking'
  | 'Family & Parenting'
  | 'Enviroment & Ecology'
  | 'Self-impovement & Psychology'
  | 'Other';

export class FeedCustomizeModal {
    
  private readonly page: Page;

  // Root
  readonly dialog: Locator;
  readonly title: Locator;

  // Step 1: Interests (must choose 3+ per hint text; вы хотите выбрать 3)
  readonly interestsSection: Locator;
  readonly interestsHint: Locator;

  // Inputs within interests
  readonly otherCheckbox: Locator;
  readonly otherText: Locator;

  // Actions
  readonly nextButton: Locator;

  constructor(page: Page) {
    this.page = page;

    this.dialog = page.getByRole('dialog');
    this.title = this.dialog.getByRole('heading', { name: 'Let us customise your feed' });

    // Якоримся на текст секции, чтобы корректно ограничить область поиска
    this.interestsSection = this.dialog.locator('div', {
      hasText: 'What areas are you interested in?',
    }).first();

    this.interestsHint = this.dialog.getByText(
      'Choose 3 or more topics to unlock a personalized content experience',
      { exact: true }
    );

    this.otherCheckbox = this.dialog.locator('#other');
    this.otherText = this.dialog.locator('div[contenteditable="true"]', {
      hasText: 'Write here about your interests',
    });

    this.nextButton = this.dialog.getByTestId('next');
  }

  async expectVisible(timeout = 10_000): Promise<void> {
    await expect.soft(this.dialog).toBeVisible({ timeout });
    await expect.soft(this.title).toBeVisible({ timeout });
  }

  async isVisible(timeout = 1_000): Promise<boolean> {
    try {
      await this.dialog.waitFor({ state: 'visible', timeout });
      return true;
    } catch {
      return false;
    }
  }

  async expectHidden(timeout = 10_000): Promise<void> {
    await expect.soft(this.dialog).toBeHidden({ timeout });
  }

  /**
   * Универсальный доступ к чекбоксу интереса по id.
   * Примеры: 'music', 'art_design', 'tech_science', 'other'
   */
  interestCheckbox(id: string): Locator {
    return this.dialog.getByText(id);
  }

  /**
   * Выбрать РОВНО 3 интереса (в первой секции).
   * - idList должен содержать ровно 3 значения.
   * - Если среди них 'other', можно передать otherTextValue для заполнения.
   */
  async chooseExactlyThreeInterests(
    idList: string[],
    options?: { otherTextValue?: string; timeout?: number }
  ): Promise<void> {
    const timeout = options?.timeout ?? 10_000;

    if (idList.length !== 3) {
      throw new Error(`chooseExactlyThreeInterests ожидает ровно 3 пункта, получено: ${idList.length}`);
    }

    // 1) Отмечаем нужные 3
    for (const id of idList) {
      const cb = this.interestCheckbox(id);
      await cb.scrollIntoViewIfNeeded();
      await cb.click({ timeout });
      await expect.soft(cb).toBeChecked({ timeout });
    }

    // 2) Если выбран other — заполним contenteditable
    if (idList.includes('other')) {
      const otherValue = options?.otherTextValue ?? 'Other interests';
      await this.otherText.scrollIntoViewIfNeeded();

      // contenteditable: используем click + fill через keyboard или evaluate.
      await this.otherText.click({ timeout });
      // Очистка (на случай если уже вводили)
      await this.page.keyboard.press(process.platform === 'darwin' ? 'Meta+A' : 'Control+A');
      await this.page.keyboard.type(otherValue);
    }
  }

  /**
   * Нажать Next (сохранить) и дождаться закрытия модалки.
   * Если у вас на Next не закрывается модалка, а меняется шаг внутри — замените ожидание.
   */
  async clickNextAndWaitClose(timeout = 10_000): Promise<void> {
    await expect.soft(this.nextButton).toBeEnabled({ timeout });
    await this.nextButton.click({ timeout });

    // Вариант 1: модалка закрывается
    await this.expectHidden(timeout);
  }

  /**
   * Альтернатива, если по Next модалка НЕ закрывается, а переходит на другой экран внутри модалки:
   * - ждём появления любого ожидаемого маркера следующего шага.
   */
  async clickNextAndWaitStep(marker: Locator, timeout = 10_000): Promise<void> {
    await this.expectVisible(timeout);
    await expect.soft(this.nextButton).toBeEnabled({ timeout });

    await this.nextButton.click({ timeout });
    await expect.soft(marker).toBeVisible({ timeout });
  }

  /**
   * Full-flow: выбрать 3 интереса и сохранить.
   */
  async chooseThreeAndSave(
    idList: UserCategory[],
    options?: { otherTextValue?: string; timeout?: number }
  ): Promise<void> {
    const timeout = options?.timeout ?? 10_000;
    await this.chooseExactlyThreeInterests(idList, options);
    await this.clickNextAndWaitClose(timeout);
  }
}
