import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { db, DATA_DIR } from './db.js';
import { SIGNUP_ROLES, modulesFor } from './roles.js';

// Persistent secret so sessions survive restarts without needing configuration.
function loadSecret() {
  if (process.env.ABS_JWT_SECRET) return process.env.ABS_JWT_SECRET;
  const f = path.join(DATA_DIR, '.jwt_secret');
  if (fs.existsSync(f)) return fs.readFileSync(f, 'utf8');
  const s = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(f, s, { mode: 0o600 });
  return s;
}
const SECRET = loadSecret();

export const publicUser = (u) => {
  if (!u) return null;
  const { password_hash, ...rest } = u;
  return { ...rest, modules: modulesFor(u.role) };
};

export const sign = (u) => jwt.sign({ uid: u.id }, SECRET, { expiresIn: '30d' });

export function authRequired(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'unauthorized' });
  try {
    const { uid } = jwt.verify(token, SECRET);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(uid);
    if (!user) return res.status(401).json({ error: 'unauthorized' });
    req.user = user;
    next();
  } catch {
    res.status(401).json({ error: 'unauthorized' });
  }
}

const signupSchema = z.object({
  email: z.string().email().max(200),
  password: z.string().min(8).max(200),
  full_name: z.string().trim().min(2).max(120),
  role: z.enum(SIGNUP_ROLES),
  lang: z.enum(['ar', 'en', 'fr']).default('ar'),
});

const profileSchema = z.object({
  full_name: z.string().trim().min(2).max(120).optional(),
  lang: z.enum(['ar', 'en', 'fr']).optional(),
  phone: z.string().max(40).nullable().optional(),
  country: z.string().max(80).nullable().optional(),
  city: z.string().max(80).nullable().optional(),
  birth_date: z.string().max(10).nullable().optional(),
  license: z.string().max(80).nullable().optional(),
  experience_years: z.number().int().min(0).max(70).nullable().optional(),
  club: z.string().max(120).nullable().optional(),
  specialty: z.string().max(120).nullable().optional(),
  bio: z.string().max(1000).nullable().optional(),
});

// naive in-memory limiter for credential endpoints
const attempts = new Map();
function limited(key) {
  const now = Date.now();
  const arr = (attempts.get(key) || []).filter((t) => now - t < 15 * 60 * 1000);
  attempts.set(key, arr);
  return arr.length >= 10;
}
const noteAttempt = (key) => attempts.set(key, [...(attempts.get(key) || []), Date.now()]);

export function registerAuthRoutes(app, upload) {
  app.post('/api/auth/signup', (req, res) => {
    const p = signupSchema.safeParse(req.body);
    if (!p.success) return res.status(400).json({ error: 'validation', details: p.error.flatten() });
    const d = p.data;
    if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(d.email)) {
      return res.status(409).json({ error: 'email_taken' });
    }
    const hash = bcrypt.hashSync(d.password, 11);
    const info = db
      .prepare('INSERT INTO users (email, password_hash, role, full_name, lang) VALUES (?,?,?,?,?)')
      .run(d.email, hash, d.role, d.full_name, d.lang);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ token: sign(user), user: publicUser(user) });
  });

  app.post('/api/auth/login', (req, res) => {
    const email = String(req.body?.email || '').trim();
    const key = `${req.ip}|${email.toLowerCase()}`;
    if (limited(key)) return res.status(429).json({ error: 'too_many_attempts' });
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user || !bcrypt.compareSync(String(req.body?.password || ''), user.password_hash)) {
      noteAttempt(key);
      return res.status(401).json({ error: 'invalid_credentials' });
    }
    res.json({ token: sign(user), user: publicUser(user) });
  });

  app.get('/api/me', authRequired, (req, res) => res.json({ user: publicUser(req.user) }));

  app.patch('/api/me', authRequired, (req, res) => {
    const p = profileSchema.safeParse(req.body);
    if (!p.success) return res.status(400).json({ error: 'validation', details: p.error.flatten() });
    const entries = Object.entries(p.data);
    if (entries.length) {
      const set = entries.map(([k]) => `${k} = ?`).join(', ');
      db.prepare(`UPDATE users SET ${set} WHERE id = ?`).run(...entries.map(([, v]) => v), req.user.id);
    }
    res.json({ user: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id)) });
  });

  app.post('/api/me/password', authRequired, (req, res) => {
    const s = z.object({ current: z.string(), next: z.string().min(8).max(200) }).safeParse(req.body);
    if (!s.success) return res.status(400).json({ error: 'validation' });
    if (!bcrypt.compareSync(s.data.current, req.user.password_hash)) {
      return res.status(401).json({ error: 'invalid_credentials' });
    }
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(bcrypt.hashSync(s.data.next, 11), req.user.id);
    res.json({ ok: true });
  });

  app.post('/api/me/avatar', authRequired, upload.single('avatar'), (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'no_file' });
    db.prepare('UPDATE users SET avatar = ? WHERE id = ?').run(`/uploads/${req.file.filename}`, req.user.id);
    res.json({ user: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id)) });
  });

  app.delete('/api/me', authRequired, (req, res) => {
    const s = z.object({ password: z.string() }).safeParse(req.body);
    if (!s.success || !bcrypt.compareSync(s.data.password, req.user.password_hash)) {
      return res.status(401).json({ error: 'invalid_credentials' });
    }
    db.prepare('DELETE FROM users WHERE id = ?').run(req.user.id);
    res.json({ ok: true });
  });
}
