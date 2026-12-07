const crypto = require('crypto');
const md5 = require('md5');
const { getDb } = require('./db');

const TABLE_NAME = 'users';

const PUBLIC_COLUMNS = `
    id_user, id_role, login, email, phone, age, education, created_at
`;

function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(password, salt, 64).toString('hex');
    return `scrypt:${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
    if (!storedHash || typeof storedHash !== 'string') return false;
    if (storedHash.startsWith('scrypt:')) {
        const [, salt, hexKey] = storedHash.split(':');
        if (!salt || !hexKey) return false;
        const derived = crypto.scryptSync(password, salt, 64);
        const keyBuf = Buffer.from(hexKey, 'hex');
        return derived.length === keyBuf.length && crypto.timingSafeEqual(derived, keyBuf);
    }
    // Плавная обратная совместимость со старыми MD5-хэшами из ранней БД
    return storedHash === md5(password);
}

module.exports = {
    TABLE_NAME,
    hashPassword,
    verifyPassword,

    addUser: async ({ login, password, email = null, phone = null, age = null, education = null, id_role = 1 }) => {
        const password_hash = hashPassword(password);
        const result = await getDb().run(
            `INSERT INTO ${TABLE_NAME}
             (id_role, login, password_hash, email, phone, age, education)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            id_role, login, password_hash, email, phone, age, education
        );
        return { id_user: result.lastID, id_role, login, email, phone, age, education };
    },

    getUsers: async () =>
        await getDb().all(`SELECT ${PUBLIC_COLUMNS} FROM ${TABLE_NAME} ORDER BY id_user DESC`),

    getUserByLogin: async (login) =>
        await getDb().get(`SELECT * FROM ${TABLE_NAME} WHERE login = ?`, login),

    getUserById: async (id) =>
        await getDb().get(
            `SELECT ${PUBLIC_COLUMNS} FROM ${TABLE_NAME} WHERE id_user = ?`,
            id
        ),

    updateUser: async (id, fields, allowRoleChange = false) => {
        const allowed = ['login', 'email', 'phone', 'age', 'education'];
        if (allowRoleChange) allowed.push('id_role');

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
        const password_hash = hashPassword(newPassword);
        const res = await getDb().run(
            `UPDATE ${TABLE_NAME} SET password_hash = ? WHERE id_user = ?`,
            password_hash, id
        );
        return res.changes > 0;
    },

    deleteUser: async (id) =>
        await getDb().run(`DELETE FROM ${TABLE_NAME} WHERE id_user = ?`, id),
};
