import { mkdirSync } from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

const DB_KEY = '__dashboard_avian_db__';

export class UserError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

// Opened on first use so that `next build` never creates or touches the database.
function getDb() {
  if (globalThis[DB_KEY]) return globalThis[DB_KEY];

  const file = path.resolve(process.env.DB_PATH || 'data/dashboard.sqlite');
  mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      username    TEXT PRIMARY KEY COLLATE NOCASE,
      isAdmin     INTEGER NOT NULL DEFAULT 0 CHECK (isAdmin IN (0, 1)),
      permissions TEXT NOT NULL DEFAULT '[]'
    );
    INSERT INTO users (username, isAdmin) SELECT 'admin', 1 WHERE NOT EXISTS (SELECT 1 FROM users);
  `);

  globalThis[DB_KEY] = db;
  return db;
}

function toUser(row) {
  return row && { username: row.username, isAdmin: row.isAdmin === 1, permissions: JSON.parse(row.permissions) };
}

export function getUser(username) {
  return toUser(getDb().prepare('SELECT * FROM users WHERE username = ?').get(username)) || null;
}

export function listUsers() {
  return getDb().prepare('SELECT * FROM users ORDER BY username').all().map(toUser);
}

export function createUser({ username, isAdmin = false, permissions = [] }) {
  const { changes } = getDb()
    .prepare('INSERT INTO users (username, isAdmin, permissions) VALUES (?, ?, ?) ON CONFLICT DO NOTHING')
    .run(username, isAdmin ? 1 : 0, JSON.stringify(permissions));
  if (!changes) throw new UserError('Username sudah digunakan.', 409);
  return getUser(username);
}

function requireUser(username) {
  const user = getUser(username);
  if (!user) throw new UserError('User tidak ditemukan.', 404);
  return user;
}

function assertNotLastAdmin(user) {
  if (!user.isAdmin) return;
  const { count } = getDb().prepare('SELECT COUNT(*) AS count FROM users WHERE isAdmin = 1').get();
  if (count <= 1) throw new UserError('Admin terakhir tidak dapat dihapus atau diturunkan.', 409);
}

export function updateUser(username, changes) {
  return getDb().transaction(() => {
    const user = requireUser(username);
    const next = { ...user, ...changes };
    if (!next.isAdmin) assertNotLastAdmin(user);
    getDb()
      .prepare('UPDATE users SET isAdmin = ?, permissions = ? WHERE username = ?')
      .run(next.isAdmin ? 1 : 0, JSON.stringify(next.permissions), username);
    return getUser(username);
  }).immediate();
}

export function deleteUser(username) {
  getDb().transaction(() => {
    assertNotLastAdmin(requireUser(username));
    getDb().prepare('DELETE FROM users WHERE username = ?').run(username);
  }).immediate();
}
