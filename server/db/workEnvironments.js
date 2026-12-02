const { getDb } = require('./db');
const TABLE_NAME = 'work_environments';

module.exports = {
    TABLE_NAME,

    addWorkEnv: async ({ name, id_role }) => {
        const result = await getDb().run(
            `INSERT INTO ${TABLE_NAME} (name, id_role) VALUES (?, ?)`,
            name, id_role
        );
        return { id_env: result.lastID, name, id_role };
    },

    getWorkEnvs: async () =>
        await getDb().all(`SELECT * FROM ${TABLE_NAME}`),

    getWorkEnvsByRole: async (id_role) =>
        await getDb().all(
            `SELECT * FROM ${TABLE_NAME} WHERE id_role = ?`,
            id_role
        ),

    getWorkEnvById: async (id) =>
        await getDb().get(`SELECT * FROM ${TABLE_NAME} WHERE id_env = ?`, id),

    updateWorkEnv: async (id, { name, id_role }) => {
        await getDb().run(
            `UPDATE ${TABLE_NAME} SET name = ?, id_role = ? WHERE id_env = ?`,
            name, id_role, id
        );
        return await module.exports.getWorkEnvById(id);
    },

    deleteWorkEnv: async (id) =>
        await getDb().run(`DELETE FROM ${TABLE_NAME} WHERE id_env = ?`, id),
};