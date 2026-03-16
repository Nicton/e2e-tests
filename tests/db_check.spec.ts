// tests/db_check.spec.ts
import { test } from '@playwright/test';
import { SshConnection } from '../utils/SshMysqlDb';

test('Check DB Connection', async () => {
    console.log("🔍 Проверка подключения к БД...");
    console.log(`Контейнер: ${process.env.DB_CONTAINER_ID}`);

    try {
        const result = await SshConnection.queryToRaw("SELECT VERSION();", true);
        if (result) {
            console.log("✅ СВЯЗЬ УСТАНОВЛЕНА!");
            console.log("📦 Версия MySQL:", result.trim());
        } else {
            throw new Error("Запрос вернул пустой результат");
        }
    } catch (error: any) {
        console.error("❌ ОШИБКА ПОДКЛЮЧЕНИЯ:");
        console.error(error.message);
        throw error; // Чтобы тест пометился красным, если связи нет
    }
});