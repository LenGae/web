const { getDb } = require('./db');
const TABLE_NAME = 'roles';

module.exports = {
    TABLE_NAME,

    addRole: async ({ name, description }) => {
        const result = await getDb().run(
            `INSERT INTO ${TABLE_NAME} (name, description) VALUES (?, ?)`,
            name, description
        );
        return { id_role: result.lastID, name, description };
    },

    getRoles: async () =>
        await getDb().all(`SELECT * FROM ${TABLE_NAME}`),

    getRoleById: async (id) =>
        await getDb().get(`SELECT * FROM ${TABLE_NAME} WHERE id_role = ?`, id),

    getRoleByName: async (name) =>
        await getDb().get(`SELECT * FROM ${TABLE_NAME} WHERE name = ?`, name),

    updateRole: async (id, { name, description }) => {
        await getDb().run(
            `UPDATE ${TABLE_NAME} SET name = ?, description = ? WHERE id_role = ?`,
            name, description, id
        );
        return await module.exports.getRoleById(id);
    },

    deleteRole: async (id) =>
        await getDb().run(`DELETE FROM ${TABLE_NAME} WHERE id_role = ?`, id),
};