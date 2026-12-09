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
let clientUserId = null;
let createdTicketId = null;
let createdKeyId = null;
let createdPromoId = null;

// ---------- helpers ----------
const post = (url, body, cookie) =>
    fetch(`${baseUrl}${url}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body)
    });
const patch = (url, body, cookie) =>
    fetch(`${baseUrl}${url}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body)
    });
const del = (url, cookie) =>
    fetch(`${baseUrl}${url}`, { method: 'DELETE', headers: cookie ? { Cookie: cookie } : {} });
const get = (url, cookie) =>
    fetch(`${baseUrl}${url}`, { headers: cookie ? { Cookie: cookie } : {} });
const cookieFrom = (res) =>
    res.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');

// ---------- setup / teardown ----------
test.before(async () => {
    await initDb();
    await usersDb.addUser({ login: 'admin_test', password: 'AdminPassword123', email: 'adm@vpn.local', id_role: 3 });
    // второй админ для проверки «нельзя удалить единственного админа» и т.п.
    await usersDb.addUser({ login: 'manager_test', password: 'ManagerPass123', email: 'mgr@vpn.local', id_role: 2 });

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
    } catch { /* Windows может держать дескриптор */ }
});

// ============================================================
// БЛОК 1. БД / утилиты (UT-01 .. UT-04)
// ============================================================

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

test('UT-03: Соль хэша уникальна — одинаковые пароли дают разные хэши', () => {
    const h1 = usersDb.hashPassword('SamePass123');
    const h2 = usersDb.hashPassword('SamePass123');
    assert.notEqual(h1, h2);
    assert.equal(usersDb.verifyPassword('SamePass123', h1), true);
    assert.equal(usersDb.verifyPassword('SamePass123', h2), true);
});

test('UT-04: getUserIdByAccessToken возвращает null для невалидного токена', async () => {
    assert.equal(await tokensDb.getUserIdByAccessToken('definitely-not-a-token'), null);
    assert.equal(await tokensDb.getUserIdByAccessToken(''), null);
});

// ============================================================
// БЛОК 2. Регистрация / аутентификация (API-01 .. API-05)
// ============================================================

test('API-01: Регистрация клиента POST /auth/register и защита от дубликата', async () => {
    const res = await post('/auth/register', { login: 'client_vpn', password: 'UserPass123', email: 'client@vpn.ru' });
    assert.equal(res.status, 201);
    const body = await res.json();
    assert.equal(body.user.id_role, 1);
    clientUserId = body.user.id_user;
    const setCookies = res.headers.getSetCookie();
    assert.ok(setCookies.some(c => c.startsWith('access_token=') && c.includes('HttpOnly')));
    clientCookie = cookieFrom(res);

    const dup = await post('/auth/register', { login: 'client_vpn', password: 'UserPass123' });
    assert.equal(dup.status, 409);
});

test('API-02: Регистрация без пароля/логина возвращает 400', async () => {
    assert.equal((await post('/auth/register', { login: 'no_pwd' })).status, 400);
    assert.equal((await post('/auth/register', { password: 'OnlyPass123' })).status, 400);
    assert.equal((await post('/auth/register', { login: 'x', password: 'y' })).status, 400); // слишком короткие
});

test('API-03: Авторизация администратора POST /auth и проверка неверного пароля', async () => {
    const bad = await post('/auth', { login: 'admin_test', password: 'bad' });
    assert.equal(bad.status, 401);
    const unknown = await post('/auth', { login: 'nobody', password: 'any' });
    assert.equal(unknown.status, 401);

    const ok = await post('/auth', { login: 'admin_test', password: 'AdminPassword123' });
    assert.equal(ok.status, 200);
    adminCookie = cookieFrom(ok);
    assert.ok(adminCookie.includes('access_token='));
});

test('API-04: Проверка RBAC и смены пароля (BUG-01..BUG-04)', async () => {
    assert.equal((await get('/tickets')).status, 401);
    assert.equal((await get('/payments')).status, 401);
    assert.equal((await get('/logs')).status, 401);

    assert.equal((await get('/payments', clientCookie)).status, 403);

    const esc = await patch('/user', { id_role: 3 }, clientCookie);
    assert.equal(esc.status, 403);

    const pwdRes = await patch('/user', { password: 'NewUserPass999' }, clientCookie);
    assert.equal(pwdRes.status, 200);

    const reLogin = await post('/auth', { login: 'client_vpn', password: 'NewUserPass999' });
    assert.equal(reLogin.status, 200);
    clientCookie = cookieFrom(reLogin);

    // старый пароль больше не работает
    const oldLogin = await post('/auth', { login: 'client_vpn', password: 'UserPass123' });
    assert.equal(oldLogin.status, 401);
});

test('API-05: GET /user/me возвращает профиль без password_hash', async () => {
    const res = await get('/user/me', clientCookie);
    assert.equal(res.status, 200);
    const me = await res.json();
    assert.equal(me.login, 'client_vpn');
    assert.equal(me.password_hash, undefined);
    assert.equal(me.password, undefined);
});

// ============================================================
// БЛОК 3. Биллинг (API-06 .. API-12)
// ============================================================

test('API-06: Список тарифов доступен клиенту и содержит 3 записи', async () => {
    const res = await get('/vpn/tariffs', clientCookie);
    assert.equal(res.status, 200);
    const list = await res.json();
    assert.ok(Array.isArray(list));
    assert.equal(list.length, 3);
});

test('API-07: Промокод NSU_STUDENT_2026, покупка подписки и VLESS-ключ', async () => {
    const tariffs = await (await get('/vpn/tariffs', clientCookie)).json();
    const optTariff = tariffs.find(t => t.duration_days === 365);
    assert.ok(optTariff);

    const promoRes = await post('/vpn/promocodes/validate',
        { code: 'nsu_student_2026', id_tariff: optTariff.id_tariff }, clientCookie);
    assert.equal(promoRes.status, 200);
    const promoData = await promoRes.json();
    assert.equal(promoData.discount_percent, 15);
    assert.equal(promoData.final_price, 3901.5);

    const subRes = await post('/vpn/subscribe',
        { id_tariff: optTariff.id_tariff, promo_code: 'NSU_STUDENT_2026' }, clientCookie);
    assert.equal(subRes.status, 201);
    const subBody = await subRes.json();
    assert.equal(subBody.payment.amount, 3901.5);
    assert.equal(subBody.payment.status, 'paid');
    createdPaymentId = subBody.payment.id_payment;

    const payEsc = await patch(`/payments/${createdPaymentId}/status`, { status: 'refunded' }, clientCookie);
    assert.equal(payEsc.status, 403);

    const mySub = await (await get('/vpn/subscription/my', clientCookie)).json();
    assert.equal(mySub.isPremium, true);
    assert.ok(mySub.daysLeft >= 364);

    const keys = await (await get('/vpn/keys/my', clientCookie)).json();
    assert.ok(keys.length >= 1);
    assert.ok(keys[0].vless_uri.startsWith('vless://'));
    createdKeyId = keys[0].id_key;
});

test('API-08: Невалидный/просроченный промокод возвращает 4xx', async () => {
    const tariffs = await (await get('/vpn/tariffs', clientCookie)).json();
    const bad = await post('/vpn/promocodes/validate',
        { code: 'NOT_EXIST', id_tariff: tariffs[0].id_tariff }, clientCookie);
    assert.equal(bad.status, 404);

    const empty = await post('/vpn/promocodes/validate',
        { code: '', id_tariff: tariffs[0].id_tariff }, clientCookie);
    assert.equal(empty.status, 400);
});

test('API-09: Покупка тарифа без промокода проходит по полной цене', async () => {
    const tariffs = await (await get('/vpn/tariffs', clientCookie)).json();
    const monthTariff = tariffs.find(t => t.duration_days === 30);
    assert.ok(monthTariff);

    const res = await post('/vpn/subscribe', { id_tariff: monthTariff.id_tariff }, clientCookie);
    assert.equal(res.status, 201);
    const body = await res.json();
    assert.equal(body.payment.amount, monthTariff.price);
    assert.equal(body.payment.status, 'paid');
});

test('API-10: Покупка несуществующего тарифа даёт 400/404', async () => {
    const res = await post('/vpn/subscribe', { id_tariff: 999999 }, clientCookie);
    assert.ok([400, 404].includes(res.status));
});

test('API-11: Смена статуса платежа админом (paid -> refunded)', async () => {
    const res = await patch(`/payments/${createdPaymentId}/status`, { status: 'refunded' }, adminCookie);
    assert.equal(res.status, 200);

    const payments = await (await get('/payments', adminCookie)).json();
    const p = payments.find(x => x.id_payment === createdPaymentId);
    assert.equal(p.status, 'refunded');
});

test('API-12: Невалидный статус платежа отклоняется', async () => {
    const res = await patch(`/payments/${createdPaymentId}/status`, { status: 'nonsense' }, adminCookie);
    assert.equal(res.status, 400);
});

// ============================================================
// БЛОК 4. Тикеты и чат (API-13 .. API-17)
// ============================================================

test('API-13: Клиент создаёт тикет и сообщение, админ их видит', async () => {
    const tickRes = await post('/tickets', { subject: 'Помощь с настройкой VLESS на iOS' }, clientCookie);
    assert.equal(tickRes.status, 201);
    const ticket = await tickRes.json();
    createdTicketId = ticket.id_ticket;

    const msgRes = await post('/messages',
        { id_ticket: ticket.id_ticket, text: 'Как импортировать QR-код?' }, clientCookie);
    assert.equal(msgRes.status, 201);

    const stats = await (await get('/vpn/stats/admin', adminCookie)).json();
    assert.ok(stats.activeSubs >= 1);
    assert.ok(stats.paidRevenue >= 3901.5);
});

test('API-14: Клиент НЕ видит тикеты другого клиента (403/404)', async () => {
    // второй клиент
    const reg = await post('/auth/register',
        { login: 'client_two', password: 'UserTwo12345', email: 'two@vpn.ru' });
    const otherCookie = cookieFrom(reg);
    const res = await get(`/tickets/${createdTicketId}/messages`, otherCookie);
    assert.ok([403, 404].includes(res.status));
});

test('API-15: Создание тикета без subject даёт 400', async () => {
    const res = await post('/tickets', {}, clientCookie);
    assert.equal(res.status, 400);
});

test('API-16: Сообщение в несуществующий тикет отклоняется', async () => {
    const res = await post('/messages', { id_ticket: 999999, text: 'hi' }, clientCookie);
    assert.ok([400, 404].includes(res.status));
});

test('API-17: Админ закрывает тикет (PATCH /tickets/:id)', async () => {
    const res = await patch(`/tickets/${createdTicketId}`, { status: 'closed' }, adminCookie);
    assert.ok([200, 204].includes(res.status));
    const list = await (await get('/tickets', adminCookie)).json();
    const t = list.find(x => x.id_ticket === createdTicketId);
    if (t) assert.equal(t.status, 'closed');
});

// ============================================================
// БЛОК 5. Ключи / подписка (API-18 .. API-21)
// ============================================================

test('API-18: Клиент видит только свои ключи', async () => {
    const keys = await (await get('/vpn/keys/my', clientCookie)).json();
    assert.ok(Array.isArray(keys));
    keys.forEach(k => assert.ok(k.vless_uri.startsWith('vless://')));
});

test('API-19: Удаление ключа клиентом (DELETE /vpn/keys/:id)', async () => {
    const res = await del(`/vpn/keys/${createdKeyId}`, clientCookie);
    assert.ok([200, 204].includes(res.status));
    const after = await (await get('/vpn/keys/my', clientCookie)).json();
    assert.ok(!after.some(k => k.id_key === createdKeyId));
});

test('API-20: Чужой/несуществующий ключ удалить нельзя', async () => {
    const res = await del('/vpn/keys/999999', clientCookie);
    assert.ok([403, 404].includes(res.status));
});

test('API-21: my subscription содержит поля isPremium и daysLeft', async () => {
    const s = await (await get('/vpn/subscription/my', clientCookie)).json();
    assert.ok('isPremium' in s);
    assert.ok('daysLeft' in s);
    assert.equal(typeof s.isPremium, 'boolean');
    assert.equal(typeof s.daysLeft, 'number');
});

// ============================================================
// БЛОК 6. Админ-эндпоинты (API-22 .. API-26)
// ============================================================

test('API-22: Список пользователей доступен только админу', async () => {
    assert.equal((await get('/users', clientCookie)).status, 403);
    const res = await get('/users', adminCookie);
    assert.equal(res.status, 200);
    const list = await res.json();
    assert.ok(list.length >= 2);
    list.forEach(u => assert.equal(u.password_hash, undefined));
});

test('API-23: Менеджер (роль 2) не может создавать промокоды', async () => {
    const login = await post('/auth', { login: 'manager_test', password: 'ManagerPass123' });
    const mgrCookie = cookieFrom(login);
    const res = await post('/promocodes', { code: 'MGR_TEST', discount_percent: 10 }, mgrCookie);
    assert.equal(res.status, 403);
});

test('API-24: Админ создаёт и деактивирует промокод', async () => {
    const create = await post('/promocodes',
        { code: 'TEST_PROMO_10', discount_percent: 10, valid_until: '2099-12-31' }, adminCookie);
    assert.equal(create.status, 201);
    const p = await create.json();
    createdPromoId = p.id_promocode || p.id;

    const res = await del(`/promocodes/${createdPromoId}`, adminCookie);
    assert.ok([200, 204].includes(res.status));
});

test('API-25: GET /logs доступен только админу и содержит записи', async () => {
    assert.equal((await get('/logs', clientCookie)).status, 403);
    const res = await get('/logs', adminCookie);
    assert.equal(res.status, 200);
    const logs = await res.json();
    assert.ok(Array.isArray(logs));
    assert.ok(logs.length >= 1);
});

test('API-26: Статистика /vpn/stats/admin содержит нужные поля', async () => {
    const stats = await (await get('/vpn/stats/admin', adminCookie)).json();
    assert.ok('activeSubs' in stats);
    assert.ok('paidRevenue' in stats);
    assert.ok(stats.activeSubs >= 0);
    assert.ok(stats.paidRevenue >= 0);
});

// ============================================================
// БЛОК 7. Токены / сессии / edge (API-27 .. API-30)
// ============================================================

test('API-27: /auth/refresh и выход DELETE /auth', async () => {
    const refOk = await fetch(`${baseUrl}/auth/refresh`, { method: 'POST', headers: { Cookie: clientCookie } });
    assert.equal(refOk.status, 200);

    const delOk = await del('/auth', clientCookie);
    assert.equal(delOk.status, 200);

    const refAfter = await fetch(`${baseUrl}/auth/refresh`, { method: 'POST', headers: { Cookie: clientCookie } });
    assert.equal(refAfter.status, 401);
});

test('API-28: Доступ с "мусорной" cookie даёт 401 на защищённых маршрутах', async () => {
    const bad = 'access_token=garbage.token.value; refresh_token=garbage';
    assert.equal((await get('/vpn/subscription/my', bad)).status, 401);
    assert.equal((await get('/user/me', bad)).status, 401);
});

test('API-29: JSON с неверным Content-Type не ломает сервер (4xx)', async () => {
    const res = await fetch(`${baseUrl}/auth`, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: '{"login":"admin_test","password":"AdminPassword123"}'
    });
    assert.ok([400, 415].includes(res.status));
});

test('API-30: Неизвестный маршрут отдаёт 404 и не роняет сервер', async () => {
    const res = await fetch(`${baseUrl}/this/route/does/not/exist`);
    assert.equal(res.status, 404);
    // сервер жив — следующий запрос успешен
    const ok = await get('/vpn/tariffs');
    assert.equal(ok.status, 200);
});
