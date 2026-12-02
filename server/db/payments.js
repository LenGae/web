const { getDb } = require('./db');
const TABLE_NAME = 'payments';

module.exports = {
    TABLE_NAME,

    addPayment: async ({ id_user, amount }) => {
        const result = await getDb().run(
            `INSERT INTO ${TABLE_NAME} (id_user, amount) VALUES (?, ?)`,
            id_user, amount
        );
        return { id_payment: result.lastID, id_user, amount, status: 'pending' };
    },

    getPayments: async () =>
        await getDb().all(`SELECT * FROM ${TABLE_NAME}`),

    getPaymentsByUser: async (id_user) =>
        await getDb().all(
            `SELECT * FROM ${TABLE_NAME} WHERE id_user = ?`,
            id_user
        ),

    getPaymentById: async (id) =>
        await getDb().get(`SELECT * FROM ${TABLE_NAME} WHERE id_payment = ?`, id),

    updatePaymentStatus: async (id_payment, status) => {
        await getDb().run(
            `UPDATE ${TABLE_NAME} SET status = ?, paid_at = CURRENT_TIMESTAMP
             WHERE id_payment = ?`,
            status, id_payment
        );
        return await module.exports.getPaymentById(id_payment);
    },

    deletePayment: async (id) =>
        await getDb().run(`DELETE FROM ${TABLE_NAME} WHERE id_payment = ?`, id),
};