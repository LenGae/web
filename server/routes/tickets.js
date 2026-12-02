const express = require('express');
const router = express.Router();
const tickets = require('../db/tickets');
const requireAuth = require('../middleware/auth');

router.get('/', async (req, res) => {
    try {
        const data = await tickets.getTickets();
        return res.status(200).json(data);
    } catch (err) {
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

router.get('/my', requireAuth, async (req, res) => {
    try {
        const data = await tickets.getTicketsByUser(req.userId);
        return res.status(200).json(data);
    } catch (err) {
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

router.get('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const ticket = await tickets.getTicketById(id);
        if (!ticket) return res.status(404).json({ message: 'Тикет не найден' });
        return res.status(200).json(ticket);
    } catch (err) {
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

router.post('/', requireAuth, async (req, res) => {
    try {
        const { subject } = req.body || {};

        if (!subject || typeof subject !== 'string' || !subject.trim()) {
            return res.status(400).json({ message: 'Поле subject обязательно' });
        }

        const now = new Date();
        const slaDate = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000); 
        
        const sla_deadline = slaDate.toISOString().split('T')[0];

        const ticket = await tickets.addTicket({
            id_user: req.userId,
            subject: subject.trim(),
            sla_deadline: sla_deadline
        });

        return res.status(201).json(ticket);
    } catch (err) {
        console.error('Ошибка создания тикета:', err);
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

router.patch('/:id/assign', requireAuth, async (req, res) => {
    try {
        const { id } = req.params;
        const { id_specialist } = req.body || {};
        if (id_specialist === undefined || id_specialist === null) {
            return res.status(400).json({ message: 'Поле id_specialist обязательно' });
        }
        const updated = await tickets.assignSpecialist(id, id_specialist);
        if (!updated) return res.status(404).json({ message: 'Тикет не найден' });
        return res.status(200).json(updated);
    } catch (err) {
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

router.patch('/:id/status', requireAuth, async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body || {};
        if (!status || typeof status !== 'string' || !status.trim()) {
            return res.status(400).json({ message: 'Поле status обязательно' });
        }
        const updated = await tickets.updateStatus(id, status.trim());
        if (!updated) return res.status(404).json({ message: 'Тикет не найден' });
        return res.status(200).json(updated);
    } catch (err) {
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

router.delete('/:id', requireAuth, async (req, res) => {
    try {
        const { id } = req.params;
        const result = await tickets.deleteTicket(id);
        if (!result || result.changes === 0) {
            return res.status(404).json({ message: 'Тикет не найден' });
        }
        return res.status(200).json({ ok: true });
    } catch (err) {
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

router.patch('/:id', requireAuth, async (req, res) => {
    try {
        const { id } = req.params;
        const existing = await tickets.getTicketById(id);
        if (!existing) return res.status(404).json({ message: 'Тикет не найден' });
        if (existing.id_user !== req.userId) {
            return res.status(403).json({ message: 'Нет доступа' });
        }
        const updated = await tickets.updateTicket(id, req.body);
        return res.status(200).json(updated);
    } catch (err) {
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

module.exports = router;