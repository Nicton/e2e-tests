import test, { Browser, BrowserContext, Page } from "@playwright/test";
import { promises as fs } from "fs";

export type ActorName = "Creator" | "Viewer" | "Anonim";

export class MultiUser {
    private readonly contexts = new Map<ActorName, BrowserContext>();
    private readonly pages = new Map<ActorName, Page>();
    public readonly userIds = new Map<ActorName, string>();

    constructor(private readonly browser: Browser) { }

    async add(
        name: ActorName,
        options: {
            storageState?: string; // путь к файлу storageState
            login?: (page: Page) => Promise<void>; // если нет storageState — можно залогиниться
        } = {}
    ) {
        const context = await this.browser.newContext({
            storageState: options.storageState,
        });

        const origin = `https://${process.env.ENVIRONMENT}.sociala.online`;
        const browserName = this.browser.browserType().name();

        // Clipboard permissions differ across engines.
        // Avoid noisy warnings/failures on Firefox/WebKit in visual runs.
        if (browserName === 'chromium') {
            await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin });
        } else if (browserName === 'firefox') {
            try {
                await context.grantPermissions(["clipboard-write"], { origin });
            } catch {
                // optional for tests that don't depend on clipboard
            }
        }

        const page = await context.newPage();

        // Если storageState не задан — выполняем login, при желании сохраняем state снаружи
        if (!options.storageState && options.login) {
            await options.login(page);
        }

        this.contexts.set(name, context);
        this.pages.set(name, page);

        this.userIds.set(name, "");
        if (options.storageState) {
            const raw = await fs.readFile(options.storageState, "utf-8");
            const state = JSON.parse(raw);

            const originEntry = state.origins.find((o: { origin: string; }) => o.origin === origin);
            if (originEntry) {
                const lsEntry = originEntry.localStorage.find((i: { name: string; }) => i.name === "sociala_session_state");
                if (lsEntry) {
                    const sessionState = JSON.parse(lsEntry.value) as { userId?: string };
                    if (sessionState.userId) {
                        this.userIds.set(name, sessionState.userId);
                    }
                }
            }
        }
    }

    userId(name: ActorName): string {
        const id = this.userIds.get(name);
        if (id == null) throw new Error(`userId for ${name} not initialized. Call add("${name}") first.`);
        return id;
    }

    page(name: ActorName): Page {
        const p = this.pages.get(name);
        if (!p) throw new Error(`Page for ${name} not initialized. Call add("${name}") first.`);
        return p;
    }

    async as<T>(
        name: ActorName,
        stepTitle: string,
        fn: (page: Page) => Promise<T>
    ): Promise<T> {
        const page = this.page(name);
        return await test.step(`[${name}] ${stepTitle}`, async () => fn(page));
    }

    async close() {
        // Закрываем контексты (страницы закроются вместе с ними)
        await Promise.all([...this.contexts.values()].map((c) => c.close()));
    }
}