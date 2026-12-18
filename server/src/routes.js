import { z } from 'zod';
import { db } from './db.js';
import { authRequired } from './auth.js';
import { requireModule } from './roles.js';
import { computeLoad, teamLoadSeries } from './load.js';

const nn = (s) => s.nullable().optional();
const str = (n) => z.string().trim().max(n);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const schemas = {
  team: z.object({ name: str(120).min(1), category: nn(str(60)), season: nn(str(40)), notes: nn(str(2000)) }),
  player: z.object({
    team_id: z.number().int(),
    full_name: str(120).min(1),
    number: nn(z.number().int().min(0).max(999)),
    position: nn(str(40)),
    birth_date: nn(date),
    height_cm: nn(z.number().min(50).max(260)),
    weight_kg: nn(z.number().min(10).max(250)),
    foot: nn(z.enum(['right', 'left', 'both'])),
    notes: nn(str(2000)),
  }),
  exercise: z.object({
    title: str(160).min(1),
    category: nn(str(60)),
    objective: nn(str(300)),
    duration_min: nn(z.number().int().min(1).max(300)),
    players_min: nn(z.number().int().min(1).max(60)),
    players_max: nn(z.number().int().min(1).max(60)),
    intensity: nn(z.enum(['low', 'medium', 'high'])),
    description: nn(str(5000)),
    tags: nn(str(300)),
  }),
  session: z.object({
    team_id: z.number().int(),
    title: str(160).min(1),
    date,
    start_time: nn(z.string().regex(/^\d{2}:\d{2}$/)),
    duration_min: nn(z.number().int().min(1).max(400)),
    type: nn(str(40)),
    objective: nn(str(300)),
    notes: nn(str(3000)),
    status: z.enum(['planned', 'done', 'cancelled']).optional(),
    exercises: z
      .array(z.object({ exercise_id: z.number().int(), duration_min: nn(z.number().int().min(1).max(300)), notes: nn(str(500)) }))
      .optional(),
  }),
};

const bad = (res, p) => res.status(400).json({ error: 'validation', details: p.error.flatten() });
const id = (req) => Number.parseInt(req.params.id, 10);

// Generic owner-scoped CRUD helper for flat tables.
function crud(app, { path, table, mod, schema, cols, order, checks = [] }) {
  const mw = [authRequired, requireModule(mod)];
  const verify = (req, d) => {
    for (const [field, tbl] of checks) {
      if (d[field] != null && !db.prepare(`SELECT 1 FROM ${tbl} WHERE id = ? AND owner_id = ?`).get(d[field], req.user.id)) return field;
    }
    return null;
  };

  app.get(`/api/${path}`, ...mw, (req, res) => {
    const where = ['owner_id = ?'];
    const args = [req.user.id];
    for (const f of cols.filter((c) => c.endsWith('_id'))) {
      if (req.query[f]) { where.push(`${f} = ?`); args.push(Number(req.query[f])); }
    }
    res.json(db.prepare(`SELECT * FROM ${table} WHERE ${where.join(' AND ')} ORDER BY ${order}`).all(...args));
  });

  app.get(`/api/${path}/:id`, ...mw, (req, res) => {
    const row = db.prepare(`SELECT * FROM ${table} WHERE id = ? AND owner_id = ?`).get(id(req), req.user.id);
    row ? res.json(row) : res.status(404).json({ error: 'not_found' });
  });

  app.post(`/api/${path}`, ...mw, (req, res) => {
    const p = schema.safeParse(req.body);
    if (!p.success) return bad(res, p);
    const f = verify(req, p.data);
    if (f) return res.status(400).json({ error: 'invalid_reference', field: f });
    const keys = cols.filter((c) => p.data[c] !== undefined);
    const info = db
      .prepare(`INSERT INTO ${table} (owner_id, ${keys.join(',')}) VALUES (?, ${keys.map(() => '?').join(',')})`)
      .run(req.user.id, ...keys.map((k) => p.data[k]));
    res.status(201).json(db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(info.lastInsertRowid));
  });

  app.patch(`/api/${path}/:id`, ...mw, (req, res) => {
    const p = schema.partial().safeParse(req.body);
    if (!p.success) return bad(res, p);
    const cur = db.prepare(`SELECT 1 FROM ${table} WHERE id = ? AND owner_id = ?`).get(id(req), req.user.id);
    if (!cur) return res.status(404).json({ error: 'not_found' });
    const f = verify(req, p.data);
    if (f) return res.status(400).json({ error: 'invalid_reference', field: f });
    const keys = cols.filter((c) => p.data[c] !== undefined);
    if (keys.length) {
      db.prepare(`UPDATE ${table} SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`).run(...keys.map((k) => p.data[k]), id(req));
    }
    res.json(db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id(req)));
  });

  app.delete(`/api/${path}/:id`, ...mw, (req, res) => {
    const r = db.prepare(`DELETE FROM ${table} WHERE id = ? AND owner_id = ?`).run(id(req), req.user.id);
    r.changes ? res.json({ ok: true }) : res.status(404).json({ error: 'not_found' });
  });
}

export function registerRoutes(app) {
  crud(app, { path: 'teams', table: 'teams', mod: 'teams', schema: schemas.team, cols: ['name', 'category', 'season', 'notes'], order: 'name COLLATE NOCASE' });
  crud(app, {
    path: 'players', table: 'players', mod: 'players', schema: schemas.player,
    cols: ['team_id', 'full_name', 'number', 'position', 'birth_date', 'height_cm', 'weight_kg', 'foot', 'notes'],
    order: 'number, full_name COLLATE NOCASE', checks: [['team_id', 'teams']],
  });
  crud(app, {
    path: 'exercises', table: 'exercises', mod: 'exercises', schema: schemas.exercise,
    cols: ['title', 'category', 'objective', 'duration_min', 'players_min', 'players_max', 'intensity', 'description', 'tags'],
    order: 'title COLLATE NOCASE',
  });

  // ---- sessions (custom: nested exercises + attendance + load) ----
  const mw = [authRequired, requireModule('sessions')];
  const hydrate = (s) => ({
    ...s,
    exercises: db
      .prepare(`SELECT se.id, se.exercise_id, se.position, se.duration_min, se.notes, e.title, e.category
                FROM session_exercises se JOIN exercises e ON e.id = se.exercise_id
                WHERE se.session_id = ? ORDER BY se.position`).all(s.id),
  });
  const ownTeam = (uid, tid) => db.prepare('SELECT 1 FROM teams WHERE id = ? AND owner_id = ?').get(tid, uid);
  const setExercises = (uid, sid, list = []) => {
    db.prepare('DELETE FROM session_exercises WHERE session_id = ?').run(sid);
    const ins = db.prepare('INSERT INTO session_exercises (session_id, exercise_id, position, duration_min, notes) VALUES (?,?,?,?,?)');
    list.forEach((x, i) => {
      if (db.prepare('SELECT 1 FROM exercises WHERE id = ? AND owner_id = ?').get(x.exercise_id, uid)) {
        ins.run(sid, x.exercise_id, i, x.duration_min ?? null, x.notes ?? null);
      }
    });
  };
  const SCOLS = ['team_id', 'title', 'date', 'start_time', 'duration_min', 'type', 'objective', 'notes', 'status'];

  app.get('/api/sessions', ...mw, (req, res) => {
    const w = ['owner_id = ?']; const a = [req.user.id];
    if (req.query.team_id) { w.push('team_id = ?'); a.push(Number(req.query.team_id)); }
    if (req.query.from) { w.push('date >= ?'); a.push(String(req.query.from)); }
    if (req.query.to) { w.push('date <= ?'); a.push(String(req.query.to)); }
    res.json(db.prepare(`SELECT * FROM sessions WHERE ${w.join(' AND ')} ORDER BY date DESC, start_time DESC`).all(...a));
  });

  app.get('/api/sessions/:id', ...mw, (req, res) => {
    const s = db.prepare('SELECT * FROM sessions WHERE id = ? AND owner_id = ?').get(id(req), req.user.id);
    if (!s) return res.status(404).json({ error: 'not_found' });
    const attendance = db.prepare('SELECT player_id, status FROM attendance WHERE session_id = ?').all(s.id);
    const load = db.prepare('SELECT player_id, rpe, minutes, load, notes FROM load_entries WHERE session_id = ?').all(s.id);
    res.json({ ...hydrate(s), attendance, load });
  });

  app.post('/api/sessions', ...mw, (req, res) => {
    const p = schemas.session.safeParse(req.body);
    if (!p.success) return bad(res, p);
    if (!ownTeam(req.user.id, p.data.team_id)) return res.status(400).json({ error: 'invalid_reference', field: 'team_id' });
    const keys = SCOLS.filter((c) => p.data[c] !== undefined);
    const tx = db.transaction(() => {
      const info = db.prepare(`INSERT INTO sessions (owner_id, ${keys.join(',')}) VALUES (?, ${keys.map(() => '?').join(',')})`)
        .run(req.user.id, ...keys.map((k) => p.data[k]));
      setExercises(req.user.id, info.lastInsertRowid, p.data.exercises);
      return info.lastInsertRowid;
    });
    const sid = tx();
    res.status(201).json(hydrate(db.prepare('SELECT * FROM sessions WHERE id = ?').get(sid)));
  });

  app.patch('/api/sessions/:id', ...mw, (req, res) => {
    const p = schemas.session.partial().safeParse(req.body);
    if (!p.success) return bad(res, p);
    const cur = db.prepare('SELECT * FROM sessions WHERE id = ? AND owner_id = ?').get(id(req), req.user.id);
    if (!cur) return res.status(404).json({ error: 'not_found' });
    if (p.data.team_id != null && p.data.team_id !== cur.team_id) {
      return res.status(400).json({ error: 'team_locked' }); // changing team would orphan attendance/load
    }
    const keys = SCOLS.filter((c) => c !== 'team_id' && p.data[c] !== undefined);
    db.transaction(() => {
      if (keys.length) db.prepare(`UPDATE sessions SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`).run(...keys.map((k) => p.data[k]), cur.id);
      if (p.data.exercises) setExercises(req.user.id, cur.id, p.data.exercises);
    })();
    res.json(hydrate(db.prepare('SELECT * FROM sessions WHERE id = ?').get(cur.id)));
  });

  app.delete('/api/sessions/:id', ...mw, (req, res) => {
    const r = db.prepare('DELETE FROM sessions WHERE id = ? AND owner_id = ?').run(id(req), req.user.id);
    r.changes ? res.json({ ok: true }) : res.status(404).json({ error: 'not_found' });
  });

  app.put('/api/sessions/:id/attendance', ...mw, (req, res) => {
    const s = db.prepare('SELECT * FROM sessions WHERE id = ? AND owner_id = ?').get(id(req), req.user.id);
    if (!s) return res.status(404).json({ error: 'not_found' });
    const p = z.array(z.object({ player_id: z.number().int(), status: z.enum(['present', 'absent', 'injured', 'excused']) })).safeParse(req.body?.entries);
    if (!p.success) return bad(res, p);
    const valid = new Set(db.prepare('SELECT id FROM players WHERE team_id = ? AND owner_id = ?').all(s.team_id, req.user.id).map((r) => r.id));
    db.transaction(() => {
      db.prepare('DELETE FROM attendance WHERE session_id = ?').run(s.id);
      const ins = db.prepare('INSERT INTO attendance (session_id, player_id, status) VALUES (?,?,?)');
      for (const e of p.data) if (valid.has(e.player_id)) ins.run(s.id, e.player_id, e.status);
    })();
    res.json({ ok: true });
  });

  // ---- training load ----
  const lmw = [authRequired, requireModule('load')];
  app.put('/api/sessions/:id/load', ...lmw, (req, res) => {
    const s = db.prepare('SELECT * FROM sessions WHERE id = ? AND owner_id = ?').get(id(req), req.user.id);
    if (!s) return res.status(404).json({ error: 'not_found' });
    const p = z.array(z.object({
      player_id: z.number().int(),
      rpe: z.number().min(0).max(10),
      minutes: z.number().min(0).max(400),
      notes: nn(str(300)),
    })).safeParse(req.body?.entries);
    if (!p.success) return bad(res, p);
    const valid = new Set(db.prepare('SELECT id FROM players WHERE team_id = ? AND owner_id = ?').all(s.team_id, req.user.id).map((r) => r.id));
    db.transaction(() => {
      db.prepare('DELETE FROM load_entries WHERE session_id = ?').run(s.id);
      const ins = db.prepare('INSERT INTO load_entries (owner_id, session_id, player_id, rpe, minutes, load, notes) VALUES (?,?,?,?,?,?,?)');
      for (const e of p.data) if (valid.has(e.player_id)) ins.run(req.user.id, s.id, e.player_id, e.rpe, e.minutes, e.rpe * e.minutes, e.notes ?? null);
    })();
    res.json({ ok: true });
  });

  app.get('/api/load/team/:teamId', ...lmw, (req, res) => {
    const tid = Number(req.params.teamId);
    if (!ownTeam(req.user.id, tid)) return res.status(404).json({ error: 'not_found' });
    const asOf = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.asOf)) ? String(req.query.asOf) : new Date().toISOString().slice(0, 10);
    res.json({ asOf, players: computeLoad(req.user.id, tid, asOf), series: teamLoadSeries(req.user.id, tid, asOf, 56) });
  });

  // ---- dashboard (everything computed from the user's real data) ----
  app.get('/api/dashboard', authRequired, requireModule('dashboard'), (req, res) => {
    const uid = req.user.id;
    const today = new Date().toISOString().slice(0, 10);
    const count = (t) => db.prepare(`SELECT COUNT(*) c FROM ${t} WHERE owner_id = ?`).get(uid).c;
    res.json({
      today,
      counts: { teams: count('teams'), players: count('players'), exercises: count('exercises'), sessions: count('sessions') },
      upcoming: db.prepare(`SELECT s.*, t.name AS team_name FROM sessions s JOIN teams t ON t.id = s.team_id
        WHERE s.owner_id = ? AND s.date >= ? AND s.status = 'planned' ORDER BY s.date, s.start_time LIMIT 5`).all(uid, today),
      recent: db.prepare(`SELECT s.*, t.name AS team_name FROM sessions s JOIN teams t ON t.id = s.team_id
        WHERE s.owner_id = ? AND s.date < ? ORDER BY s.date DESC LIMIT 5`).all(uid, today),
      alerts: db.prepare('SELECT id FROM teams WHERE owner_id = ?').all(uid)
        .flatMap((t) => computeLoad(uid, t.id, today).filter((p) => p.flag).map((p) => ({ ...p, team_id: t.id }))).slice(0, 10),
    });
  });
}
