const express = require('express');
const router = express.Router();
const versions = require('../db/softwareVersions');
const requireAuth = require('../middleware/auth');
const { requireAdmin } = require('../middleware/roles');

router.get('/', async (req, res) => {
    try {
        const data = await versions.getVersions();
        return res.status(200).json(data);
    } catch (err) {
        console.error('Ошибка получения версий:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

router.get('/latest', async (req, res) => {
    try {
        const latest = await versions.getLatestVersion();
        if (!latest) return res.status(404).json({ message: 'Версии не найдены' });
        return res.status(200).json(latest);
    } catch (err) {
        console.error('Ошибка получения последней версии:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

router.post('/', requireAuth, requireAdmin, async (req, res) => {
    try {
        const { version } = req.body || {};
        if (!version || typeof version !== 'string' || !version.trim()) {
            return res.status(400).json({ message: 'Поле version обязательно' });
        }
        const created = await versions.addVersion({
            version: version.trim(),
            published_by: req.userId
        });
        return res.status(201).json(created);
    } catch (err) {
        console.error('Ошибка добавления версии:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

router.patch('/:id', requireAuth, requireAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const updated = await versions.updateVersion(id, req.body);
        if (!updated) return res.status(404).json({ message: 'Версия не найдена' });
        return res.status(200).json(updated);
    } catch (err) {
        console.error('Ошибка обновления версии:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const result = await versions.deleteVersion(id);
        if (!result || result.changes === 0) {
            return res.status(404).json({ message: 'Версия не найдена' });
        }
        return res.status(200).json({ ok: true });
    } catch (err) {
        console.error('Ошибка удаления версии:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

module.exports = router;