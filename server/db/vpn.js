const crypto = require('crypto');
const { getDb } = require('./db');

const toSqlDate = (d) => d.toISOString().replace('T', ' ').slice(0, 19);

function buildVlessUri(uuid, server) {
    const tag = encodeURIComponent(`${server.country_code}-${server.city}`);
    return `vless://${uuid}@${server.ip_address}:${server.port}?encryption=none&security=reality&sni=dl.google.com&fp=chrome#${tag}`;
}

module.exports = {
    getTariffs: async (includeInactive = false) => {
        if (includeInactive) {
            return await getDb().all(`SELECT * FROM tariffs ORDER BY duration_days ASC`);
        }
        return await getDb().all(`SELECT * FROM tariffs WHERE is_active = 1 ORDER BY duration_days ASC`);
    },

    getTariffById: async (id) =>
        await getDb().get(`SELECT * FROM tariffs WHERE id_tariff = ?`, id),

    addTariff: async ({ name, price, duration_days, devices_limit = 5, description = '', is_popular = 0 }) => {
        const res = await getDb().run(
            `INSERT INTO tariffs (name, price, duration_days, devices_limit, description, is_popular)
             VALUES (?, ?, ?, ?, ?, ?)`,
            name, price, duration_days, devices_limit, description, is_popular ? 1 : 0
        );
        return await getDb().get(`SELECT * FROM tariffs WHERE id_tariff = ?`, res.lastID);
    },

    deleteTariff: async (id) =>
        await getDb().run(`DELETE FROM tariffs WHERE id_tariff = ?`, id),

    validatePromocode: async (rawCode) => {
        if (!rawCode || typeof rawCode !== 'string') return { ok: false, message: 'Введите промокод' };
        const code = rawCode.trim().toUpperCase();
        const promo = await getDb().get(
            `SELECT * FROM promocodes WHERE UPPER(code) = ? AND is_active = 1`,
            code
        );
        if (!promo) return { ok: false, message: 'Промокод не найден или отключен' };
        if (promo.used_count >= promo.max_uses) return { ok: false, message: 'Лимит использований промокода исчерпан' };
        const nowStr = new Date().toISOString().slice(0, 10);
        if (promo.valid_until < nowStr) return { ok: false, message: 'Срок действия промокода истек' };
        return { ok: true, promo };
    },

    getPromocodes: async () =>
        await getDb().all(`SELECT * FROM promocodes ORDER BY id_promocode DESC`),

    addPromocode: async ({ code, discount_percent, max_uses = 100, valid_until = '2027-12-31' }) => {
        const res = await getDb().run(
            `INSERT INTO promocodes (code, discount_percent, max_uses, valid_until)
             VALUES (?, ?, ?, ?)`,
            code.trim().toUpperCase(), discount_percent, max_uses, valid_until
        );
        return await getDb().get(`SELECT * FROM promocodes WHERE id_promocode = ?`, res.lastID);
    },

    deletePromocode: async (id) =>
        await getDb().run(`DELETE FROM promocodes WHERE id_promocode = ?`, id),

    getServers: async () =>
        await getDb().all(`SELECT * FROM servers ORDER BY is_premium ASC, ping_ms ASC`),

    getServerById: async (id) =>
        await getDb().get(`SELECT * FROM servers WHERE id_server = ?`, id),

    addServer: async ({ name, country_code, city, ip_address, port = 443, protocol = 'Custom UDP + VLESS', is_premium = 1 }) => {
        const res = await getDb().run(
            `INSERT INTO servers (name, country_code, city, ip_address, port, protocol, ping_ms, current_load, is_premium, is_active)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
            name, country_code.toUpperCase(), city, ip_address, port, protocol, 28, 12, is_premium ? 1 : 0
        );
        return await getDb().get(`SELECT * FROM servers WHERE id_server = ?`, res.lastID);
    },

    updateServer: async (id, fields) => {
        const allowed = ['name', 'country_code', 'city', 'ip_address', 'port', 'protocol', 'ping_ms', 'current_load', 'is_premium', 'is_active'];
        const keys = Object.keys(fields).filter(k => allowed.includes(k));
        if (!keys.length) return null;
        const setClause = keys.map(k => `${k} = ?`).join(', ');
        const values = keys.map(k => fields[k]);
        await getDb().run(`UPDATE servers SET ${setClause} WHERE id_server = ?`, ...values, id);
        return await getDb().get(`SELECT * FROM servers WHERE id_server = ?`, id);
    },

    deleteServer: async (id) =>
        await getDb().run(`DELETE FROM servers WHERE id_server = ?`, id),

    getUserActiveSubscription: async (userId) => {
        return await getDb().get(
            `SELECT s.*, t.name AS tariff_name, t.devices_limit, t.duration_days
             FROM subscriptions s
             JOIN tariffs t ON t.id_tariff = s.id_tariff
             WHERE s.id_user = ?
               AND s.status = 'active'
               AND s.end_date > datetime('now')
             ORDER BY s.end_date DESC
             LIMIT 1`,
            userId
        );
    },

    subscribeUser: async ({ userId, tariffId, promoCode = null }) => {
        const db = getDb();
        const tariff = await db.get(`SELECT * FROM tariffs WHERE id_tariff = ? AND is_active = 1`, tariffId);
        if (!tariff) {
            return { ok: false, status: 404, message: 'Тариф не найден' };
        }

        let discountPercent = 0;
        let promoId = null;
        if (promoCode && promoCode.trim()) {
            const pCheck = await module.exports.validatePromocode(promoCode);
            if (!pCheck.ok) {
                return { ok: false, status: 400, message: pCheck.message };
            }
            discountPercent = pCheck.promo.discount_percent;
            promoId = pCheck.promo.id_promocode;
        }

        const finalAmount = Math.round(Number(tariff.price) * (1 - discountPercent / 100) * 100) / 100;

        // Если у пользователя уже есть активная подписка — продлеваем от её end_date
        const current = await module.exports.getUserActiveSubscription(userId);
        const baseDate = current ? new Date(current.end_date.replace(' ', 'T') + 'Z') : new Date();
        const startDate = toSqlDate(new Date());
        const endDateObj = new Date(baseDate.getTime() + Number(tariff.duration_days) * 24 * 60 * 60 * 1000);
        const endDate = toSqlDate(endDateObj);

        if (current) {
            await db.run(`UPDATE subscriptions SET status = 'expired' WHERE id_subscription = ?`, current.id_subscription);
        }

        const payRes = await db.run(
            `INSERT INTO payments (id_user, amount, status) VALUES (?, ?, 'paid')`,
            userId, finalAmount
        );
        const payment = await db.get(`SELECT * FROM payments WHERE id_payment = ?`, payRes.lastID);

        const subRes = await db.run(
            `INSERT INTO subscriptions (id_user, id_tariff, start_date, end_date, status)
             VALUES (?, ?, ?, ?, 'active')`,
            userId, tariff.id_tariff, startDate, endDate
        );

        if (promoId) {
            await db.run(`UPDATE promocodes SET used_count = used_count + 1 WHERE id_promocode = ?`, promoId);
        }

        await db.run(
            `INSERT INTO logs (id_user, event, level) VALUES (?, ?, 'info')`,
            userId, `Оформлена подписка «${tariff.name}» на сумму ${finalAmount} ₽`
        );

        // Автоматическая выдача первого VLESS-ключа для премиум-сервера, если ключей ещё нет
        const existingKeys = await db.all(`SELECT * FROM vpn_keys WHERE id_user = ?`, userId);
        if (existingKeys.length === 0) {
            const firstPrem = await db.get(`SELECT * FROM servers WHERE is_active = 1 AND is_premium = 1 ORDER BY ping_ms ASC LIMIT 1`);
            if (firstPrem) {
                const uuid = crypto.randomUUID();
                const uri = buildVlessUri(uuid, firstPrem);
                await db.run(
                    `INSERT INTO vpn_keys (id_user, id_server, vless_uuid, vless_uri) VALUES (?, ?, ?, ?)`,
                    userId, firstPrem.id_server, uuid, uri
                );
            }
        }

        const subscription = await module.exports.getUserActiveSubscription(userId);
        return { ok: true, subscription, payment, discountPercent, finalAmount };
    },

    getKeysByUser: async (userId) => {
        return await getDb().all(
            `SELECT k.*, s.name AS server_name, s.country_code, s.city, s.ping_ms
             FROM vpn_keys k
             JOIN servers s ON s.id_server = k.id_server
             WHERE k.id_user = ?
             ORDER BY k.id_key DESC`,
            userId
        );
    },

    generateKeyForUser: async (userId, serverId) => {
        const sub = await module.exports.getUserActiveSubscription(userId);
        if (!sub) {
            return { ok: false, status: 403, message: 'Генерация VLESS-ключей доступна только при активной подписке' };
        }
        const srv = await getDb().get(`SELECT * FROM servers WHERE id_server = ? AND is_active = 1`, serverId);
        if (!srv) {
            return { ok: false, status: 404, message: 'Выбранный сервер не найден или отключен' };
        }

        const uuid = crypto.randomUUID();
        const uri = buildVlessUri(uuid, srv);
        await getDb().run(
            `INSERT INTO vpn_keys (id_user, id_server, vless_uuid, vless_uri) VALUES (?, ?, ?, ?)`,
            userId, srv.id_server, uuid, uri
        );
        const keys = await module.exports.getKeysByUser(userId);
        return { ok: true, key: keys[0] };
    },

    getAdminDashboardStats: async () => {
        const db = getDb();
        const usersCnt = (await db.get(`SELECT COUNT(*) AS cnt FROM users`)).cnt;
        const activeSubs = (await db.get(`SELECT COUNT(*) AS cnt FROM subscriptions WHERE status = 'active' AND end_date > datetime('now')`)).cnt;
        const activeSrvs = (await db.get(`SELECT COUNT(*) AS cnt FROM servers WHERE is_active = 1`)).cnt;
        const openTickets = (await db.get(`SELECT COUNT(*) AS cnt FROM tickets WHERE status != 'closed' AND status != 'resolved'`)).cnt;
        const totalTickets = (await db.get(`SELECT COUNT(*) AS cnt FROM tickets`)).cnt;
        const totalPayments = (await db.get(`SELECT COUNT(*) AS cnt FROM payments`)).cnt;
        const paidRevenue = (await db.get(`SELECT COALESCE(SUM(amount), 0) AS sum FROM payments WHERE status = 'paid'`)).sum;
        const totalLogs = (await db.get(`SELECT COUNT(*) AS cnt FROM logs`)).cnt;
        const ticketByStatus = await db.all(`SELECT status, COUNT(*) AS value FROM tickets GROUP BY status`);
        const serverLoad = await db.all(`SELECT name, current_load, ping_ms FROM servers ORDER BY id_server ASC`);

        return {
            usersCnt,
            activeSubs,
            activeSrvs,
            openTickets,
            totalTickets,
            totalPayments,
            paidRevenue,
            totalLogs,
            ticketByStatus,
            serverLoad
        };
    }
};
