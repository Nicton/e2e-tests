import { expect, Locator, Page } from "@playwright/test";

export class ChannelRequestsPage {
  [x: string]: any;
  readonly page: Page;

  // Page-level locators
  readonly root: Locator;
  readonly title: Locator;
  readonly searchInput: Locator;

  constructor(page: Page) {
    this.page = page;

    this.root = page.locator(".channel-requests-page");
    this.title = page.locator(".channel-requests-page__title", { hasText: "Requests" });

    // На странице два инпута (pl-l и pl-s). Берём видимый.
    this.searchInput = page
      .locator('.info-bar__search input.form-input[placeholder*="Search"]')
      .filter({ has: page.locator(":visible") })
      .first();
  }

  async expectLoaded(): Promise<void> {
    await expect.soft(this.root).toBeVisible();
    await expect.soft(this.title).toBeVisible();
  }

  // ===== Helpers =====
  userItemByName(name: string): Locator {
    return this.page.locator(`.user-item[data-name="${CSS.escape(name)}"]`);
  }

  userNameLink(name: string): Locator {
    return this.userItemByName(name).locator("a.user-item__name");
  }

  userAvatarLink(name: string): Locator {
    return this.userItemByName(name).locator("a.user-item__avatar");
  }

  async acceptAll() {
    const acceptButtons = await this.page.locator(".requests-control__btn-accept").all();
    acceptButtons.forEach(async (element: { click: () => void; }) => {
      element.click();
    });
  }

  acceptButton(name: string): Locator {
    return this.userItemByName(name).locator(".requests-control__btn-accept");
  }

  rejectButton(name: string): Locator {
    return this.userItemByName(name).locator(".requests-control__btn-reject");
  }

  actionsDotsButton(name: string): Locator {
    return this.userItemByName(name).locator(".requests-control__actions-btn");
  }

  blockButtonInMenu(name: string): Locator {
    // Кнопка находится в .requests-control__menu-box внутри этого user-item
    return this.userItemByName(name).locator(".requests-control__menu-box .requests-control__menu-item-btn", {
      hasText: "Block",
    });
  }

  // ===== Actions =====
  async search(term: string): Promise<void> {
    await this.searchInput.fill(term);
  }

  async acceptByUserName(displayName: string): Promise<void> {
    const item = this.userItemByName(displayName);
    await expect.soft(item).toBeVisible();

    await this.acceptButton(displayName).click();

    // Обычно после Accept запись исчезает из списка.
    await expect.soft(item).toBeHidden({ timeout: 10_000 });
  }

  async rejectByUserName(displayName: string): Promise<void> {
    const item = this.userItemByName(displayName);
    await expect.soft(item).toBeVisible();

    await this.rejectButton(displayName).click();

    await expect.soft(item).toBeHidden({ timeout: 10_000 });
  }

  async openActionsMenu(displayName: string): Promise<void> {
    await this.actionsDotsButton(displayName).click();

    // Важно: меню может быть скрыто стилями до открытия.
    await expect.soft(this.blockButtonInMenu(displayName)).toBeVisible();
  }

  async blockByUserName(displayName: string): Promise<void> {
    await this.openActionsMenu(displayName);
    await this.blockButtonInMenu(displayName).click();

    // Дальше у тебя откроется модалка block-user-modal — здесь можно
    // добавить отдельный Page Object для модалки и подтвердить блок.
  }

  async goToUserProfile(displayName: string): Promise<void> {
    const link = this.userNameLink(displayName);
    await expect.soft(link).toBeVisible();

    // Надёжный переход: дождаться навигации.
    await Promise.all([
      this.page.waitForURL(/\/@.+\?dk=/, { timeout: 10_000 }),
      link.click(),
    ]);
  }
}
