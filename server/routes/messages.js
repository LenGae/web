const express = require('express');
const router = express.Router();
const messages = require('../db/messages');
const requireAuth = require('../middleware/auth');

router.get('/:id_ticket', requireAuth, async (req, res) => {
    try {
        const { id_ticket } = req.params;
        const data = await messages.getMessagesByTicket(id_ticket);
        return res.status(200).json(data);
    } catch (err) {
        console.error('Ошибка получения сообщений:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

router.post('/', requireAuth, async (req, res) => {
    try {
        const { id_ticket, text, is_support } = req.body || {};
        if (!id_ticket || !text || !text.trim()) {
            return res.status(400).json({ message: 'Поля id_ticket и text обязательны' });
        }

        const entry = await messages.addMessage({
            id_ticket,
            id_user: req.userId,
            text: text.trim(),
            is_support: is_support === true || is_support === 1
        });
        return res.status(201).json(entry);
    } catch (err) {
        console.error('Ошибка добавления сообщения:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

module.exports = router;