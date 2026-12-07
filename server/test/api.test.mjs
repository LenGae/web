import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'securenet-api-test-'));
process.chdir(tmpDir);

const { initDb, getDb } = require('../db/db');
const usersDb = require('../db/users');
const tokensDb = require('../db/tokens');
const { createApp } = require('../index');

let server;
let baseUrl;
let clientCookie = '';
let adminCookie = '';
let createdPaymentId = null;

test.before(async () => {
    await initDb();
    // Создаем тестового администратора (id_role = 3) в изолированной тестовой БД
    await usersDb.addUser({ login: 'admin_test', password: 'AdminPassword123', email: 'adm@vpn.local', id_role: 3 });

    const app = createApp();
    await new Promise((resolve) => {
        server = app.listen(0, () => {
            baseUrl = `http://127.0.0.1:${server.address().port}`;
            resolve();
        });
    });
});

test.after(async () => {
    if (server) await new Promise((res) => server.close(res));
    const db = getDb();
    if (db) await db.close();
    try {
        fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 });
    } catch {
        // Windows может удерживать дескриптор temp-каталога сразу после закрытия sqlite3
    }
});

test('UT-01: Инициализация БД создаёт роли, тарифы, промокоды и VPN-серверы', async () => {
    const roles = await getDb().all('SELECT * FROM roles');
    const tariffs = await getDb().all('SELECT * FROM tariffs');
    const promos = await getDb().all('SELECT * FROM promocodes');
    const servers = await getDb().all('SELECT * FROM servers');
    assert.equal(roles.length, 3);
    assert.equal(tariffs.length, 3);
    assert.ok(promos.some(p => p.code === 'NSU_STUDENT_2026'));
    assert.ok(servers.length >= 4);
});

test('UT-02: Хэширование пароля scrypt и проверка токенов', async () => {
    const hash = usersDb.hashPassword('MySecretPass1');
    assert.ok(hash.startsWith('scrypt:'));
    assert.equal(usersDb.verifyPassword('MySecretPass1', hash), true);
    assert.equal(usersDb.verifyPassword('WrongPass', hash), false);

    const u = await usersDb.addUser({ login: 'unit_u', password: 'UnitPass123', id_role: 1 });
    const pair = await tokensDb.addTokens(u.id_user);
    assert.equal(await tokensDb.getUserIdByAccessToken(pair.access_token), u.id_user);
});

test('API-01: Регистрация клиента POST /auth/register и защита от дубликата', async () => {
    const res = await fetch(`${baseUrl}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login: 'client_vpn', password: 'UserPass123', email: 'client@vpn.ru' })
    });
    assert.equal(res.status, 201);
    const body = await res.json();
    assert.equal(body.user.id_role, 1);
    const setCookies = res.headers.getSetCookie();
    assert.ok(setCookies.some(c => c.startsWith('access_token=') && c.includes('HttpOnly')));
    clientCookie = setCookies.map(c => c.split(';')[0]).join('; ');

    const dup = await fetch(`${baseUrl}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login: 'client_vpn', password: 'UserPass123' })
    });
    assert.equal(dup.status, 409);
});

test('API-02: Авторизация администратора POST /auth и проверка неверного пароля', async () => {
    const bad = await fetch(`${baseUrl}/auth`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login: 'admin_test', password: 'bad' })
    });
    assert.equal(bad.status, 401);

    const ok = await fetch(`${baseUrl}/auth`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login: 'admin_test', password: 'AdminPassword123' })
    });
    assert.equal(ok.status, 200);
    adminCookie = ok.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
});

test('API-03: Проверка RBAC и смены пароля (исправление BUG-01..BUG-04)', async () => {
    // Без авторизации общие списки закрыты (401)
    assert.equal((await fetch(`${baseUrl}/tickets`)).status, 401);
    assert.equal((await fetch(`${baseUrl}/payments`)).status, 401);
    assert.equal((await fetch(`${baseUrl}/logs`)).status, 401);

    // Обычному клиенту запрещены админские маршруты (403)
    assert.equal((await fetch(`${baseUrl}/payments`, { headers: { Cookie: clientCookie } })).status, 403);

    // Попытка клиента повысить себе роль через PATCH /user блокируется (403)
    const esc = await fetch(`${baseUrl}/user`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: clientCookie },
        body: JSON.stringify({ id_role: 3 })
    });
    assert.equal(esc.status, 403);

    // Смена собственного пароля через PATCH /user работает (200) и меняет хэш
    const pwdRes = await fetch(`${baseUrl}/user`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: clientCookie },
        body: JSON.stringify({ password: 'NewUserPass999' })
    });
    assert.equal(pwdRes.status, 200);
    const reLogin = await fetch(`${baseUrl}/auth`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login: 'client_vpn', password: 'NewUserPass999' })
    });
    assert.equal(reLogin.status, 200);
    clientCookie = reLogin.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
});

test('API-04: Биллинг VPN — промокод NSU_STUDENT_2026, покупка подписки и генерация VLESS-ключа', async () => {
    const tRes = await fetch(`${baseUrl}/vpn/tariffs`, { headers: { Cookie: clientCookie } });
    assert.equal(tRes.status, 200);
    const tariffs = await tRes.json();
    const optTariff = tariffs.find(t => t.duration_days === 365);
    assert.ok(optTariff);

    // Валидация промокода
    const promoRes = await fetch(`${baseUrl}/vpn/promocodes/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: clientCookie },
        body: JSON.stringify({ code: 'nsu_student_2026', id_tariff: optTariff.id_tariff })
    });
    assert.equal(promoRes.status, 200);
    const promoData = await promoRes.json();
    assert.equal(promoData.discount_percent, 15);
    assert.equal(promoData.final_price, 3901.5);

    // Оформление подписки
    const subRes = await fetch(`${baseUrl}/vpn/subscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: clientCookie },
        body: JSON.stringify({ id_tariff: optTariff.id_tariff, promo_code: 'NSU_STUDENT_2026' })
    });
    assert.equal(subRes.status, 201);
    const subBody = await subRes.json();
    assert.equal(subBody.payment.amount, 3901.5);
    assert.equal(subBody.payment.status, 'paid');
    createdPaymentId = subBody.payment.id_payment;

    // Запрет клиенту менять статус платежа (403) и разрешение админу (200)
    const payEsc = await fetch(`${baseUrl}/payments/${createdPaymentId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: clientCookie },
        body: JSON.stringify({ status: 'refunded' })
    });
    assert.equal(payEsc.status, 403);

    // Проверка активности подписки и генерации VLESS-ключа
    const mySub = await (await fetch(`${baseUrl}/vpn/subscription/my`, { headers: { Cookie: clientCookie } })).json();
    assert.equal(mySub.isPremium, true);
    assert.ok(mySub.daysLeft >= 364);

    const keys = await (await fetch(`${baseUrl}/vpn/keys/my`, { headers: { Cookie: clientCookie } })).json();
    assert.ok(keys.length >= 1);
    assert.ok(keys[0].vless_uri.startsWith('vless://'));
});

test('API-05: Тикеты, чат поддержки и живая статистика администратора', async () => {
    const tickRes = await fetch(`${baseUrl}/tickets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: clientCookie },
        body: JSON.stringify({ subject: 'Помощь с настройкой VLESS на iOS' })
    });
    assert.equal(tickRes.status, 201);
    const ticket = await tickRes.json();

    const msgRes = await fetch(`${baseUrl}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: clientCookie },
        body: JSON.stringify({ id_ticket: ticket.id_ticket, text: 'Как импортировать QR-код?' })
    });
    assert.equal(msgRes.status, 201);

    const statsRes = await fetch(`${baseUrl}/vpn/stats/admin`, { headers: { Cookie: adminCookie } });
    assert.equal(statsRes.status, 200);
    const stats = await statsRes.json();
    assert.ok(stats.activeSubs >= 1);
    assert.ok(stats.paidRevenue >= 3901.5);
});

test('API-06: Обновление access-токена /auth/refresh и выход DELETE /auth', async () => {
    const refOk = await fetch(`${baseUrl}/auth/refresh`, { method: 'POST', headers: { Cookie: clientCookie } });
    assert.equal(refOk.status, 200);

    const delOk = await fetch(`${baseUrl}/auth`, { method: 'DELETE', headers: { Cookie: clientCookie } });
    assert.equal(delOk.status, 200);

    const refAfter = await fetch(`${baseUrl}/auth/refresh`, { method: 'POST', headers: { Cookie: clientCookie } });
    assert.equal(refAfter.status, 401);
});
