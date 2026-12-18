import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.ABS_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'abs-'));
const { app } = await import('../src/index.js');
const server = app.listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
const call = async (m, p, body, tok) => {
  const r = await fetch(base + p, { method: m, headers: { 'content-type': 'application/json', ...(tok ? { authorization: `Bearer ${tok}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => null) };
};
const signup = async (email, role = 'coach') => (await call('POST', '/api/auth/signup', { email, password: 'password123', full_name: 'Test User', role })).body;

test('auth: signup, duplicate, login, bad password, protected', async () => {
  const a = await signup('a@x.com');
  assert.ok(a.token); assert.ok(a.user.modules.includes('load'));
  assert.equal((await call('POST', '/api/auth/signup', { email: 'A@x.com', password: 'password123', full_name: 'Dup', role: 'coach' })).status, 409);
  assert.equal((await call('POST', '/api/auth/signup', { email: 'b@x.com', password: 'short', full_name: 'Bad', role: 'coach' })).status, 400);
  assert.equal((await call('POST', '/api/auth/signup', { email: 'c@x.com', password: 'password123', full_name: 'Bad', role: 'scout' })).status, 400);
  assert.equal((await call('POST', '/api/auth/login', { email: 'a@x.com', password: 'wrongpass' })).status, 401);
  assert.equal((await call('POST', '/api/auth/login', { email: 'a@x.com', password: 'password123' })).status, 200);
  assert.equal((await call('GET', '/api/teams')).status, 401);
  const p = await call('PATCH', '/api/me', { city: 'Alger', experience_years: 5 }, a.token);
  assert.equal(p.body.user.city, 'Alger');
  assert.equal(p.body.user.password_hash, undefined);
});

test('student gets learning module, coach does not', async () => {
  const s = await signup('s@x.com', 'student');
  const c = await signup('c2@x.com', 'coach');
  assert.ok(s.user.modules.includes('learning'));
  assert.ok(!c.user.modules.includes('learning'));
});

test('tenant isolation', async () => {
  const a = await signup('iso-a@x.com'); const b = await signup('iso-b@x.com');
  const t = (await call('POST', '/api/teams', { name: 'U17' }, a.token)).body;
  assert.equal((await call('GET', `/api/teams/${t.id}`, null, b.token)).status, 404);
  assert.equal((await call('DELETE', `/api/teams/${t.id}`, null, b.token)).status, 404);
  assert.equal((await call('POST', '/api/players', { team_id: t.id, full_name: 'X' }, b.token)).status, 400);
  assert.deepEqual((await call('GET', '/api/teams', null, b.token)).body, []);
});

test('crud + cascade + session + load metrics', async () => {
  const { token } = await signup('flow@x.com');
  const team = (await call('POST', '/api/teams', { name: 'U15', category: 'U15' }, token)).body;
  const pl = (await call('POST', '/api/players', { team_id: team.id, full_name: 'Ali', number: 9 }, token)).body;
  const ex = (await call('POST', '/api/exercises', { title: 'Rondo 4v2', intensity: 'medium', duration_min: 15 }, token)).body;
  assert.equal((await call('PATCH', `/api/exercises/${ex.id}`, { title: 'Rondo 5v2' }, token)).body.title, 'Rondo 5v2');
  assert.equal((await call('POST', '/api/exercises', { title: '' }, token)).status, 400);

  // 4 weeks of identical load (3 sessions/week, rpe 6 x 60 = 360) -> ACWR ~ 1
  const today = new Date(); const day = (n) => new Date(today.getTime() - n * 86400000).toISOString().slice(0, 10);
  for (const n of [27, 25, 23, 20, 18, 16, 13, 11, 9, 6, 4, 2]) {
    const s = (await call('POST', '/api/sessions', { team_id: team.id, title: 'S', date: day(n), status: 'done', exercises: [{ exercise_id: ex.id }] }, token)).body;
    assert.equal((await call('PUT', `/api/sessions/${s.id}/load`, { entries: [{ player_id: pl.id, rpe: 6, minutes: 60 }] }, token)).status, 200);
  }
  const m = (await call('GET', `/api/load/team/${team.id}`, null, token)).body.players[0];
  assert.equal(m.acute, 1080); // 3 sessions x 360 within last 7 days (days 6,4,2)
  assert.ok(m.acwr > 0.9 && m.acwr < 1.1, `acwr ${m.acwr}`);
  assert.equal(m.flag, null);

  const full = (await call('GET', `/api/sessions/${(await call('GET', '/api/sessions', null, token)).body[0].id}`, null, token)).body;
  assert.equal(full.exercises.length, 1); assert.equal(full.load[0].load, 360);

  const dash = (await call('GET', '/api/dashboard', null, token)).body;
  assert.equal(dash.counts.sessions, 12);

  assert.equal((await call('PUT', `/api/sessions/${full.id}/load`, { entries: [{ player_id: pl.id, rpe: 11, minutes: 60 }] }, token)).status, 400);
  await call('DELETE', `/api/teams/${team.id}`, null, token);
  assert.deepEqual((await call('GET', '/api/sessions', null, token)).body, []);
  assert.deepEqual((await call('GET', '/api/players', null, token)).body, []);
});

test('ACWR flags a load spike', async () => {
  const { token } = await signup('spike@x.com');
  const team = (await call('POST', '/api/teams', { name: 'T' }, token)).body;
  const pl = (await call('POST', '/api/players', { team_id: team.id, full_name: 'P' }, token)).body;
  const day = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
  const add = async (n, rpe) => { const s = (await call('POST', '/api/sessions', { team_id: team.id, title: 'S', date: day(n) }, token)).body; await call('PUT', `/api/sessions/${s.id}/load`, { entries: [{ player_id: pl.id, rpe, minutes: 60 }] }, token); };
  for (const n of [27, 24, 21, 18, 15, 12, 9]) await add(n, 3);
  for (const n of [5, 3, 1]) await add(n, 9);
  const m = (await call('GET', `/api/load/team/${team.id}`, null, token)).body.players[0];
  assert.equal(m.flag, 'high'); assert.ok(m.acwr > 1.5);
});

test('insufficient history gives no ACWR', async () => {
  const { token } = await signup('new@x.com');
  const team = (await call('POST', '/api/teams', { name: 'T' }, token)).body;
  const pl = (await call('POST', '/api/players', { team_id: team.id, full_name: 'P' }, token)).body;
  const s = (await call('POST', '/api/sessions', { team_id: team.id, title: 'S', date: new Date().toISOString().slice(0, 10) }, token)).body;
  await call('PUT', `/api/sessions/${s.id}/load`, { entries: [{ player_id: pl.id, rpe: 5, minutes: 60 }] }, token);
  const m = (await call('GET', `/api/load/team/${team.id}`, null, token)).body.players[0];
  assert.equal(m.acwr, null); assert.equal(m.flag, null);
});

test.after(() => server.close());
