const express = require('express');
const router = express.Router();
const payments = require('../db/payments');
const requireAuth = require('../middleware/auth');
const { requireAdmin } = require('../middleware/roles');

router.get('/', requireAuth, requireAdmin, async (req, res) => {
    try {
        const data = await payments.getPayments();
        return res.status(200).json(data);
    } catch (err) {
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

router.get('/my', requireAuth, async (req, res) => {
    try {
        const data = await payments.getPaymentsByUser(req.userId);
        return res.status(200).json(data);
    } catch (err) {
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

router.post('/', requireAuth, async (req, res) => {
    try {
        const { amount } = req.body || {};
        if (amount === undefined || amount === null) {
            return res.status(400).json({ message: 'Поле amount обязательно' });
        }
        if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
            return res.status(400).json({ message: 'amount должен быть положительным числом' });
        }
        const payment = await payments.addPayment({
            id_user: req.userId,
            amount
        });
        return res.status(201).json(payment);
    } catch (err) {
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

router.patch('/:id/status', requireAuth, requireAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body || {};
        if (!status) return res.status(400).json({ message: 'Поле status обязательно' });
        const updated = await payments.updatePaymentStatus(id, status);
        if (!updated) return res.status(404).json({ message: 'Платёж не найден' });
        return res.status(200).json(updated);
    } catch (err) {
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const result = await payments.deletePayment(id);
        if (!result || result.changes === 0) {
            return res.status(404).json({ message: 'Платёж не найден' });
        }
        return res.status(200).json({ ok: true });
    } catch (err) {
        return res.status(500).json({ message: 'Внутренняя ошибка сервера' });
    }
});

module.exports = router;
