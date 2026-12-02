const { getDb } = require('./db');
const TABLE_NAME = 'tickets';

module.exports = {
    TABLE_NAME,

    addTicket: async ({ id_user, subject, sla_deadline }) => {
        const result = await getDb().run(
            `INSERT INTO ${TABLE_NAME} (id_user, subject, sla_deadline, status)
             VALUES (?, ?, ?, ?)`,
            id_user, subject, sla_deadline, 'open'
        );
        return { id_ticket: result.lastID, id_user, subject, sla_deadline, status: 'open' };
    },

    getTickets: async () =>
        await getDb().all(`SELECT * FROM ${TABLE_NAME}`),

    getTicketsByUser: async (id_user) =>
        await getDb().all(
            `SELECT * FROM ${TABLE_NAME} WHERE id_user = ?`,
            id_user
        ),

    getTicketsBySpecialist: async (id_specialist) =>
        await getDb().all(
            `SELECT * FROM ${TABLE_NAME} WHERE id_specialist = ?`,
            id_specialist
        ),

    getTicketById: async (id) =>
        await getDb().get(`SELECT * FROM ${TABLE_NAME} WHERE id_ticket = ?`, id),

    assignSpecialist: async (id_ticket, id_specialist) => {
        await getDb().run(
            `UPDATE ${TABLE_NAME} SET id_specialist = ? WHERE id_ticket = ?`,
            id_specialist, id_ticket
        );
        return await module.exports.getTicketById(id_ticket);
    },
    
    updateStatus: async (id_ticket, status) => {
        await getDb().run(
            `UPDATE ${TABLE_NAME} SET status = ? WHERE id_ticket = ?`,
            status, id_ticket
        );
        return await module.exports.getTicketById(id_ticket);
    },

    updateTicket: async (id, { subject, sla_deadline, status }) => {
        await getDb().run(
            `UPDATE ${TABLE_NAME} SET subject = ?, sla_deadline = ?, status = ? WHERE id_ticket = ?`,
            subject, sla_deadline, status, id
        );
        return await module.exports.getTicketById(id);
    },

    deleteTicket: async (id) =>
        await getDb().run(`DELETE FROM ${TABLE_NAME} WHERE id_ticket = ?`, id),
};