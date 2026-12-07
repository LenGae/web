const express = require('express');
const authRouter = express.Router();
const { getUserByLogin, addUser, verifyPassword, updatePassword } = require('../db/users');
const { getDb } = require('../db/db');
const {
    addTokens,
    getUserIdByRefreshToken,
    updateAccessToken,
    deleteByRefreshToken,
    ACCESS_TTL_MS,
    REFRESH_TTL_MS,
} = require('../db/tokens');

const COOKIE_ACCESS  = 'access_token';
const COOKIE_REFRESH = 'refresh_token';

const cookieOpts = (maxAge) => ({
    maxAge,
    httpOnly: true,
    sameSite: 'lax',
    secure: false,
});

authRouter.post('/', async (req, res) => {
    try {
        const { login, password } = req.body || {};

        if (!login || !password) {
            return res.status(400).json({ message: 'Логин и пароль обязательны' });
        }

        const user = await getUserByLogin(login);
        if (!user) {
            return res.status(404).json({ message: 'Такой пользователь не найден' });
        }

        if (!verifyPassword(password, user.password_hash)) {
            return res.status(401).json({ message: 'Пароль неверный' });
        }

        // Автоматическое обновление старого MD5-хэша на scrypt при успешном входе
        if (user.password_hash && !user.password_hash.startsWith('scrypt:')) {
            await updatePassword(user.id_user, password);
        }

        const { access_token, refresh_token } = await addTokens(user.id_user);

        res.cookie(COOKIE_ACCESS,  access_token,  cookieOpts(ACCESS_TTL_MS));
        res.cookie(COOKIE_REFRESH, refresh_token, cookieOpts(REFRESH_TTL_MS));

        return res.status(200).json({
            ok: true,
            user: { id_user: user.id_user, id_role: user.id_role, login: user.login },
        });
    } catch (err) {
        console.error('Ошибка авторизации:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

authRouter.post('/register', async (req, res) => {
    try {
        const { login, password, email } = req.body || {};
        if (!login || typeof login !== 'string' || login.trim().length < 3) {
            return res.status(400).json({ message: 'Логин должен содержать минимум 3 символа' });
        }
        if (!password || typeof password !== 'string' || password.length < 4) {
            return res.status(400).json({ message: 'Пароль должен содержать минимум 4 символа' });
        }

        const cleanLogin = login.trim();
        const existing = await getUserByLogin(cleanLogin);
        if (existing) {
            return res.status(409).json({ message: 'Пользователь с таким логином уже существует' });
        }

        const newUser = await addUser({
            login: cleanLogin,
            password,
            email: email && typeof email === 'string' && email.trim() ? email.trim() : null,
            id_role: 1
        });

        await getDb().run(
            `INSERT INTO logs (id_user, event, level) VALUES (?, ?, 'info')`,
            newUser.id_user, `Регистрация нового клиента (${cleanLogin})`
        );

        const { access_token, refresh_token } = await addTokens(newUser.id_user);
        res.cookie(COOKIE_ACCESS,  access_token,  cookieOpts(ACCESS_TTL_MS));
        res.cookie(COOKIE_REFRESH, refresh_token, cookieOpts(REFRESH_TTL_MS));

        return res.status(201).json({
            ok: true,
            user: { id_user: newUser.id_user, id_role: newUser.id_role, login: newUser.login },
        });
    } catch (err) {
        console.error('Ошибка регистрации:', err);
        if (err.code === 'SQLITE_CONSTRAINT' || /UNIQUE constraint/i.test(err.message)) {
            return res.status(409).json({ message: 'Логин или email уже заняты' });
        }
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

authRouter.post('/refresh', async (req, res) => {
    try {
        const refresh = req.cookies[COOKIE_REFRESH];
        if (!refresh) {
            return res.status(401).json({ message: 'Refresh токен отсутствует' });
        }

        const userId = await getUserIdByRefreshToken(refresh);
        if (!userId) {
            res.clearCookie(COOKIE_ACCESS);
            res.clearCookie(COOKIE_REFRESH);
            return res.status(401).json({ message: 'Refresh токен недействителен' });
        }

        const { access_token } = await updateAccessToken(userId);
        res.cookie(COOKIE_ACCESS, access_token, cookieOpts(ACCESS_TTL_MS));

        return res.status(200).json({ ok: true });
    } catch (err) {
        console.error('Ошибка обновления токена:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

authRouter.delete('/', async (req, res) => {
    try {
        const refresh = req.cookies[COOKIE_REFRESH];

        if (refresh) {
            await deleteByRefreshToken(refresh);
        }

        res.clearCookie(COOKIE_ACCESS);
        res.clearCookie(COOKIE_REFRESH);

        return res.status(200).json({ ok: true });
    } catch (err) {
        console.error('Ошибка выхода из системы:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

module.exports = authRouter;
