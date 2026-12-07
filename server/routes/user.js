const express = require('express');
const { getUserByLogin, addUser, getUserById, updateUser, updatePassword, getUsers, deleteUser } = require('../db/users');
const requireAuth = require('../middleware/auth');
const { requireAdmin } = require('../middleware/roles');
const userRouter = express.Router();

userRouter.get('/', requireAuth, async (req, res) => {
    try {
        const user = await getUserById(req.userId);
        if (!user) {
            return res.status(404).json({ message: 'Пользователь не найден' });
        }
        return res.status(200).json(user);
    } catch (err) {
        console.error('Ошибка получения пользователя:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

userRouter.post('/', async (req, res) => {
    try {
        const { login, password, email, phone, age, education, id_role } = req.body || {};

        if (!login || typeof login !== 'string' || !login.trim()) {
            return res.status(400).json({ message: 'Поле login обязательно' });
        }
        if (!password || typeof password !== 'string') {
            return res.status(400).json({ message: 'Поле password обязательно' });
        }

        // Саморегистрация не позволяет назначить себе права администратора
        const assignedRole = 1;

        const existing = await getUserByLogin(login.trim());
        if (existing) {
            return res.status(409).json({ message: 'Такой пользователь уже есть' });
        }

        const newUser = await addUser({
            login: login.trim(),
            password,
            email: email || null,
            phone: phone || null,
            age: age || null,
            education: education || null,
            id_role: id_role && id_role === 1 ? 1 : assignedRole
        });

        return res.status(201).json(newUser);
    } catch (err) {
        console.error('Ошибка регистрации пользователя:', err);
        if (err.code === 'SQLITE_CONSTRAINT' || /UNIQUE constraint/i.test(err.message)) {
            return res.status(409).json({ message: 'Логин или email уже заняты' });
        }
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

userRouter.patch('/', requireAuth, async (req, res) => {
    try {
        const { login, password, email, phone, age, education, id_role } = req.body || {};

        if (id_role !== undefined && req.userRole !== 3) {
            return res.status(403).json({ message: 'Запрещено самостоятельно менять роль' });
        }

        const updateData = {};
        if (login !== undefined) updateData.login = login;
        if (email !== undefined) updateData.email = email;
        if (phone !== undefined) updateData.phone = phone;
        if (age !== undefined) updateData.age = age;
        if (education !== undefined) updateData.education = education;

        const hasPassword = typeof password === 'string' && password.length > 0;
        if (Object.keys(updateData).length === 0 && !hasPassword) {
            return res.status(400).json({ message: 'Нет полей для обновления' });
        }

        if (hasPassword) {
            await updatePassword(req.userId, password);
        }

        let updated = await getUserById(req.userId);
        if (Object.keys(updateData).length > 0) {
            updated = await updateUser(req.userId, updateData, false);
        }

        if (!updated) {
            return res.status(404).json({ message: 'Пользователь не найден' });
        }

        return res.status(200).json(updated);
    } catch (err) {
        console.error('Ошибка обновления пользователя:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

userRouter.get('/all', requireAuth, requireAdmin, async (req, res) => {
    try {
        const users = await getUsers();
        return res.status(200).json(users);
    } catch (err) {
        console.error('Ошибка получения пользователей:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

userRouter.patch('/:id', requireAuth, requireAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        if (req.body?.password) {
            await updatePassword(id, req.body.password);
        }
        const updated = await updateUser(id, req.body || {}, true);
        if (!updated && !req.body?.password) {
            return res.status(404).json({ message: 'Пользователь не найден' });
        }
        const finalUser = updated || await getUserById(id);
        if (!finalUser) {
            return res.status(404).json({ message: 'Пользователь не найден' });
        }
        return res.status(200).json(finalUser);
    } catch (err) {
        console.error('Ошибка обновления пользователя:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

userRouter.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const result = await deleteUser(id);
        if (!result || result.changes === 0) {
            return res.status(404).json({ message: 'Пользователь не найден' });
        }
        return res.status(200).json({ ok: true });
    } catch (err) {
        console.error('Ошибка удаления пользователя:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

module.exports = userRouter;
