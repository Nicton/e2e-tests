import { BrowserContext, Page } from '@playwright/test';

export type ReferralActor = {
  email: string;
  context: BrowserContext;
  page: Page;
};

