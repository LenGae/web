const { getDb } = require('./db');
const TABLE_NAME = 'tasks';

module.exports = {
    TABLE_NAME,

    addTask: async ({ name, id_role }) => {
        const result = await getDb().run(
            `INSERT INTO ${TABLE_NAME} (name, id_role) VALUES (?, ?)`,
            name, id_role
        );
        return { id_task: result.lastID, name, id_role };
    },

    getTasks: async () =>
        await getDb().all(`SELECT * FROM ${TABLE_NAME}`),

    getTasksByRole: async (id_role) =>
        await getDb().all(
            `SELECT * FROM ${TABLE_NAME} WHERE id_role = ?`,
            id_role
        ),

    getTaskById: async (id) =>
        await getDb().get(`SELECT * FROM ${TABLE_NAME} WHERE id_task = ?`, id),

    updateTask: async (id, { name, id_role }) => {
        await getDb().run(
            `UPDATE ${TABLE_NAME} SET name = ?, id_role = ? WHERE id_task = ?`,
            name, id_role, id
        );
        return await module.exports.getTaskById(id);
    },

    deleteTask: async (id) =>
        await getDb().run(`DELETE FROM ${TABLE_NAME} WHERE id_task = ?`, id),
};