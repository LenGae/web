const express = require('express');
const router = express.Router();
const we = require('../db/workEnvironments');

router.get('/', async (req, res) => {
    try {
        const data = await we.getWorkEnvs();
        return res.status(200).json(data);
    } catch (err) {
        console.error('Ошибка получения рабочих окружений:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

router.get('/role/:id_role', async (req, res) => {
    try {
        const { id_role } = req.params;

        if (!id_role) {
            return res.status(400).json({ message: 'ID роли не указан' });
        }

        const data = await we.getWorkEnvsByRole(id_role);
        return res.status(200).json(data);
    } catch (err) {
        console.error('Ошибка получения окружений по роли:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

router.post('/', async (req, res) => {
    try {
        const { name, id_role } = req.body || {};

        if (!name || typeof name !== 'string' || !name.trim()) {
            return res.status(400).json({ message: 'Поле name обязательно' });
        }

        if (id_role === undefined || id_role === null) {
            return res.status(400).json({ message: 'Поле id_role обязательно' });
        }

        const env = await we.addWorkEnv({
            name: name.trim(),
            id_role
        });

        return res.status(201).json(env);
    } catch (err) {
        console.error('Ошибка добавления окружения:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

module.exports = router;