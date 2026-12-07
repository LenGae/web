const express = require('express');
const router = express.Router();
const messages = require('../db/messages');
const tickets = require('../db/tickets');
const requireAuth = require('../middleware/auth');

router.get('/:id_ticket', requireAuth, async (req, res) => {
    try {
        const { id_ticket } = req.params;
        const ticket = await tickets.getTicketById(id_ticket);
        if (!ticket) return res.status(404).json({ message: 'Тикет не найден' });
        if (req.userRole === 1 && ticket.id_user !== req.userId) {
            return res.status(403).json({ message: 'Нет доступа к сообщениям чужого тикета' });
        }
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

        const ticket = await tickets.getTicketById(id_ticket);
        if (!ticket) return res.status(404).json({ message: 'Тикет не найден' });
        if (req.userRole === 1 && ticket.id_user !== req.userId) {
            return res.status(403).json({ message: 'Нет доступа к отправке сообщений в чужой тикет' });
        }

        // Обычный клиент не может подделать флаг поддержки; админ/саппорт передает контекст (админка vs кабинет)
        const fromSupport = req.userRole >= 2 && (is_support === true || is_support === 1);

        const entry = await messages.addMessage({
            id_ticket,
            id_user: req.userId,
            text: text.trim(),
            is_support: fromSupport
        });
        return res.status(201).json(entry);
    } catch (err) {
        console.error('Ошибка добавления сообщения:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

module.exports = router;
