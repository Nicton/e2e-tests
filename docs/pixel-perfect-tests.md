# Pixel-perfect visual tests

Сделано как отдельный поток на Playwright snapshots.

## Что реализовано

- Один сквозной тест `tests/pixel-perfect.visual.spec.ts`.
- Маршрут: `home -> channels -> my channels -> create channel`.
- На каждом экране делается full-page скрин и сравнение с эталоном.
- Порог отклонения: `5%` (`maxDiffPixelRatio = 0.05`).
- Проверки soft: тест продолжает делать следующие скрины даже при отличиях.
- В конце тест падает сводным фейлом, если были визуальные расхождения.

## Матрица конфигураций

Конфиг: `playwright.visual.config.ts`.

По умолчанию прогоняет:
- Devices: `desktop,mobile,tablet`
- Browsers: `chrome,firefox,safari` (safari = webkit)
- Widths: `1920,1600,1440,1280,1100,960,590,430,320`

## Команды

```bash
# Запуск visual regression (локально)
npm run test:visual

# Обновить эталоны (принять новые скрины)
npm run test:visual:update

# Открыть HTML-отчёт
npm run report:visual

# Запуск с Telegram-логом/артефактами
npm run test:visual:run
```

## Кастомный набор конфигураций (как ты просил)

Можно передать **конкретные комбинации**, без полного декартова произведения.

Формат 1 (читаемый):
```bash
VISUAL_CONFIGS_INPUT="(chrome,320x320,desktop),(firefox,1920x1080,desktop)" npm run test:visual:custom
```

Формат 2 (технический):
```bash
VISUAL_CONFIGS="chrome:320x320:desktop;firefox:1920x1080:desktop" npm run test:visual
```

Поддержка браузеров: `chrome/chromium`, `firefox`, `safari/webkit`.

## Полезные ENV-переменные

```bash
# Ограничить матрицу (если VISUAL_CONFIGS не задан)
VISUAL_BROWSERS=chrome,firefox
VISUAL_DEVICES=desktop,mobile
VISUAL_WIDTHS=1440,1280
VISUAL_WORKERS=1

# Кастомный порог (по умолчанию 0.05 = 5%)
VISUAL_MAX_DIFF_RATIO=0.05
```

## Где лежат артефакты

- Baselines (эталоны): папка `tests/pixel-perfect.visual.spec.ts-snapshots/`
- Diff/actual при падении: в `test-results/...`
- JUnit для CI: `test-results/junit-visual.xml`
- JSON результаты: `test-results/visual-results.json`
- Markdown summary: `openclaw-test-runs/visual-summary-*.md`
