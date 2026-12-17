import 'server-only';
import mysql from 'mysql2/promise';

// One shared connection pool. Details come from Hostinger environment variables.
const g = globalThis as unknown as { __tbossPool?: mysql.Pool; __tbossReady?: Promise<void> };

function pool() {
  if (!g.__tbossPool) {
    if (!process.env.DB_NAME) throw new Error('Database not configured: add DB_HOST, DB_NAME, DB_USER and DB_PASSWORD in Hostinger.');
    g.__tbossPool = mysql.createPool({
      // Node can read 'localhost' as the IPv6 address, which Hostinger's MySQL may not listen on.
      host: !process.env.DB_HOST || process.env.DB_HOST === 'localhost' ? '127.0.0.1' : process.env.DB_HOST,
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      connectionLimit: 5,
      charset: 'utf8mb4',
      dateStrings: true,
      timezone: 'Z',
    });
  }
  return g.__tbossPool;
}

// Tables are created automatically the first time the app talks to the database.
// New columns or tables in later phases are added to this list the same way.
const schema = [
  `CREATE TABLE IF NOT EXISTS galleries (
    id INT AUTO_INCREMENT PRIMARY KEY,
    slug VARCHAR(80) NOT NULL UNIQUE,
    access_key VARCHAR(40) NOT NULL,
    title VARCHAR(200) NOT NULL,
    client_name VARCHAR(160) NOT NULL,
    client_emails TEXT NOT NULL,
    session_date DATE NULL,
    location VARCHAR(200) NULL,
    stage ENUM('draft','selection','finished') NOT NULL DEFAULT 'draft',
    cover_photo_id INT NULL,
    selection_limit INT NOT NULL DEFAULT 0,
    extra_price VARCHAR(40) NULL,
    choose_by DATE NULL,
    expires_on DATE NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS photos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    gallery_id INT NOT NULL,
    folder ENUM('unedited','edited') NOT NULL,
    filename VARCHAR(255) NOT NULL,
    storage_key VARCHAR(255) NOT NULL,
    width INT NOT NULL DEFAULT 0,
    height INT NOT NULL DEFAULT 0,
    bytes BIGINT NOT NULL DEFAULT 0,
    ready TINYINT(1) NOT NULL DEFAULT 0,
    sort_order INT NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uniq_name (gallery_id, folder, filename),
    KEY by_gallery (gallery_id, folder, sort_order)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS gallery_sections (
    id INT AUTO_INCREMENT PRIMARY KEY,
    gallery_id INT NOT NULL,
    name VARCHAR(80) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    KEY by_gallery (gallery_id, sort_order)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS upload_usage (
    day DATE PRIMARY KEY,
    bytes BIGINT NOT NULL DEFAULT 0
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS favourites (
    gallery_id INT NOT NULL,
    photo_id INT NOT NULL,
    email VARCHAR(200) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (photo_id, email),
    KEY by_gallery (gallery_id, email)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS selections (
    id INT AUTO_INCREMENT PRIMARY KEY,
    gallery_id INT NOT NULL,
    email VARCHAR(200) NOT NULL,
    photo_ids TEXT NOT NULL,
    submitted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY by_gallery (gallery_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS downloads (
    id INT AUTO_INCREMENT PRIMARY KEY,
    gallery_id INT NOT NULL,
    photo_id INT NOT NULL,
    email VARCHAR(200) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY by_gallery (gallery_id),
    KEY by_photo (photo_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  // ---- Phase 3: studio admin ----
  `CREATE TABLE IF NOT EXISTS settings (
    k VARCHAR(60) PRIMARY KEY,
    v MEDIUMTEXT NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS clients (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(160) NOT NULL,
    email VARCHAR(200) NULL,
    phone VARCHAR(40) NULL,
    instagram VARCHAR(80) NULL,
    source ENUM('website','imported','manual') NOT NULL DEFAULT 'manual',
    notes TEXT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY by_email (email)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS enquiries (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(160) NOT NULL,
    email VARCHAR(200) NOT NULL,
    phone VARCHAR(40) NULL,
    session_type VARCHAR(40) NULL,
    wanted_date VARCHAR(20) NULL,
    location VARCHAR(160) NULL,
    found_via VARCHAR(40) NULL,
    message TEXT NULL,
    status ENUM('new','replied','converted','archived') NOT NULL DEFAULT 'new',
    client_id INT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    client_id INT NOT NULL,
    title VARCHAR(160) NOT NULL,
    package_name VARCHAR(160) NULL,
    gallery_id INT NULL,
    delivered_at DATETIME NULL,
    cancelled_at DATETIME NULL,
    notes TEXT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY by_client (client_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS invoices (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL UNIQUE,
    number VARCHAR(20) NOT NULL,
    token VARCHAR(40) NOT NULL UNIQUE,
    version INT NOT NULL DEFAULT 1,
    items MEDIUMTEXT NOT NULL,
    discount BIGINT NOT NULL DEFAULT 0,
    total BIGINT NOT NULL DEFAULT 0,
    deposit BIGINT NOT NULL DEFAULT 0,
    due_date DATE NULL,
    note TEXT NULL,
    sent_at DATETIME NULL,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS invoice_versions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    invoice_id INT NOT NULL,
    version INT NOT NULL,
    items MEDIUMTEXT NOT NULL,
    total BIGINT NOT NULL,
    sent TINYINT(1) NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY by_invoice (invoice_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS payments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    amount BIGINT NOT NULL,
    method VARCHAR(40) NOT NULL,
    paid_on DATE NOT NULL,
    reference VARCHAR(120) NULL,
    note VARCHAR(255) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY by_order (order_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS bookings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL UNIQUE,
    token VARCHAR(40) NOT NULL UNIQUE,
    session_date DATE NOT NULL,
    session_time VARCHAR(5) NOT NULL,
    duration_min INT NOT NULL DEFAULT 120,
    place ENUM('studio','location') NOT NULL DEFAULT 'studio',
    address VARCHAR(255) NOT NULL,
    notes TEXT NULL,
    confirmed_at DATETIME NULL,
    change_request TEXT NULL,
    change_requested_at DATETIME NULL,
    reminder_sent_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY by_date (session_date)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS order_events (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    text VARCHAR(400) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY by_order (order_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  // ---- Phase 4: team, website, journal ----
  `CREATE TABLE IF NOT EXISTS team (
    id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(200) NOT NULL UNIQUE,
    name VARCHAR(120) NULL,
    role ENUM('full','editor','assistant','bookkeeper') NOT NULL DEFAULT 'assistant',
    invite_token VARCHAR(40) NULL,
    invited_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    accepted_at DATETIME NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS stories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    slug VARCHAR(120) NOT NULL UNIQUE,
    status ENUM('draft','published') NOT NULL DEFAULT 'draft',
    source ENUM('manual','ai') NOT NULL DEFAULT 'manual',
    title VARCHAR(200) NOT NULL,
    category VARCHAR(40) NOT NULL DEFAULT 'Portraits',
    excerpt VARCHAR(400) NULL,
    lead TEXT NULL,
    body MEDIUMTEXT NOT NULL,
    cover_key VARCHAR(255) NULL,
    cover_alt VARCHAR(255) NULL,
    location VARCHAR(160) NULL,
    session_type VARCHAR(120) NULL,
    styling VARCHAR(160) NULL,
    keywords VARCHAR(400) NULL,
    published_at DATE NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  // ---- Work photos (posted from the admin) ----
  `CREATE TABLE IF NOT EXISTS work_photos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    story_id INT NULL,
    category VARCHAR(20) NOT NULL DEFAULT 'Portraits',
    media_base VARCHAR(255) NOT NULL,
    ext VARCHAR(5) NOT NULL DEFAULT 'webp',
    width INT NOT NULL DEFAULT 0,
    height INT NOT NULL DEFAULT 0,
    alt VARCHAR(300) NULL,
    blur TEXT NULL,
    hidden TINYINT(1) NOT NULL DEFAULT 0,
    sort_order INT NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY by_cat (category, hidden),
    KEY by_story (story_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  // ---- Preserving Legacy nominations ----
  `CREATE TABLE IF NOT EXISTS legacy_nominations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    status VARCHAR(20) NOT NULL DEFAULT 'new',
    elder_name VARCHAR(160) NOT NULL,
    known_as VARCHAR(120) NULL,
    sex VARCHAR(10) NOT NULL,
    age INT NOT NULL,
    state VARCHAR(20) NOT NULL,
    town VARCHAR(120) NOT NULL,
    languages VARCHAR(160) NULL,
    known_for VARCHAR(300) NULL,
    story TEXT NOT NULL,
    outfit VARCHAR(300) NULL,
    care_notes VARCHAR(500) NULL,
    nominator_name VARCHAR(160) NOT NULL,
    relationship VARCHAR(80) NOT NULL,
    phone VARCHAR(40) NOT NULL,
    email VARCHAR(200) NOT NULL,
    found_via VARCHAR(60) NULL,
    notes TEXT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY by_status (status, created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  // ---- Website visits (Analytics). No cookies, no IP addresses stored. ----
  `CREATE TABLE IF NOT EXISTS page_views (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    day DATE NOT NULL,
    path VARCHAR(255) NOT NULL,
    visitor CHAR(16) NOT NULL,
    new_visitor TINYINT(1) NOT NULL DEFAULT 0,
    country VARCHAR(60) NOT NULL DEFAULT 'Unknown',
    city VARCHAR(60) NULL,
    device VARCHAR(10) NOT NULL DEFAULT 'Desktop',
    browser VARCHAR(20) NOT NULL DEFAULT 'Other',
    source VARCHAR(40) NOT NULL DEFAULT 'Direct',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY by_day (day),
    KEY by_path (path, day)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  // ---- Loyalty card ----
  `CREATE TABLE IF NOT EXISTS loyalty_cards (
    id INT AUTO_INCREMENT PRIMARY KEY,
    client_id INT NOT NULL UNIQUE,
    token VARCHAR(40) NOT NULL UNIQUE,
    auth VARCHAR(40) NOT NULL,
    referred_by INT NULL,
    in_google TINYINT(1) NOT NULL DEFAULT 0,
    rev BIGINT NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  // One row per stamp. The reward is copied in when the stamp is earned, so changing the
  // reward list later never takes away something a client already has.
  `CREATE TABLE IF NOT EXISTS loyalty_stamps (
    id INT AUTO_INCREMENT PRIMARY KEY,
    client_id INT NOT NULL,
    kind ENUM('order','referral','manual') NOT NULL,
    order_id INT NULL UNIQUE,
    friend_id INT NULL UNIQUE,
    note VARCHAR(200) NULL,
    reward VARCHAR(120) NULL,
    expires_on DATE NULL,
    redeemed_at DATETIME NULL,
    redeemed_by VARCHAR(200) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY by_client (client_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  // iPhones that hold a card, so Apple can be told when it changes.
  `CREATE TABLE IF NOT EXISTS loyalty_devices (
    device_id VARCHAR(100) NOT NULL,
    card_id INT NOT NULL,
    push_token VARCHAR(200) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (device_id, card_id),
    KEY by_card (card_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
];

// Changes to tables that already exist on the live site. Each runs once; "already there" is ignored.
const changes = [
  'ALTER TABLE galleries ADD COLUMN order_id INT NULL',
  'ALTER TABLE work_photos ADD COLUMN in_work TINYINT(1) NOT NULL DEFAULT 1',
  'ALTER TABLE selections ADD COLUMN auto TINYINT(1) NOT NULL DEFAULT 0',
  'ALTER TABLE photos ADD COLUMN section_id INT NULL',
  'ALTER TABLE photos ADD COLUMN stored_bytes BIGINT NULL',
];

async function ready() {
  if (!g.__tbossReady) {
    g.__tbossReady = (async () => {
      const p = pool();
      for (const sql of schema) await p.query(sql);
      for (const sql of changes) {
        try { await p.query(sql); } catch (e) { if ((e as { code?: string }).code !== 'ER_DUP_FIELDNAME') throw e; }
      }
    })().catch((e) => {
      g.__tbossReady = undefined;
      throw e;
    });
  }
  return g.__tbossReady;
}

export async function q<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  await ready();
  const [rows] = await pool().query(sql, params);
  return rows as T[];
}

export async function exec(sql: string, params: unknown[] = []) {
  await ready();
  const [res] = await pool().execute(sql, params as (string | number | null)[]);
  return res as mysql.ResultSetHeader;
}

export const dbConfigured = () => Boolean(process.env.DB_NAME);

// Plain-language check used by the studio admin to explain connection problems.
export async function dbHealth(): Promise<{ ok: true } | { ok: false; code: string; advice: string }> {
  if (!process.env.DB_NAME) return { ok: false, code: 'NOT_SET', advice: 'DB_NAME is missing. Add DB_HOST, DB_NAME, DB_USER and DB_PASSWORD in Hostinger → Environment variables, then Redeploy.' };
  try {
    await q('SELECT 1');
    return { ok: true };
  } catch (e) {
    const err = e as { code?: string; message?: string };
    const code = err.code || 'UNKNOWN';
    const advice: Record<string, string> = {
      ER_ACCESS_DENIED_ERROR: 'The database username or password doesn’t match. In hPanel → Databases, check the full username (it starts with u…_) and reset the password if unsure, then update DB_USER and DB_PASSWORD and Redeploy.',
      ER_DBACCESS_DENIED_ERROR: 'This database user isn’t allowed into this database. In hPanel → Databases, make sure the user is linked to the database.',
      ER_BAD_DB_ERROR: 'No database with that name. Check DB_NAME: copy the full name from hPanel → Databases, including the u…_ prefix.',
      ECONNREFUSED: 'Nothing answered at DB_HOST. Try DB_HOST = 127.0.0.1, or the MySQL host name shown in hPanel → Databases.',
      ENOTFOUND: 'The DB_HOST address doesn’t exist. Copy the MySQL host from hPanel → Databases, or use localhost.',
      ETIMEDOUT: 'The database didn’t answer in time. Check DB_HOST in hPanel → Databases.',
      ER_NOT_SUPPORTED_AUTH_MODE: 'The database asked for a sign-in method this app doesn’t support. Tell Claude this code.',
    };
    return { ok: false, code, advice: advice[code] || `Unexpected database error: ${(err.message || '').slice(0, 200)}` };
  }
}
