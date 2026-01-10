<!-- README.md -->

```bash
npm i
npm run pw:install
npm test

1. Перед началом нужно заполнить все пустые переменные в env-файле, кроме DB_NAME. DB_NAME заполнится самостоятельно
2. Команда для старта и отчета = npx playwright test; npx playwright show-report
3. Для запуска в докере - docker-compose up -d Важно: Заранее заполнить значения в env-файле