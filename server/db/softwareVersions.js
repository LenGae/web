const { getDb } = require('./db');
const TABLE_NAME = 'software_versions';

module.exports = {
    TABLE_NAME,

    addVersion: async ({ version, published_by }) => {
        const result = await getDb().run(
            `INSERT INTO ${TABLE_NAME} (version, published_by) VALUES (?, ?)`,
            version, published_by
        );
        return { id_version: result.lastID, version, published_by };
    },

    getVersions: async () =>
        await getDb().all(`SELECT * FROM ${TABLE_NAME} ORDER BY created_at DESC`),

    getVersionsByPublisher: async (published_by) =>
        await getDb().all(
            `SELECT * FROM ${TABLE_NAME} WHERE published_by = ? ORDER BY created_at DESC`,
            published_by
        ),

    getVersionById: async (id) =>
        await getDb().get(`SELECT * FROM ${TABLE_NAME} WHERE id_version = ?`, id),

    getLatestVersion: async () =>
        await getDb().get(
            `SELECT * FROM ${TABLE_NAME} ORDER BY created_at DESC LIMIT 1`
        ),

    updateVersion: async (id, { version }) => {
        await getDb().run(
            `UPDATE ${TABLE_NAME} SET version = ? WHERE id_version = ?`,
            version, id
        );
        return await module.exports.getVersionById(id);
    },

    deleteVersion: async (id) =>
        await getDb().run(`DELETE FROM ${TABLE_NAME} WHERE id_version = ?`, id),
};