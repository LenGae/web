const express = require('express');
const router = express.Router();
const tasks = require('../db/tasks');

router.get('/', async (req, res) => {
    try {
        const data = await tasks.getTasks();
        return res.status(200).json(data);
    } catch (err) {
        console.error('Ошибка получения задач:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

router.get('/role/:id_role', async (req, res) => {
    try {
        const { id_role } = req.params;

        if (!id_role) {
            return res.status(400).json({ message: 'ID роли не указан' });
        }

        const data = await tasks.getTasksByRole(id_role);
        return res.status(200).json(data);
    } catch (err) {
        console.error('Ошибка получения задач по роли:', err);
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

        const task = await tasks.addTask({
            name: name.trim(),
            id_role
        });

        return res.status(201).json(task);
    } catch (err) {
        console.error('Ошибка добавления задачи:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;

        if (!id) {
            return res.status(400).json({ message: 'ID задачи не указан' });
        }

        const result = await tasks.deleteTask(id);

        if (!result || result.changes === 0) {
            return res.status(404).json({ message: 'Задача не найдена' });
        }

        return res.status(200).json({ ok: true });
    } catch (err) {
        console.error('Ошибка удаления задачи:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

module.exports = router;