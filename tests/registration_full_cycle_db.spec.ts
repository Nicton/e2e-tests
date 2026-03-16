import { test, expect } from '@playwright/test';
import { SignUpPage } from '../pages/SignUpPage';
import { DbService } from '../utils/DbService';

test.describe('Smoke: Регистрация и Авторизация', () => {
  const dbService = new DbService();

  test('Кейс #1: Полный цикл регистрации с активацией через БД', async ({ page }) => {
    const signUpPage = new SignUpPage(page);
    
    // Генерируем уникальный email, чтобы не чистить базу вручную
    const uniqueId = Date.now();
    const testEmail = `dev+aleks${uniqueId}@sociala.com`;
    const testPass = 'Qwerty12345!';

    // 1. Работа с UI: Регистрация
    await signUpPage.open();
    await signUpPage.fillStep1(testEmail);
    await signUpPage.fillStep2('Aleks', 'Tester', testPass);
    await signUpPage.verifySuccess();

    // 2. Работа с БД: Активация (Обход Mailpit)
    console.log('🛠️ Активирую пользователя в БД...');
    await dbService.verifyUserEmail(testEmail);

    // 3. Синхронизация: Убираем модалку "Accept terms" через релоад
    // Это особенность стейджа — фронт увидит статус из БД только после обновления
    console.log('🔄 Перезагрузка страницы для обхода блокирующих модалок...');
    await page.reload({ waitUntil: 'networkidle' });

    // 4. Финальная проверка: Мы внутри системы
    // Проверяем, что нет формы логина и есть элементы профиля
    await expect(page).not.toHaveURL(/.*\/auth\//);
    const userAvatar = page.locator('.user-avatar, .profile-image, [class*="avatar"]').first();
    await expect(userAvatar).toBeVisible({ timeout: 15000 });

    console.log('🎉 Кейс #1 пройден: Юзер создан, активирован и авторизован!');
  });
});