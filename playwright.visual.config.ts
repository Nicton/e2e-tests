import { defineConfig, devices, type PlaywrightTestConfig, type Project } from '@playwright/test';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

function findEnvFile(startDir = process.cwd()): string | undefined {
  let dir = startDir;
  for (let i = 0; i < 8; i++) {
    for (const name of ['.env', 'env']) {
      const p = path.join(dir, name);
      if (fs.existsSync(p)) return p;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return undefined;
}

const envFile = findEnvFile();
if (!envFile) {
  throw new Error(`Env file not found (.env or env). Start dir: ${process.cwd()}`);
}
dotenv.config({ path: envFile });

const environment = process.env.ENVIRONMENT?.trim() || 'alpha';
const baseURL = `https://${environment}.sociala.online`;

const browserMap = {
  chrome: 'chromium',
  chromium: 'chromium',
  firefox: 'firefox',
  safari: 'webkit',
  webkit: 'webkit',
} as const;

const requestedBrowsers = (process.env.VISUAL_BROWSERS || 'chrome,firefox,safari')
  .split(',')
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean)
  .map((b) => browserMap[b as keyof typeof browserMap] ?? b)
  .filter((b): b is 'chromium' | 'firefox' | 'webkit' => ['chromium', 'firefox', 'webkit'].includes(b));

const requestedDevices = (process.env.VISUAL_DEVICES || 'desktop,mobile,tablet')
  .split(',')
  .map((s) => s.trim().toLowerCase())
  .filter((d) => ['desktop', 'mobile', 'tablet'].includes(d));

const requestedWidths = (process.env.VISUAL_WIDTHS || '1920,1600,1440,1280,1100,960,590,430,320')
  .split(',')
  .map((x) => Number(x.trim()))
  .filter((n) => Number.isFinite(n) && n >= 320);

function viewportFor(deviceKind: string, width: number) {
  if (deviceKind === 'mobile') return { width, height: Math.round(width * 2.05) };
  if (deviceKind === 'tablet') return { width, height: Math.round(width * 1.35) };
  return { width, height: Math.round(width * 0.75) };
}

function deviceProfile(deviceKind: string) {
  if (deviceKind === 'mobile') {
    return { ...devices['iPhone 13'], isMobile: true, hasTouch: true };
  }
  if (deviceKind === 'tablet') {
    return { ...devices['iPad (gen 7)'], isMobile: false, hasTouch: true };
  }
  return { ...devices['Desktop Chrome'], isMobile: false, hasTouch: false };
}

const projects: Project[] = [];
for (const browserName of requestedBrowsers) {
  for (const deviceKind of requestedDevices) {
    for (const width of requestedWidths) {
      const viewport = viewportFor(deviceKind, width);
      const name = `visual:${browserName}:${deviceKind}:${width}`;
      projects.push({
        name,
        testMatch: /.*\.visual\.spec\.ts/,
        dependencies: ['setup'],
        use: {
          ...deviceProfile(deviceKind),
          browserName,
          baseURL,
          viewport,
          ignoreHTTPSErrors: true,
        },
      });
    }
  }
}

const config: PlaywrightTestConfig = defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: Number(process.env.VISUAL_WORKERS || 2),
  timeout: Number(process.env.VISUAL_TIMEOUT_MS || 120_000),
  expect: {
    timeout: 10_000,
    toHaveScreenshot: {
      maxDiffPixelRatio: Number(process.env.VISUAL_MAX_DIFF_RATIO || 0.05),
      animations: 'disabled',
      caret: 'hide',
      scale: 'css',
    },
  },
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'playwright-report-visual' }],
    ['junit', { outputFile: 'test-results/junit-visual.xml' }],
  ],
  use: {
    screenshot: 'off',
    trace: 'retain-on-failure',
    video: 'off',
  },
  projects: [
    {
      name: 'setup',
      testMatch: /.*\.setup\.ts/,
      use: { baseURL },
    },
    ...projects,
  ],
});

export default config;
