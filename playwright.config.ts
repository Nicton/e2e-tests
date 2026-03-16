import { defineConfig } from "@playwright/test";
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

export default defineConfig({
    reporter: [
        ["html", { open: "never" }],
        ["list"],
        ["junit", { outputFile: "test-results/junit.xml" }]
    ],
    use: {
        permissions: ['clipboard-read', 'clipboard-write'],
        screenshot: "only-on-failure",
        video: "retain-on-failure",
        trace: "retain-on-failure",
        testIdAttribute: 'data-testid'
    },
    timeout: 90000,
    projects: [
        {
            name: "setup",
            testMatch: /.*\.setup\.ts/,
        },
        {
            name: "e2e",
            testMatch: /.*\.spec\.ts/,
            dependencies: ["setup"],
            use: {
                baseURL: "https://alpha.sociala.online",
                storageState: "storage/Creator.json",
            },
        },
    ],
});