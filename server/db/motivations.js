const { getDb } = require('./db');
const TABLE_NAME = 'motivations';

module.exports = {
    TABLE_NAME,

    addMotivation: async ({ description, id_role }) => {
        const result = await getDb().run(
            `INSERT INTO ${TABLE_NAME} (description, id_role) VALUES (?, ?)`,
            description, id_role
        );
        return { id_motivation: result.lastID, description, id_role };
    },

    getMotivations: async () =>
        await getDb().all(`SELECT * FROM ${TABLE_NAME}`),

    getMotivationsByRole: async (id_role) =>
        await getDb().all(
            `SELECT * FROM ${TABLE_NAME} WHERE id_role = ?`,
            id_role
        ),

    getMotivationById: async (id) =>
        await getDb().get(
            `SELECT * FROM ${TABLE_NAME} WHERE id_motivation = ?`,
            id
        ),

    updateMotivation: async (id, { description, id_role }) => {
        await getDb().run(
            `UPDATE ${TABLE_NAME} SET description = ?, id_role = ? WHERE id_motivation = ?`,
            description, id_role, id
        );
        return await module.exports.getMotivationById(id);
    },

    deleteMotivation: async (id) =>
        await getDb().run(`DELETE FROM ${TABLE_NAME} WHERE id_motivation = ?`, id),
};