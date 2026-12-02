const express = require('express');
const md5 = require('md5');
const authRouter = express.Router();
const { getUserByLogin } = require('../db/users');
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

        if (user.password_hash !== md5(password)) {
            return res.status(401).json({ message: 'Пароль неверный' });
        }

        const { access_token, refresh_token } = await addTokens(user.id_user);

        res.cookie(COOKIE_ACCESS,  access_token,  cookieOpts(ACCESS_TTL_MS));
        res.cookie(COOKIE_REFRESH, refresh_token, cookieOpts(REFRESH_TTL_MS));

        return res.status(200).json({
            ok: true,
            user: { id: user.id_user, login: user.login },
        });
    } catch (err) {
        console.error('Ошибка авторизации:', err);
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