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

type ExplicitVisualConfig = {
  browserName: 'chromium' | 'firefox' | 'webkit';
  deviceKind: 'desktop' | 'mobile' | 'tablet';
  viewport: { width: number; height: number };
};

function resolveEnvTokens(raw: string): string {
  let out = raw;

  // ${VAR}
  out = out.replace(/\$\{([A-Za-z_][A-Za-z0-9_]*)\}/g, (_m, name) => process.env[name] ?? '');
  // $VAR
  out = out.replace(/\$([A-Za-z_][A-Za-z0-9_]*)/g, (_m, name) => process.env[name] ?? '');
  return out;
}

function parseExplicitConfigs(raw: string | undefined): ExplicitVisualConfig[] {
  if (!raw?.trim()) return [];
  const resolved = resolveEnvTokens(raw).trim();
  if (!resolved) return [];

  const normalizeBrowser = (v: string): 'chromium' | 'firefox' | 'webkit' => {
    const b = v.trim().toLowerCase();
    if (b === 'chrome' || b === 'chromium') return 'chromium';
    if (b === 'firefox' || b === 'ff') return 'firefox';
    if (b === 'safari' || b === 'webkit') return 'webkit';
    throw new Error(`Unsupported browser in VISUAL_CONFIGS: ${v}`);
  };

  const normalizeDevice = (v: string): 'desktop' | 'mobile' | 'tablet' => {
    const d = v.trim().toLowerCase();
    if (d === 'desktop' || d === 'pc') return 'desktop';
    if (d === 'mobile' || d === 'phone') return 'mobile';
    if (d === 'tablet' || d === 'ipad') return 'tablet';
    throw new Error(`Unsupported device in VISUAL_CONFIGS: ${v}`);
  };

  // Supports both:
  // 1) "(chrome,320x320,desktop),(firefox,1920x1080,desktop)"
  // 2) "chrome:320x320:desktop;firefox:1920x1080:desktop"
  const tupleMatches = [...resolved.matchAll(/\(\s*([^,]+?)\s*,\s*(\d+)\s*[x*]\s*(\d+)\s*,\s*([^\)]+?)\s*\)/gi)];
  const chunks = tupleMatches.length
    ? tupleMatches.map((m) => [m[1], m[2], m[3], m[4]])
    : resolved
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => {
          const [browser, size, device] = s.split(':').map((x) => x.trim());
          const [w, h] = (size || '').toLowerCase().split('x');
          return [browser, w, h, device];
        });

  return chunks.map(([browser, w, h, device]) => {
    const width = Number(w);
    const height = Number(h);
    if (!Number.isFinite(width) || !Number.isFinite(height) || width < 320 || height < 320) {
      throw new Error(`Invalid viewport in VISUAL_CONFIGS: ${browser}, ${w}x${h}, ${device}`);
    }

    return {
      browserName: normalizeBrowser(browser),
      deviceKind: normalizeDevice(device),
      viewport: applyHeightLimits({ width, height }),
    };
  });
}

const smallScreenWidthThreshold = Number(process.env.VISUAL_SMALL_SCREEN_MAX_WIDTH || 590);
const smallScreenMaxHeight = Number(process.env.VISUAL_SMALL_SCREEN_MAX_HEIGHT || 900);
const globalMinHeight = Number(process.env.VISUAL_MIN_HEIGHT || 320);
const globalMaxHeight = Number(process.env.VISUAL_MAX_HEIGHT || 1600);

function applyHeightLimits(viewport: { width: number; height: number }) {
  let height = viewport.height;

  if (viewport.width <= smallScreenWidthThreshold) {
    height = Math.min(height, smallScreenMaxHeight);
  }

  height = Math.max(height, globalMinHeight);
  height = Math.min(height, globalMaxHeight);

  return { width: viewport.width, height };
}

function viewportFor(deviceKind: string, width: number) {
  if (deviceKind === 'mobile') return applyHeightLimits({ width, height: Math.round(width * 2.05) });
  if (deviceKind === 'tablet') return applyHeightLimits({ width, height: Math.round(width * 1.35) });
  return applyHeightLimits({ width, height: Math.round(width * 0.75) });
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

const explicitConfigs = parseExplicitConfigs(process.env.VISUAL_CONFIGS);

const projects: Project[] = [];
if (explicitConfigs.length > 0) {
  for (const cfg of explicitConfigs) {
    projects.push({
      name: `visual:${cfg.browserName}:${cfg.deviceKind}:${cfg.viewport.width}x${cfg.viewport.height}`,
      testMatch: /.*\.visual\.spec\.ts/,
      dependencies: ['setup'],
      use: {
        ...deviceProfile(cfg.deviceKind),
        browserName: cfg.browserName,
        baseURL,
        viewport: cfg.viewport,
        ignoreHTTPSErrors: true,
      },
    });
  }
} else {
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
    ['json', { outputFile: 'test-results/visual-results.json' }],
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
