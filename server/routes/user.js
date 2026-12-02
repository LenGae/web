const express = require('express');
const { getUserByLogin, addUser, getUserById, updateUser, getUsers, deleteUser } = require('../db/users');
const requireAuth = require('../middleware/auth');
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
        if (!id_role) {
            return res.status(400).json({ message: 'Поле id_role обязательно' });
        }

        const existing = await getUserByLogin(login);
        if (existing) {
            return res.status(409).json({ message: 'Такой пользователь уже есть' });
        }

        const newUser = await addUser({
            login: login.trim(),
            password,
            email,
            phone,
            age,
            education,
            id_role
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

        const updateData = {};
        if (login !== undefined) updateData.login = login;
        if (password !== undefined) updateData.password = password;
        if (email !== undefined) updateData.email = email;
        if (phone !== undefined) updateData.phone = phone;
        if (age !== undefined) updateData.age = age;
        if (education !== undefined) updateData.education = education;
        if (id_role !== undefined) updateData.id_role = id_role;

        if (Object.keys(updateData).length === 0) {
            return res.status(400).json({ message: 'Нет полей для обновления' });
        }

        const updated = await updateUser(req.userId, updateData);
        if (!updated) {
            return res.status(404).json({ message: 'Пользователь не найден' });
        }

        return res.status(200).json(updated);
    } catch (err) {
        console.error('Ошибка обновления пользователя:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

userRouter.get('/all', requireAuth, async (req, res) => {
    try {
        const users = await getUsers();
        return res.status(200).json(users);
    } catch (err) {
        console.error('Ошибка получения пользователей:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

userRouter.patch('/:id', requireAuth, async (req, res) => {
    try {
        const { id } = req.params;
        const updated = await updateUser(id, req.body);
        
        if (!updated) {
            return res.status(404).json({ message: 'Пользователь не найден' });
        }
        return res.status(200).json(updated);
    } catch (err) {
        console.error('Ошибка обновления пользователя:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

userRouter.delete('/:id', requireAuth, async (req, res) => {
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