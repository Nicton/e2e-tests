# Dockerfile
FROM mcr.microsoft.com/playwright:v1.57.0-jammy

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

RUN mkdir -p test-results playwright-report

ENV CI=true

CMD ["bash", "-lc", "npx playwright test"]
