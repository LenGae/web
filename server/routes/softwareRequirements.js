const express = require('express');
const router = express.Router();
const sr = require('../db/softwareRequirements');

router.get('/', async (req, res) => {
    try {
        const data = await sr.getRequirements();
        return res.status(200).json(data);
    } catch (err) {
        console.error('Ошибка получения требований:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

router.get('/role/:id_role', async (req, res) => {
    try {
        const { id_role } = req.params;

        if (!id_role) {
            return res.status(400).json({ message: 'ID роли не указан' });
        }

        const data = await sr.getRequirementsByRole(id_role);
        return res.status(200).json(data);
    } catch (err) {
        console.error('Ошибка получения требований по роли:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

router.post('/', async (req, res) => {
    try {
        const { description, id_role } = req.body || {};

        if (!description || typeof description !== 'string' || !description.trim()) {
            return res.status(400).json({ message: 'Поле description обязательно' });
        }

        if (id_role === undefined || id_role === null) {
            return res.status(400).json({ message: 'Поле id_role обязательно' });
        }

        const item = await sr.addRequirement({
            description: description.trim(),
            id_role
        });

        return res.status(201).json(item);
    } catch (err) {
        console.error('Ошибка добавления требования:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

module.exports = router;