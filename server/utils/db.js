const path = require('path');
const Database = require('better-sqlite3');

const db = new Database(path.join(__dirname, '..', 'data', 'taxila.db'));
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS orders (
    id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    razorpay_order_id       TEXT UNIQUE NOT NULL,
    razorpay_payment_id     TEXT,
    razorpay_signature      TEXT,
    amount                  INTEGER NOT NULL,   -- paise
    currency                TEXT NOT NULL DEFAULT 'INR',
    purpose                 TEXT NOT NULL,      -- 'exam' | 'parental'
    status                  TEXT NOT NULL DEFAULT 'created', -- created|captured|failed|refunded
    student_name            TEXT,
    parent_name             TEXT,
    phone                   TEXT,
    email                   TEXT,
    applying_class          TEXT,
    current_school          TEXT,
    session_date            TEXT,

    -- Legacy manual-UPI-flow fields, kept nullable for backward compatibility
    -- with any registrations recorded before the Razorpay migration.
    legacy_upi_transaction_id TEXT,
    legacy_screenshot_note    TEXT,

    created_at              TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at               TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS webhook_events (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    event_type  TEXT NOT NULL,
    payload     TEXT NOT NULL,
    received_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

module.exports = db;
