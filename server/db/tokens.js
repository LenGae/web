const crypto = require('crypto');
const { getDb } = require('./db');
const TABLE_NAME = 'tokens';

const ACCESS_TTL_MS  = 15 * 60 * 1000;
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const toSqlDate = (d) => d.toISOString().replace('T', ' ').slice(0, 19);

module.exports = {
    TABLE_NAME,
    ACCESS_TTL_MS,
    REFRESH_TTL_MS,

    addTokens: async (userId) => {
        const access_token    = crypto.randomUUID();
        const refresh_token   = crypto.randomUUID();
        const access_expires  = toSqlDate(new Date(Date.now() + ACCESS_TTL_MS));
        const refresh_expires = toSqlDate(new Date(Date.now() + REFRESH_TTL_MS));

        const existing = await getDb().get(
            `SELECT id FROM ${TABLE_NAME} WHERE userId = ?`,
            userId
        );

        if (existing) {
            await getDb().run(
                `UPDATE ${TABLE_NAME}
                 SET access_token = ?, access_expires = ?,
                     refresh_token = ?, refresh_expires = ?
                 WHERE userId = ?`,
                access_token, access_expires,
                refresh_token, refresh_expires,
                userId
            );
        } else {
            await getDb().run(
                `INSERT INTO ${TABLE_NAME}
                 (userId, access_token, access_expires, refresh_token, refresh_expires)
                 VALUES (?, ?, ?, ?, ?)`,
                userId, access_token, access_expires,
                refresh_token, refresh_expires
            );
        }

        return { access_token, refresh_token };
    },

    getUserIdByAccessToken: async (token) => {
        if (!token) return null;

        const row = await getDb().get(
            `SELECT userId FROM ${TABLE_NAME}
             WHERE access_token = ?
               AND access_expires > datetime('now')`,
            token
        );

        return row?.userId ?? null;
    },

    getUserIdByRefreshToken: async (token) => {
        if (!token) return null;

        const row = await getDb().get(
            `SELECT userId FROM ${TABLE_NAME}
             WHERE refresh_token = ?
               AND refresh_expires > datetime('now')`,
            token
        );

        return row?.userId ?? null;
    },

    updateAccessToken: async (userId) => {
        const access_token   = crypto.randomUUID();
        const access_expires = toSqlDate(new Date(Date.now() + ACCESS_TTL_MS));

        await getDb().run(
            `UPDATE ${TABLE_NAME}
             SET access_token = ?, access_expires = ?
             WHERE userId = ?`,
            access_token, access_expires, userId
        );

        return { access_token };
    },

    deleteByRefreshToken: async (token) => {
        await getDb().run(`DELETE FROM ${TABLE_NAME} WHERE refresh_token = ?`, token);
    },

    deleteByUserId: async (userId) => {
        await getDb().run(`DELETE FROM ${TABLE_NAME} WHERE userId = ?`, userId);
    },
};