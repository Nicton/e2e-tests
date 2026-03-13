import { chromium } from '@playwright/test';
import fs from 'node:fs';

const url = process.env.SOCIALA_URL || 'https://sociala.com/';
const outPath = process.env.OUT || 'scripts/tmp/sociala_com_snapshot.html';

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();

await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 });
await page.waitForTimeout(3_000);

const selector = 'div.relative.w-full.flex.flex-col.flex-1.min-h-0';
const html = await page.locator(selector).first().evaluate((el) => el.outerHTML).catch(() => null);

if (!html) {
  const body = await page.content();
  fs.writeFileSync(outPath, body);
  console.error(`Selector not found: ${selector}. Wrote full page to ${outPath}`);
} else {
  fs.writeFileSync(outPath, html);
  console.log(`Wrote selector snapshot to ${outPath}`);
}

await browser.close();
