import { Page, Locator } from '@playwright/test';

export class AccountInfoPage {
  readonly page: Page;
  readonly usernameInput: Locator;
  readonly firstNameInput: Locator;
  readonly lastNameInput: Locator;
  readonly bioTextArea: Locator;
  readonly websiteInput: Locator;
  readonly phoneInput: Locator;
  readonly saveButton: Locator;

  readonly basicInfoSection: Locator;
  readonly personalDetailsSection: Locator;

  readonly categoriesInput: Locator;
  readonly categoriesControl: Locator;

  readonly locationInput: Locator;
  readonly locationControl: Locator;

  readonly birthdayDayCombobox: Locator;
  readonly birthdayMonthCombobox: Locator;
  readonly birthdayYearCombobox: Locator;

  constructor(page: Page) {
    this.page = page;

    this.usernameInput = page.locator('input[name="username"]:visible').first();
    this.firstNameInput = page.locator('input[name="fname"]:visible').first();
    this.lastNameInput = page.locator('input[name="lname"]:visible').first();
    this.bioTextArea = page.locator('textarea[name="bioname"]');
    this.websiteInput = page.locator('input[name="link_1"]');
    this.phoneInput = page.locator('input[name="phone"]');

    this.saveButton = page.getByTestId('save-button').or(
      page.getByRole('button', { name: /^save$/i })
    );

    this.basicInfoSection = page.locator('div').filter({
      has: page.getByText('Basic info', { exact: true }),
    }).first();

    this.personalDetailsSection = page.locator('div').filter({
      has: page.getByText('Personal details', { exact: true }),
    }).first();

    const categoriesRow = this.basicInfoSection.locator('div').filter({
      has: page.getByText('Profile categories*', { exact: true }),
    }).first();

    this.categoriesInput = categoriesRow.locator('input[id^="react-select-"][id$="-input"]').first();
    this.categoriesControl = categoriesRow.locator('div[class*="-control"]').first();

    const locationRow = this.personalDetailsSection.locator('div').filter({
      has: page.getByText('Location*', { exact: true }),
    }).first();

    this.locationInput = locationRow.locator('input[id^="react-select-"][id$="-input"]').first();
    this.locationControl = locationRow.locator('div[class*="-control"]').first();

    // В твоём DOM после Location идут Day, Month, Year combobox
    this.birthdayDayCombobox = this.personalDetailsSection.getByRole('combobox').nth(1);
    this.birthdayMonthCombobox = this.personalDetailsSection.getByRole('combobox').nth(2);
    this.birthdayYearCombobox = this.personalDetailsSection.getByRole('combobox').nth(3);
  }

  async open() {
    await this.page.goto('/user/profile?dk=3bX'); // если не работает — верни dk
  }
}
