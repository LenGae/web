const sqlite3 = require('sqlite3');
const { open } = require('sqlite');

let db;

const initDb = async () => {
    if (!db) {
        db = await open({
            filename: 'database.db',
            driver: sqlite3.Database
        })

        await db.exec(`PRAGMA foreign_keys = ON;`);
    }

    await db.exec(`
        CREATE TABLE IF NOT EXISTS roles (
            id_role     INTEGER PRIMARY KEY AUTOINCREMENT,
            name        TEXT NOT NULL UNIQUE,
            description TEXT
        )
    `);

    await db.exec(`
        CREATE TABLE IF NOT EXISTS users (
            id_user       INTEGER PRIMARY KEY AUTOINCREMENT,
            id_role       INTEGER NOT NULL,
            login         TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            email         TEXT UNIQUE,
            phone         TEXT,
            age           INTEGER CHECK (age BETWEEN 16 AND 65),
            education     TEXT,
            created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (id_role) REFERENCES roles(id_role)
        )
    `);

    await db.exec(`
        CREATE TABLE IF NOT EXISTS tokens (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            userId          INTEGER NOT NULL UNIQUE,
            access_token    TEXT,
            access_expires  DATETIME,
            refresh_token   TEXT NOT NULL UNIQUE,
            refresh_expires DATETIME NOT NULL,
            created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (userId) REFERENCES users(id_user) ON DELETE CASCADE
        )
    `);

    await db.exec(`
        CREATE TABLE IF NOT EXISTS skills (
            id_skill INTEGER PRIMARY KEY AUTOINCREMENT,
            name     TEXT NOT NULL,
            id_role  INTEGER NOT NULL,
            FOREIGN KEY (id_role) REFERENCES roles(id_role) ON DELETE CASCADE
        )
    `);

    await db.exec(`
        CREATE TABLE IF NOT EXISTS tasks (
            id_task INTEGER PRIMARY KEY AUTOINCREMENT,
            name    TEXT NOT NULL,
            id_role INTEGER NOT NULL,
            FOREIGN KEY (id_role) REFERENCES roles(id_role) ON DELETE CASCADE
        )
    `);

    await db.exec(`
        CREATE TABLE IF NOT EXISTS work_environments (
            id_env  INTEGER PRIMARY KEY AUTOINCREMENT,
            name    TEXT NOT NULL,
            id_role INTEGER NOT NULL,
            FOREIGN KEY (id_role) REFERENCES roles(id_role) ON DELETE CASCADE
        )
    `);

    await db.exec(`
        CREATE TABLE IF NOT EXISTS motivations (
            id_motivation INTEGER PRIMARY KEY AUTOINCREMENT,
            description   TEXT NOT NULL,
            id_role       INTEGER NOT NULL,
            FOREIGN KEY (id_role) REFERENCES roles(id_role) ON DELETE CASCADE
        )
    `);

    await db.exec(`
        CREATE TABLE IF NOT EXISTS software_requirements (
            id_req      INTEGER PRIMARY KEY AUTOINCREMENT,
            description TEXT NOT NULL,
            id_role     INTEGER NOT NULL,
            FOREIGN KEY (id_role) REFERENCES roles(id_role) ON DELETE CASCADE
        )
    `);

    await db.exec(`
        CREATE TABLE IF NOT EXISTS software_versions (
            id_version   INTEGER PRIMARY KEY AUTOINCREMENT,
            version      TEXT NOT NULL,
            published_by INTEGER NOT NULL,
            created_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (published_by) REFERENCES users(id_user)
        )
    `);

    await db.exec(`
        CREATE TABLE IF NOT EXISTS tickets (
            id_ticket     INTEGER PRIMARY KEY AUTOINCREMENT,
            id_user       INTEGER NOT NULL,
            id_specialist INTEGER,
            subject       TEXT NOT NULL,
            status        TEXT DEFAULT 'open',
            sla_deadline  DATETIME,
            created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (id_user)       REFERENCES users(id_user),
            FOREIGN KEY (id_specialist) REFERENCES users(id_user)
        )
    `);

    await db.exec(`
        CREATE TABLE IF NOT EXISTS payments (
            id_payment INTEGER PRIMARY KEY AUTOINCREMENT,
            id_user    INTEGER NOT NULL,
            amount     DECIMAL(10,2) NOT NULL,
            status     TEXT DEFAULT 'pending',
            paid_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (id_user) REFERENCES users(id_user)
        )
    `);

    await db.exec(`
        CREATE TABLE IF NOT EXISTS ticket_messages (
            id_message INTEGER PRIMARY KEY AUTOINCREMENT,
            id_ticket INTEGER NOT NULL,
            id_user INTEGER NOT NULL,
            text TEXT NOT NULL,
            is_support INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (id_ticket) REFERENCES tickets(id_ticket),
            FOREIGN KEY (id_user) REFERENCES users(id_user)
        )
    `);

    await db.exec(`
        CREATE TABLE IF NOT EXISTS logs (
            id_log     INTEGER PRIMARY KEY AUTOINCREMENT,
            id_user    INTEGER,
            event      TEXT NOT NULL,
            level      TEXT DEFAULT 'info',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (id_user) REFERENCES users(id_user) ON DELETE SET NULL
        )
    `);

    const rolesCount = await db.get(`SELECT COUNT(*) AS cnt FROM roles`);
    if (rolesCount.cnt === 0) {
        await db.exec(`
            INSERT INTO roles (name, description) VALUES
                ('Клиент сервиса', 'Пользователь, устанавливающий ПО и оплачивающий услуги'),
                ('Специалист технической поддержки', 'Обрабатывает тикеты и консультирует клиентов'),
                ('Администратор комплекса', 'Управляет узлами, аккаунтами и публикует версии ПО')
        `);
    }
};

const getDb = () => db;

module.exports = {
    initDb,
    getDb
}