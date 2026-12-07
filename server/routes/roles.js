const express = require('express');
const router = express.Router();
const roles = require('../db/roles');
const requireAuth = require('../middleware/auth');
const { requireAdmin } = require('../middleware/roles');

router.get('/', requireAuth, requireAdmin, async (req, res) => {
    try {
        const data = await roles.getRoles();
        return res.status(200).json(data);
    } catch (err) {
        console.error('Ошибка получения ролей:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

router.post('/', requireAuth, requireAdmin, async (req, res) => {
    try {
        const { name, description } = req.body || {};
        if (!name || typeof name !== 'string' || !name.trim()) {
            return res.status(400).json({ message: 'Поле name обязательно' });
        }
        
        const existing = await roles.getRoleByName(name.trim());
        if (existing) {
            return res.status(400).json({ message: 'Роль с таким названием уже существует' });
        }

        const entry = await roles.addRole({ name: name.trim(), description });
        return res.status(201).json(entry);
    } catch (err) {
        console.error('Ошибка добавления роли:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

router.patch('/:id', requireAuth, requireAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const { name, description } = req.body || {};
        if (!name) return res.status(400).json({ message: 'Поле name обязательно' });

        const updated = await roles.updateRole(id, { name, description });
        if (!updated) return res.status(404).json({ message: 'Роль не найдена' });
        return res.status(200).json(updated);
    } catch (err) {
        console.error('Ошибка обновления роли:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const result = await roles.deleteRole(id);
        if (!result || result.changes === 0) {
            return res.status(404).json({ message: 'Роль не найдена' });
        }
        return res.status(200).json({ ok: true });
    } catch (err) {
        console.error('Ошибка удаления роли:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

module.exports = router;