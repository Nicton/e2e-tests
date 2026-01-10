# Dockerfile
# Переписан так, чтобы:
# - всегда использовалась версия Playwright из твоего package-lock, а не "подкачка" через npx
# - были созданы директории для артефактов
# - запуск был "как в проекте" (npx playwright test), без forced junit
FROM mcr.microsoft.com/playwright:v1.41.1-focal

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

RUN mkdir -p test-results playwright-report

ENV CI=true

CMD ["bash", "-lc", "npx playwright test"]
