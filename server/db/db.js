const sqlite3 = require('sqlite3');
const { open } = require('sqlite');

let db;

const initDb = async () => {
    if (!db) {
        db = await open({
            filename: 'database.db',
            driver: sqlite3.Database
        });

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
        CREATE TABLE IF NOT EXISTS tariffs (
            id_tariff     INTEGER PRIMARY KEY AUTOINCREMENT,
            name          TEXT NOT NULL,
            price         DECIMAL(10,2) NOT NULL,
            duration_days INTEGER NOT NULL,
            devices_limit INTEGER DEFAULT 5,
            description   TEXT,
            is_popular    INTEGER DEFAULT 0,
            is_active     INTEGER DEFAULT 1
        )
    `);

    await db.exec(`
        CREATE TABLE IF NOT EXISTS promocodes (
            id_promocode     INTEGER PRIMARY KEY AUTOINCREMENT,
            code             TEXT NOT NULL UNIQUE,
            discount_percent INTEGER NOT NULL CHECK (discount_percent BETWEEN 1 AND 90),
            max_uses         INTEGER DEFAULT 100,
            used_count       INTEGER DEFAULT 0,
            valid_until      TEXT NOT NULL,
            is_active        INTEGER DEFAULT 1
        )
    `);

    await db.exec(`
        CREATE TABLE IF NOT EXISTS subscriptions (
            id_subscription INTEGER PRIMARY KEY AUTOINCREMENT,
            id_user         INTEGER NOT NULL,
            id_tariff       INTEGER NOT NULL,
            start_date      DATETIME DEFAULT CURRENT_TIMESTAMP,
            end_date        DATETIME NOT NULL,
            status          TEXT DEFAULT 'active',
            FOREIGN KEY (id_user) REFERENCES users(id_user) ON DELETE CASCADE,
            FOREIGN KEY (id_tariff) REFERENCES tariffs(id_tariff)
        )
    `);

    await db.exec(`
        CREATE TABLE IF NOT EXISTS servers (
            id_server    INTEGER PRIMARY KEY AUTOINCREMENT,
            name         TEXT NOT NULL,
            country_code TEXT NOT NULL,
            city         TEXT NOT NULL,
            ip_address   TEXT NOT NULL,
            port         INTEGER DEFAULT 443,
            protocol     TEXT DEFAULT 'Custom UDP + VLESS',
            ping_ms      INTEGER DEFAULT 30,
            current_load INTEGER DEFAULT 25,
            is_premium   INTEGER DEFAULT 1,
            is_active    INTEGER DEFAULT 1
        )
    `);

    await db.exec(`
        CREATE TABLE IF NOT EXISTS vpn_keys (
            id_key     INTEGER PRIMARY KEY AUTOINCREMENT,
            id_user    INTEGER NOT NULL,
            id_server  INTEGER NOT NULL,
            vless_uuid TEXT NOT NULL UNIQUE,
            vless_uri  TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (id_user) REFERENCES users(id_user) ON DELETE CASCADE,
            FOREIGN KEY (id_server) REFERENCES servers(id_server) ON DELETE CASCADE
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
            id_ticket  INTEGER NOT NULL,
            id_user    INTEGER NOT NULL,
            text       TEXT NOT NULL,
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

    // Старые вспомогательные таблицы оставляем для совместимости миграций
    await db.exec(`CREATE TABLE IF NOT EXISTS skills (id_skill INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, id_role INTEGER NOT NULL)`);
    await db.exec(`CREATE TABLE IF NOT EXISTS tasks (id_task INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, id_role INTEGER NOT NULL)`);
    await db.exec(`CREATE TABLE IF NOT EXISTS work_environments (id_env INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, id_role INTEGER NOT NULL)`);
    await db.exec(`CREATE TABLE IF NOT EXISTS motivations (id_motivation INTEGER PRIMARY KEY AUTOINCREMENT, description TEXT NOT NULL, id_role INTEGER NOT NULL)`);
    await db.exec(`CREATE TABLE IF NOT EXISTS software_requirements (id_req INTEGER PRIMARY KEY AUTOINCREMENT, description TEXT NOT NULL, id_role INTEGER NOT NULL)`);

    const rolesCount = await db.get(`SELECT COUNT(*) AS cnt FROM roles`);
    if (rolesCount.cnt === 0) {
        await db.exec(`
            INSERT INTO roles (name, description) VALUES
                ('Клиент сервиса', 'Пользователь, устанавливающий ПО и оплачивающий услуги'),
                ('Специалист технической поддержки', 'Обрабатывает тикеты и консультирует клиентов'),
                ('Администратор комплекса', 'Управляет узлами, аккаунтами и публикует версии ПО')
        `);
    }

    const tariffsCount = await db.get(`SELECT COUNT(*) AS cnt FROM tariffs`);
    if (tariffsCount.cnt === 0) {
        await db.exec(`
            INSERT INTO tariffs (name, price, duration_days, devices_limit, description, is_popular, is_active) VALUES
                ('Базовый (1 месяц)', 590, 30, 3, 'Все 4 страны • Custom UDP и VLESS • Базовая поддержка', 0, 1),
                ('Оптимальный (12 месяцев)', 4590, 365, 7, 'Экономия 35% • Макс. скорость • Выделенный IP + SLA 24/7', 1, 1),
                ('Стандарт (6 месяцев)', 2890, 180, 5, 'Экономия 18% • До 5 устройств • Автосмена ключей VLESS', 0, 1)
        `);
    }

    const promoCount = await db.get(`SELECT COUNT(*) AS cnt FROM promocodes`);
    if (promoCount.cnt === 0) {
        await db.exec(`
            INSERT INTO promocodes (code, discount_percent, max_uses, used_count, valid_until, is_active) VALUES
                ('NSU_STUDENT_2026', 15, 500, 0, '2027-12-31', 1),
                ('START10', 10, 1000, 0, '2027-12-31', 1)
        `);
    }

    const srvCount = await db.get(`SELECT COUNT(*) AS cnt FROM servers`);
    if (srvCount.cnt === 0) {
        await db.exec(`
            INSERT INTO servers (name, country_code, city, ip_address, port, protocol, ping_ms, current_load, is_premium, is_active) VALUES
                ('NL-Amsterdam-01 (Базовый)', 'NL', 'Амстердам', '91.107.18.42', 51820, 'Custom UDP', 34, 48, 0, 1),
                ('DE-Frankfurt-04', 'DE', 'Франкфурт-на-Майне', '185.143.220.14', 443, 'Custom UDP + VLESS', 24, 27, 1, 1),
                ('FI-Helsinki-02', 'FI', 'Хельсинки', '194.87.105.77', 443, 'Custom UDP + VLESS', 19, 18, 1, 1),
                ('US-NewYork-01', 'US', 'Нью-Йорк', '146.190.45.19', 443, 'Custom UDP + VLESS', 118, 35, 1, 1)
        `);
    }
};

const getDb = () => db;

module.exports = {
    initDb,
    getDb
};
