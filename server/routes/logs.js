const express = require('express');
const router = express.Router();
const logs = require('../db/logs');
const requireAuth = require('../middleware/auth');
const { requireStaff } = require('../middleware/roles');

router.get('/', requireAuth, requireStaff, async (req, res) => {
    try {
        const data = await logs.getLogs();
        return res.status(200).json(data);
    } catch (err) {
        console.error('Ошибка получения логов:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

router.get('/my', requireAuth, async (req, res) => {
    try {
        const data = await logs.getLogsByUser(req.userId);
        return res.status(200).json(data);
    } catch (err) {
        console.error('Ошибка получения логов пользователя:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

router.get('/level/:level', requireAuth, requireStaff, async (req, res) => {
    try {
        const { level } = req.params;
        if (!level) {
            return res.status(400).json({ message: 'Уровень не указан' });
        }
        const data = await logs.getLogsByLevel(level);
        return res.status(200).json(data);
    } catch (err) {
        console.error('Ошибка получения логов по уровню:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

router.post('/', requireAuth, async (req, res) => {
    try {
        const { event, level } = req.body || {};

        if (!event || typeof event !== 'string' || !event.trim()) {
            return res.status(400).json({ message: 'Поле event обязательно' });
        }

        const entry = await logs.addLog({
            id_user: req.userId,
            event: event.trim(),
            level: level || 'info'
        });

        return res.status(201).json(entry);
    } catch (err) {
        console.error('Ошибка добавления лога:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

module.exports = router;
