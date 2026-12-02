const express = require('express');
const router = express.Router();
const skills = require('../db/skills');

router.get('/', async (req, res) => {
    try {
        const data = await skills.getSkills();
        return res.status(200).json(data);
    } catch (err) {
        console.error('Ошибка получения навыков:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

router.get('/role/:id_role', async (req, res) => {
    try {
        const { id_role } = req.params;

        if (!id_role) {
            return res.status(400).json({ message: 'ID роли не указан' });
        }

        const data = await skills.getSkillsByRole(id_role);
        return res.status(200).json(data);
    } catch (err) {
        console.error('Ошибка получения навыков по роли:', err);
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

        const skill = await skills.addSkill({
            name: name.trim(),
            id_role
        });

        return res.status(201).json(skill);
    } catch (err) {
        console.error('Ошибка добавления навыка:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

updateSkill: async (id, { name, id_role }) => {
    await getDb().run(
        `UPDATE skills SET name = ?, id_role = ? WHERE id_skill = ?`,
        name, id_role, id
    );
    return await module.exports.getSkillById(id);
},

router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;

        if (!id) {
            return res.status(400).json({ message: 'ID навыка не указан' });
        }

        const deleted = await skills.deleteSkill(id);

        if (!deleted) {
            return res.status(404).json({ message: 'Навык не найден' });
        }

        return res.status(200).json({ ok: true });
    } catch (err) {
        console.error('Ошибка удаления навыка:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

module.exports = router;