const { getUserIdByAccessToken } = require('../db/tokens');
const { getUserById } = require('../db/users');

const COOKIE_ACCESS = 'access_token';

module.exports = async (req, res, next) => {
    try {
        const token = req.cookies[COOKIE_ACCESS];
        if (!token) {
            return res.status(401).json({ message: 'Не авторизован' });
        }

        const userId = await getUserIdByAccessToken(token);
        if (!userId) {
            return res.status(401).json({ message: 'Не авторизован' });
        }

        const user = await getUserById(userId);
        if (!user) {
            return res.status(401).json({ message: 'Пользователь не найден' });
        }

        req.userId = user.id_user;
        req.userRole = user.id_role;
        next();
    } catch (err) {
        console.error('Ошибка middleware auth:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
};
