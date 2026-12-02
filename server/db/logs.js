const { getDb } = require('./db');
const TABLE_NAME = 'logs';

module.exports = {
    TABLE_NAME,

    addLog: async ({ id_user, event, level = 'info' }) => {
        const result = await getDb().run(
            `INSERT INTO ${TABLE_NAME} (id_user, event, level) VALUES (?, ?, ?)`,
            id_user, event, level
        );
        return { id_log: result.lastID, id_user, event, level };
    },

    getLogs: async () =>
        await getDb().all(`SELECT * FROM ${TABLE_NAME} ORDER BY created_at DESC`),

    getLogsByUser: async (id_user) =>
        await getDb().all(
            `SELECT * FROM ${TABLE_NAME} WHERE id_user = ? ORDER BY created_at DESC`,
            id_user
        ),

    getLogsByLevel: async (level) =>
        await getDb().all(
            `SELECT * FROM ${TABLE_NAME} WHERE level = ? ORDER BY created_at DESC`,
            level
        ),

    getLogById: async (id) =>
        await getDb().get(`SELECT * FROM ${TABLE_NAME} WHERE id_log = ?`, id),

    updateLog: async (id, { event, level }) => {
        await getDb().run(
            `UPDATE ${TABLE_NAME} SET event = ?, level = ? WHERE id_log = ?`,
            event, level, id
        );
        return await module.exports.getLogById(id);
    },

    deleteLog: async (id) =>
        await getDb().run(`DELETE FROM ${TABLE_NAME} WHERE id_log = ?`, id),
};