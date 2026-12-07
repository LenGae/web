const express = require('express');
const router = express.Router();
const vpnDb = require('../db/vpn');
const { getDb } = require('../db/db');
const requireAuth = require('../middleware/auth');
const { requireAdmin, requireStaff } = require('../middleware/roles');

// Тарифы (клиентам и админу)
router.get('/tariffs', requireAuth, async (req, res) => {
    try {
        const list = await vpnDb.getTariffs(false);
        return res.status(200).json(list);
    } catch (err) {
        return res.status(500).json({ message: 'Ошибка загрузки тарифов' });
    }
});

router.post('/tariffs', requireAuth, requireAdmin, async (req, res) => {
    try {
        const { name, price, duration_days, devices_limit, description, is_popular } = req.body || {};
        if (!name || !price || !duration_days) {
            return res.status(400).json({ message: 'Поля name, price и duration_days обязательны' });
        }
        const tariff = await vpnDb.addTariff({ name, price: Number(price), duration_days: Number(duration_days), devices_limit: Number(devices_limit || 5), description, is_popular });
        return res.status(201).json(tariff);
    } catch (err) {
        return res.status(500).json({ message: 'Ошибка создания тарифа' });
    }
});

router.delete('/tariffs/:id', requireAuth, requireAdmin, async (req, res) => {
    try {
        await vpnDb.deleteTariff(req.params.id);
        return res.status(200).json({ ok: true });
    } catch (err) {
        return res.status(500).json({ message: 'Ошибка удаления тарифа' });
    }
});

// Проверка промокода и управление промокодами
router.post('/promocodes/validate', requireAuth, async (req, res) => {
    try {
        const { code, id_tariff } = req.body || {};
        const check = await vpnDb.validatePromocode(code);
        if (!check.ok) {
            return res.status(400).json({ message: check.message });
        }

        let originalPrice = null;
        let finalPrice = null;
        if (id_tariff) {
            const tariff = await vpnDb.getTariffById(id_tariff);
            if (tariff) {
                originalPrice = Number(tariff.price);
                finalPrice = Math.round(originalPrice * (1 - check.promo.discount_percent / 100) * 100) / 100;
            }
        }

        return res.status(200).json({
            valid: true,
            code: check.promo.code,
            discount_percent: check.promo.discount_percent,
            original_price: originalPrice,
            final_price: finalPrice
        });
    } catch (err) {
        return res.status(500).json({ message: 'Ошибка проверки промокода' });
    }
});

router.get('/promocodes', requireAuth, requireAdmin, async (req, res) => {
    try {
        return res.status(200).json(await vpnDb.getPromocodes());
    } catch (err) {
        return res.status(500).json({ message: 'Ошибка получения промокодов' });
    }
});

router.post('/promocodes', requireAuth, requireAdmin, async (req, res) => {
    try {
        const { code, discount_percent, max_uses, valid_until } = req.body || {};
        if (!code || !discount_percent) {
            return res.status(400).json({ message: 'Укажите код и процент скидки' });
        }
        const created = await vpnDb.addPromocode({ code, discount_percent: Number(discount_percent), max_uses: Number(max_uses || 100), valid_until: valid_until || '2027-12-31' });
        return res.status(201).json(created);
    } catch (err) {
        if (/UNIQUE/i.test(err.message)) return res.status(409).json({ message: 'Такой промокод уже есть' });
        return res.status(500).json({ message: 'Ошибка создания промокода' });
    }
});

router.delete('/promocodes/:id', requireAuth, requireAdmin, async (req, res) => {
    try {
        await vpnDb.deletePromocode(req.params.id);
        return res.status(200).json({ ok: true });
    } catch (err) {
        return res.status(500).json({ message: 'Ошибка удаления промокода' });
    }
});

// Подписка клиента и оплата
router.get('/subscription/my', requireAuth, async (req, res) => {
    try {
        const sub = await vpnDb.getUserActiveSubscription(req.userId);
        if (!sub) {
            return res.status(200).json({ active: false, isPremium: false, daysLeft: 0, subscription: null });
        }
        const endMs = new Date(sub.end_date.replace(' ', 'T') + 'Z').getTime();
        const daysLeft = Math.max(0, Math.ceil((endMs - Date.now()) / (1000 * 60 * 60 * 24)));
        return res.status(200).json({
            active: true,
            isPremium: true,
            daysLeft,
            subscription: sub
        });
    } catch (err) {
        return res.status(500).json({ message: 'Ошибка загрузки подписки' });
    }
});

router.post('/subscribe', requireAuth, async (req, res) => {
    try {
        const { id_tariff, promo_code } = req.body || {};
        if (!id_tariff) {
            return res.status(400).json({ message: 'Выберите тарифный план' });
        }
        const result = await vpnDb.subscribeUser({
            userId: req.userId,
            tariffId: Number(id_tariff),
            promoCode: promo_code
        });
        if (!result.ok) {
            return res.status(result.status || 400).json({ message: result.message });
        }
        return res.status(201).json(result);
    } catch (err) {
        console.error('Ошибка оформления подписки:', err);
        return res.status(500).json({ message: 'Ошибка при оформлении подписки' });
    }
});

// Серверы (узлы связи)
router.get('/servers', requireAuth, async (req, res) => {
    try {
        const list = await vpnDb.getServers();
        const sub = await vpnDb.getUserActiveSubscription(req.userId);
        const hasPremium = Boolean(sub) || req.userRole === 3;
        const enriched = list.map(s => ({
            ...s,
            available_for_user: Boolean(s.is_active) && (!s.is_premium || hasPremium)
        }));
        return res.status(200).json(enriched);
    } catch (err) {
        return res.status(500).json({ message: 'Ошибка загрузки серверов' });
    }
});

router.post('/servers', requireAuth, requireAdmin, async (req, res) => {
    try {
        const { name, country_code, city, ip_address, port, protocol, is_premium } = req.body || {};
        if (!name || !country_code || !city || !ip_address) {
            return res.status(400).json({ message: 'Заполните название, страну, город и IP' });
        }
        const created = await vpnDb.addServer({ name, country_code, city, ip_address, port: Number(port || 443), protocol, is_premium });
        return res.status(201).json(created);
    } catch (err) {
        return res.status(500).json({ message: 'Ошибка добавления сервера' });
    }
});

router.patch('/servers/:id', requireAuth, requireAdmin, async (req, res) => {
    try {
        const updated = await vpnDb.updateServer(req.params.id, req.body || {});
        if (!updated) return res.status(404).json({ message: 'Сервер не найден' });
        return res.status(200).json(updated);
    } catch (err) {
        return res.status(500).json({ message: 'Ошибка обновления сервера' });
    }
});

router.post('/servers/:id/restart', requireAuth, requireAdmin, async (req, res) => {
    try {
        const srv = await vpnDb.getServerById(req.params.id);
        if (!srv) return res.status(404).json({ message: 'Сервер не найден' });
        const newPing = Math.max(15, Math.min(45, srv.ping_ms - 2));
        const updated = await vpnDb.updateServer(req.params.id, { is_active: 1, current_load: 15, ping_ms: newPing });
        await getDb().run(
            `INSERT INTO logs (id_user, event, level) VALUES (?, ?, 'info')`,
            req.userId, `Перезапущена служба туннелирования на узле ${srv.name}`
        );
        return res.status(200).json(updated);
    } catch (err) {
        return res.status(500).json({ message: 'Ошибка перезапуска сервера' });
    }
});

router.delete('/servers/:id', requireAuth, requireAdmin, async (req, res) => {
    try {
        await vpnDb.deleteServer(req.params.id);
        return res.status(200).json({ ok: true });
    } catch (err) {
        return res.status(500).json({ message: 'Ошибка удаления сервера' });
    }
});

// Экспорт ключей VLESS
router.get('/keys/my', requireAuth, async (req, res) => {
    try {
        const keys = await vpnDb.getKeysByUser(req.userId);
        return res.status(200).json(keys);
    } catch (err) {
        return res.status(500).json({ message: 'Ошибка загрузки ключей VLESS' });
    }
});

router.post('/keys/generate', requireAuth, async (req, res) => {
    try {
        const { id_server } = req.body || {};
        if (!id_server) return res.status(400).json({ message: 'Укажите сервер' });
        const result = await vpnDb.generateKeyForUser(req.userId, Number(id_server));
        if (!result.ok) {
            return res.status(result.status || 400).json({ message: result.message });
        }
        return res.status(201).json(result.key);
    } catch (err) {
        return res.status(500).json({ message: 'Ошибка генерации VLESS ключа' });
    }
});

// Живая статистика для админ-дашборда
router.get('/stats/admin', requireAuth, requireStaff, async (req, res) => {
    try {
        return res.status(200).json(await vpnDb.getAdminDashboardStats());
    } catch (err) {
        return res.status(500).json({ message: 'Ошибка получения статистики' });
    }
});

module.exports = router;
