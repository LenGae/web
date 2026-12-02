const { getDb } = require('./db');
const TABLE_NAME = 'ticket_messages';

module.exports = {
    getMessagesByTicket: async (id_ticket) =>
        await getDb().all(
            `SELECT m.*, u.login as user_login
             FROM ${TABLE_NAME} m
             JOIN users u ON m.id_user = u.id_user
             WHERE m.id_ticket = ? 
             ORDER BY m.created_at ASC`,
            id_ticket
        ),

    addMessage: async ({ id_ticket, id_user, text, is_support }) => {
        const result = await getDb().run(
            `INSERT INTO ${TABLE_NAME} (id_ticket, id_user, text, is_support) VALUES (?, ?, ?, ?)`,
            id_ticket, id_user, text, is_support ? 1 : 0
        );
        return { 
            id_message: result.lastID, 
            id_ticket, 
            id_user, 
            text, 
            is_support: is_support ? 1 : 0,
            created_at: new Date().toISOString() 
        };
    }
};