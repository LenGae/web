const { getDb } = require('./db');
const TABLE_NAME = 'software_requirements';

module.exports = {
    TABLE_NAME,

    addRequirement: async ({ description, id_role }) => {
        const result = await getDb().run(
            `INSERT INTO ${TABLE_NAME} (description, id_role) VALUES (?, ?)`,
            description, id_role
        );
        return { id_req: result.lastID, description, id_role };
    },

    getRequirements: async () =>
        await getDb().all(`SELECT * FROM ${TABLE_NAME}`),

    getRequirementsByRole: async (id_role) =>
        await getDb().all(
            `SELECT * FROM ${TABLE_NAME} WHERE id_role = ?`,
            id_role
        ),

    getRequirementById: async (id) =>
        await getDb().get(`SELECT * FROM ${TABLE_NAME} WHERE id_req = ?`, id),

    updateRequirement: async (id, { description, id_role }) => {
        await getDb().run(
            `UPDATE ${TABLE_NAME} SET description = ?, id_role = ? WHERE id_req = ?`,
            description, id_role, id
        );
        return await module.exports.getRequirementById(id);
    },

    deleteRequirement: async (id) =>
        await getDb().run(`DELETE FROM ${TABLE_NAME} WHERE id_req = ?`, id),
};