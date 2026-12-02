const { getDb } = require('./db');
const TABLE_NAME = 'skills';

module.exports = {
    TABLE_NAME,

    addSkill: async ({ name, id_role }) => {
        const result = await getDb().run(
            `INSERT INTO ${TABLE_NAME} (name, id_role) VALUES (?, ?)`,
            name, id_role
        );
        return { id_skill: result.lastID, name, id_role };
    },

    getSkills: async () =>
        await getDb().all(`SELECT * FROM ${TABLE_NAME}`),

    getSkillsByRole: async (id_role) =>
        await getDb().all(
            `SELECT * FROM ${TABLE_NAME} WHERE id_role = ?`,
            id_role
        ),

    getSkillById: async (id) =>
        await getDb().get(`SELECT * FROM ${TABLE_NAME} WHERE id_skill = ?`, id),

    updateSkill: async (id, { name, id_role }) => {
        await getDb().run(
            `UPDATE ${TABLE_NAME} SET name = ?, id_role = ? WHERE id_skill = ?`,
            name, id_role, id
        );
        return await module.exports.getSkillById(id);
    },

    deleteSkill: async (id) =>
        await getDb().run(`DELETE FROM ${TABLE_NAME} WHERE id_skill = ?`, id),
};