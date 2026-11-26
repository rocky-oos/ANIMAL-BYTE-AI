import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { db, mapUserRow, seedUserWorkspace } from '../database/db';
import type { UserProfile } from '../shared/types';

export interface AuthenticatedRequest extends Request {
  user?: UserProfile;
  sessionTokenHash?: string;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function createSession(userId: string): string {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();
  const expires = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  db.prepare(`
    INSERT INTO sessions (token_hash, user_id, expires_at, created_at)
    VALUES (?, ?, ?, ?)
  `).run(tokenHash, userId, expires.toISOString(), now.toISOString());

  return rawToken;
}

export function deleteSession(tokenHash: string): void {
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
}

export function getUserCount(): number {
  const row = db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number };
  return row.cnt;
}

export function registerUser(params: {
  email: string;
  name: string;
  password: string;
}): { user: UserProfile; token: string } {
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanName = params.name.trim() || cleanEmail.split('@')[0];
  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('Please provide a valid email address.');
  }
  if (params.password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
  if (existing) {
    throw new Error('An account with this email already exists.');
  }

  const isFirstUser = getUserCount() === 0;
  const userId = `usr-${crypto.randomUUID().slice(0, 12)}`;
  const now = new Date().toISOString();
  const passwordHash = hashPassword(params.password);

  db.prepare(`
    INSERT INTO users (id, email, name, password_hash, role, avatar_url, preferred_language, default_aspect_ratio, created_at)
    VALUES (?, ?, ?, ?, ?, '/src/assets/images/creator_avatar_1795616681631.jpg', 'en', '9:16', ?)
  `).run(userId, cleanEmail, cleanName, passwordHash, isFirstUser ? 'admin' : 'creator', now);

  seedUserWorkspace(userId);
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown>;
  const token = createSession(userId);
  return { user: mapUserRow(row), token };
}

export function authenticateUser(email: string, password: string): { user: UserProfile; token: string } {
  const cleanEmail = email.trim().toLowerCase();
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail) as Record<string, unknown> | undefined;
  if (!row || !verifyPassword(password, String(row.password_hash))) {
    throw new Error('Invalid email or password.');
  }
  seedUserWorkspace(String(row.id));
  const token = createSession(String(row.id));
  return { user: mapUserRow(row), token };
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const rawToken = authHeader.slice(7).trim();
  if (!rawToken) {
    res.status(401).json({ error: 'Missing bearer token.' });
    return;
  }

  const tokenHash = hashSessionToken(rawToken);
  const sessionRow = db
    .prepare('SELECT user_id, expires_at FROM sessions WHERE token_hash = ?')
    .get(tokenHash) as { user_id: string; expires_at: string } | undefined;

  if (!sessionRow) {
    res.status(401).json({ error: 'Session expired or invalid.' });
    return;
  }

  if (new Date(sessionRow.expires_at).getTime() < Date.now()) {
    deleteSession(tokenHash);
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }

  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(sessionRow.user_id) as
    | Record<string, unknown>
    | undefined;

  if (!userRow) {
    res.status(401).json({ error: 'User account not found.' });
    return;
  }

  req.user = mapUserRow(userRow);
  req.sessionTokenHash = tokenHash;
  next();
}
