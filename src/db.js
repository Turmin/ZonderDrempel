'use strict';

const path = require('node:path');
const fs = require('node:fs');
const Database = require('better-sqlite3');

const dataDir = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(path.join(dataDir, 'zonderdrempel.sqlite'));
db.pragma('journal_mode = DELETE');

db.exec(`
  CREATE TABLE IF NOT EXISTS scans (
    id TEXT PRIMARY KEY,
    url TEXT NOT NULL,
    result TEXT NOT NULL,
    ip_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS contacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    company TEXT,
    shop_url TEXT,
    platform TEXT,
    message TEXT,
    scan_id TEXT,
    ip_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS rate_events (
    kind TEXT NOT NULL,
    ip_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_rate ON rate_events (kind, ip_hash, created_at);
`);

const stmts = {
  insertScan: db.prepare('INSERT INTO scans (id, url, result, ip_hash) VALUES (?, ?, ?, ?)'),
  getScan: db.prepare('SELECT id, url, result, created_at FROM scans WHERE id = ?'),
  insertContact: db.prepare(`INSERT INTO contacts (name, email, company, shop_url, platform, message, scan_id, ip_hash)
    VALUES (@name, @email, @company, @shop_url, @platform, @message, @scan_id, @ip_hash)`),
  countRate: db.prepare(`SELECT COUNT(*) AS n FROM rate_events
    WHERE kind = ? AND ip_hash = ? AND created_at > datetime('now', ?)`),
  addRate: db.prepare('INSERT INTO rate_events (kind, ip_hash) VALUES (?, ?)'),
  pruneRate: db.prepare("DELETE FROM rate_events WHERE created_at < datetime('now', '-2 days')"),
};

/** Returns false when the limit for this IP and action has been reached. */
function allow(kind, ipHash, max, window = '-1 hour') {
  if (stmts.countRate.get(kind, ipHash, window).n >= max) return false;
  stmts.addRate.run(kind, ipHash);
  return true;
}

setInterval(() => stmts.pruneRate.run(), 6 * 60 * 60 * 1000).unref();

module.exports = {
  saveScan: (id, url, result, ipHash) => stmts.insertScan.run(id, url, JSON.stringify(result), ipHash),
  getScan: (id) => {
    const row = stmts.getScan.get(id);
    return row ? { ...row, result: JSON.parse(row.result) } : null;
  },
  saveContact: (c) => stmts.insertContact.run(c),
  allow,
};
