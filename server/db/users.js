const { getDb } = require('./db');
const md5 = require('md5');
const TABLE_NAME = 'users';

const PUBLIC_COLUMNS = `
    id_user, id_role, login, email, phone, age, education, created_at
`;

module.exports = {
    TABLE_NAME,

    addUser: async ({ login, password, email, phone, age, education, id_role }) => {
        const password_hash = md5(password);
        const result = await getDb().run(
            `INSERT INTO ${TABLE_NAME}
             (id_role, login, password_hash, email, phone, age, education)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            id_role, login, password_hash, email, phone, age, education
        );
        return { id_user: result.lastID, id_role, login, email, phone, age, education };
    },

    getUsers: async () =>
        await getDb().all(`SELECT ${PUBLIC_COLUMNS} FROM ${TABLE_NAME}`),

    getUserByLogin: async (login) =>
        await getDb().get(`SELECT * FROM ${TABLE_NAME} WHERE login = ?`, login),

    getUserById: async (id) =>
        await getDb().get(
            `SELECT ${PUBLIC_COLUMNS} FROM ${TABLE_NAME} WHERE id_user = ?`,
            id
        ),

    updateUser: async (id, fields) => {
        const allowed = ['id_role', 'login', 'email', 'phone', 'age', 'education'];
        const keys = Object.keys(fields).filter(k => allowed.includes(k));
        if (keys.length === 0) return null;

        const setClause = keys.map(k => `${k} = ?`).join(', ');
        const values = keys.map(k => fields[k]);
        await getDb().run(
            `UPDATE ${TABLE_NAME} SET ${setClause} WHERE id_user = ?`,
            ...values, id
        );
        return await module.exports.getUserById(id);
    },

    updatePassword: async (id, newPassword) => {
        const password_hash = md5(newPassword);
        await getDb().run(
            `UPDATE ${TABLE_NAME} SET password_hash = ? WHERE id_user = ?`,
            password_hash, id
        );
    },

    deleteUser: async (id) =>
        await getDb().run(`DELETE FROM ${TABLE_NAME} WHERE id_user = ?`, id),
};