import { db } from './db.js';

const DAY = 86400000;
const toDay = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
const fmt = (ms) => new Date(ms).toISOString().slice(0, 10);

const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const sd = (a) => {
  const m = mean(a);
  return Math.sqrt(mean(a.map((x) => (x - m) ** 2)));
};

// Daily load per player: map playerId -> Map(dayMs -> load). Sessions on the same day are summed.
function dailyLoads(ownerId, teamId, fromDay, toDayMs) {
  const rows = db.prepare(`
    SELECT le.player_id, s.date, le.load FROM load_entries le
    JOIN sessions s ON s.id = le.session_id
    WHERE le.owner_id = ? AND s.team_id = ? AND s.date >= ? AND s.date <= ?`)
    .all(ownerId, teamId, fmt(fromDay), fmt(toDayMs));
  const m = new Map();
  for (const r of rows) {
    const pm = m.get(r.player_id) || new Map();
    const d = toDay(r.date);
    pm.set(d, (pm.get(d) || 0) + r.load);
    m.set(r.player_id, pm);
  }
  return m;
}

/**
 * Per-player load metrics as of a date (inclusive).
 *  acute      = sum of load over the last 7 days
 *  chronic    = mean of the 4 weekly sums covering the last 28 days
 *  acwr       = acute / chronic (null when chronic is 0 or fewer than 21 days of history exist)
 *  monotony   = mean(daily load, 7d) / sd(daily load, 7d) (rest days count as 0)
 *  strain     = acute * monotony
 * Flags are decision aids, not diagnoses: ACWR > 1.5 'high', < 0.8 'low'.
 */
export function computeLoad(ownerId, teamId, asOf) {
  const end = toDay(asOf);
  const start = end - 27 * DAY;
  const loads = dailyLoads(ownerId, teamId, start, end);
  const firstEver = db.prepare(`
    SELECT MIN(s.date) d FROM load_entries le JOIN sessions s ON s.id = le.session_id
    WHERE le.owner_id = ? AND s.team_id = ?`).get(ownerId, teamId).d;
  const historyDays = firstEver ? Math.floor((end - toDay(firstEver)) / DAY) + 1 : 0;

  const players = db.prepare('SELECT id, full_name, number, position FROM players WHERE team_id = ? AND owner_id = ? ORDER BY number, full_name').all(teamId, ownerId);
  return players.map((p) => {
    const pm = loads.get(p.id) || new Map();
    const day = (i) => pm.get(end - i * DAY) || 0;
    const last7 = Array.from({ length: 7 }, (_, i) => day(i));
    const weeks = [0, 1, 2, 3].map((w) => Array.from({ length: 7 }, (_, i) => day(w * 7 + i)).reduce((a, b) => a + b, 0));
    const acute = weeks[0];
    const chronic = mean(weeks);
    const s = sd(last7);
    const monotony = s > 0 ? mean(last7) / s : null;
    const acwr = chronic > 0 && historyDays >= 21 ? acute / chronic : null;
    const flag = acwr == null ? null : acwr > 1.5 ? 'high' : acwr < 0.8 ? 'low' : null;
    return {
      player_id: p.id, full_name: p.full_name, number: p.number, position: p.position,
      acute: Math.round(acute), chronic: Math.round(chronic), acwr: acwr == null ? null : Math.round(acwr * 100) / 100,
      monotony: monotony == null ? null : Math.round(monotony * 100) / 100,
      strain: monotony == null ? null : Math.round(acute * monotony),
      has_data: weeks.some((w) => w > 0), history_days: historyDays, flag,
    };
  });
}

// Team series: mean sRPE-load per responding player, per day, plus weekly totals.
export function teamLoadSeries(ownerId, teamId, asOf, days) {
  const end = toDay(asOf);
  const rows = db.prepare(`
    SELECT s.date, SUM(le.load) total, COUNT(DISTINCT le.player_id) n FROM load_entries le
    JOIN sessions s ON s.id = le.session_id
    WHERE le.owner_id = ? AND s.team_id = ? AND s.date >= ? AND s.date <= ? GROUP BY s.date`)
    .all(ownerId, teamId, fmt(end - (days - 1) * DAY), asOf);
  const by = new Map(rows.map((r) => [r.date, r]));
  return Array.from({ length: days }, (_, i) => {
    const d = fmt(end - (days - 1 - i) * DAY);
    const r = by.get(d);
    return { date: d, total: r ? Math.round(r.total) : 0, avg: r ? Math.round(r.total / r.n) : 0, players: r ? r.n : 0 };
  });
}
