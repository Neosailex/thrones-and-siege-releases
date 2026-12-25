// Persistencia: un solo archivo SQLite (node:sqlite, sin instalar nada). Jugadores, ranking ELO y estadísticas.
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import * as RK from './ranked.mjs';

let DatabaseSync = null; try { ({ DatabaseSync } = await import('node:sqlite')); } catch {}
const FILE = process.env.DB_FILE || path.resolve('data/asedio.db');
let db = null;
if (DatabaseSync) { fs.mkdirSync(path.dirname(FILE), { recursive: true }); db = new DatabaseSync(FILE); }
// Sin SQLite (app de escritorio hosteando): memoria, se pierde al cerrar
const MEM = { players: new Map(), matches: [] };
if (!db) {
  const now0 = () => Date.now(), hash0 = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');
  const kf = (p) => (p.games < 10 ? 40 : p.rating >= 1600 ? 20 : 30);
  const memAuth = (id, token, name) => { if (typeof id !== 'string' || typeof token !== 'string' || id.length < 8) return null; let p = MEM.players.get(id); if (!p) { p = { id, pub: pubOf(id), token_hash: hash0(token), name, rating: 1000, peak: 1000, games: 0, wins: 0, losses: 0, abandons: 0, streak: 0, best_streak: 0, fastest_win: null, created: now0(), updated: now0(), cards: {} }; MEM.players.set(id, p); } if (p.token_hash !== hash0(token)) return null; if (name) p.name = name; return p; };
  const memRecord = ({ ids, winner, reason, turns, plays }) => { const [a, b] = ids.map((id) => MEM.players.get(id)); if (!a || !b) return null; const ea = 1 / (1 + 10 ** ((b.rating - a.rating) / 400)), sa = winner === 0 ? 1 : 0; const da = Math.round(kf(a) * (sa - ea)), dbb = Math.round(kf(b) * ((1 - sa) - (1 - ea))); const res = []; for (const [i, p, d] of [[0, a, da], [1, b, dbb]]) { const won = winner === i ? 1 : 0, r = Math.max(100, p.rating + d); res.push({ before: p.rating, after: r }); p.rating = r; p.peak = Math.max(p.peak, r); p.games++; p.wins += won; p.losses += 1 - won; if (reason === 'abandon' && !won) p.abandons++; p.streak = won ? Math.max(0, p.streak) + 1 : 0; p.best_streak = Math.max(p.best_streak, p.streak); if (won && (p.fastest_win == null || p.fastest_win > turns)) p.fastest_win = turns; for (const [c, n] of Object.entries(plays[i] || {})) p.cards[c] = (p.cards[c] || 0) + n; } MEM.matches.push({ a: a.id, b: b.id, winner }); return res; };
  const memTop = (limit) => [...MEM.players.values()].filter((p) => p.games > 0).sort((x, y) => y.rating - x.rating || y.wins - x.wins).slice(0, limit).map((p, i) => ({ pos: i + 1, id: p.id.slice(0, 6), name: p.name, rating: p.rating, games: p.games, wins: p.wins }));
  const memProfile = (id) => { const p = MEM.players.get(String(id)); if (!p) return null; const rank = p.games ? [...MEM.players.values()].filter((x) => x.games > 0 && x.rating > p.rating).length + 1 : null; return { name: p.name, rating: p.rating, peak: p.peak, games: p.games, wins: p.wins, losses: p.losses, abandons: p.abandons, streak: p.streak, bestStreak: p.best_streak, fastestWin: p.fastest_win, rank, favorites: Object.entries(p.cards).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([card, n]) => ({ card: +card, n })) }; };
  var MEMAPI = { auth: memAuth, recordMatch: memRecord, leaderboard: memTop, profile: memProfile, ratingOf: (id) => MEM.players.get(id)?.rating ?? 1000 };
}
if (db) db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS players (
    id TEXT PRIMARY KEY, token_hash TEXT NOT NULL, name TEXT NOT NULL,
    rating INTEGER NOT NULL DEFAULT 1000, peak INTEGER NOT NULL DEFAULT 1000,
    games INTEGER NOT NULL DEFAULT 0, wins INTEGER NOT NULL DEFAULT 0, losses INTEGER NOT NULL DEFAULT 0,
    abandons INTEGER NOT NULL DEFAULT 0, streak INTEGER NOT NULL DEFAULT 0, best_streak INTEGER NOT NULL DEFAULT 0,
    fastest_win INTEGER, created INTEGER NOT NULL, updated INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS card_plays (player TEXT NOT NULL, card INTEGER NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (player, card));
  CREATE TABLE IF NOT EXISTS matches (id INTEGER PRIMARY KEY AUTOINCREMENT, a TEXT, b TEXT, winner INTEGER, reason TEXT, turns INTEGER, ra INTEGER, rb INTEGER, delta INTEGER, ts INTEGER);
  -- temporadas (S08, 25/10): ELO propio por temporada (mes calendario UTC), con arranque suave desde el ELO histórico
  CREATE TABLE IF NOT EXISTS season_stats (season TEXT NOT NULL, player TEXT NOT NULL, rating INTEGER NOT NULL, peak INTEGER NOT NULL,
    games INTEGER NOT NULL DEFAULT 0, wins INTEGER NOT NULL DEFAULT 0, losses INTEGER NOT NULL DEFAULT 0, abandons INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (season, player));
  CREATE INDEX IF NOT EXISTS season_rank ON season_stats (season, rating DESC);
  -- reportes (S08, 25/10)
  CREATE TABLE IF NOT EXISTS reports (id INTEGER PRIMARY KEY AUTOINCREMENT, reporter TEXT NOT NULL, target TEXT NOT NULL, reason TEXT NOT NULL, note TEXT, ts INTEGER NOT NULL, done INTEGER NOT NULL DEFAULT 0);
  CREATE INDEX IF NOT EXISTS reports_target ON reports (target, ts);
  -- desafío diario de campaña (S08, 25/10; lógica en diario.mjs)
  CREATE TABLE IF NOT EXISTS daily (day TEXT NOT NULL, player TEXT NOT NULL, token TEXT NOT NULL, started INTEGER NOT NULL, finished INTEGER,
    kingdom TEXT, floor INTEGER, won INTEGER, turns INTEGER, castle INTEGER, PRIMARY KEY (day, player));
  CREATE INDEX IF NOT EXISTS daily_rank ON daily (day, won DESC, floor DESC, castle DESC, turns ASC);
  -- progreso en la nube y vinculación de dispositivos (S08, 09/11; lógica en nube.mjs)
  CREATE TABLE IF NOT EXISTS saves (player TEXT NOT NULL, section TEXT NOT NULL, data TEXT NOT NULL, v INTEGER NOT NULL, updated INTEGER NOT NULL, PRIMARY KEY (player, section));
  CREATE TABLE IF NOT EXISTS tokens (token_hash TEXT PRIMARY KEY, player TEXT NOT NULL, created INTEGER NOT NULL, used INTEGER);
  CREATE INDEX IF NOT EXISTS tokens_player ON tokens (player);
  CREATE TABLE IF NOT EXISTS link_codes (code TEXT PRIMARY KEY, player TEXT NOT NULL, expires INTEGER NOT NULL);
  -- cuentas (S08, 09/11; lógica en cuenta.mjs): solo el id de la cuenta y el mail (sin nombre real ni foto)
  CREATE TABLE IF NOT EXISTS accounts (provider TEXT NOT NULL, subject TEXT NOT NULL, player TEXT NOT NULL, email TEXT, created INTEGER NOT NULL, PRIMARY KEY (provider, subject));
  CREATE INDEX IF NOT EXISTS accounts_player ON accounts (player);
  -- rivales fantasma (S08, 14/11; lógica en fantasmas.mjs): el último mazo con el que jugó cada uno, para que lo juegue la IA
  CREATE TABLE IF NOT EXISTS ghosts (player TEXT PRIMARY KEY, name TEXT NOT NULL, race TEXT, deck TEXT NOT NULL, sleeve INTEGER,
    rating INTEGER NOT NULL, eng TEXT NOT NULL, created INTEGER NOT NULL);
  CREATE INDEX IF NOT EXISTS ghosts_rating ON ghosts (eng, rating);
  CREATE TABLE IF NOT EXISTS ghost_log (id INTEGER PRIMARY KEY AUTOINCREMENT, owner TEXT NOT NULL, rival TEXT, won INTEGER NOT NULL, bonus INTEGER NOT NULL, ts INTEGER NOT NULL, seen INTEGER NOT NULL DEFAULT 0);
  CREATE INDEX IF NOT EXISTS ghost_log_owner ON ghost_log (owner, seen);
  -- para medir (S08, 14/11): cada partida online que arranca, contra quién (persona / fantasma / bot) y cuánto se esperó
  CREATE TABLE IF NOT EXISTS match_stats (ts INTEGER NOT NULL, kind TEXT NOT NULL, wait_ms INTEGER NOT NULL);
  -- sets de fondo (S08, 16/11; lógica en fondos.mjs): los que desbloqueó cada jugador (el A no se guarda: es de todos)
  -- Hora del asedio (17/11; hora.mjs): partidas jugadas en cada ventana y premios cosméticos (marcos…)
  CREATE TABLE IF NOT EXISTS hora_partidas (player TEXT NOT NULL, ventana INTEGER NOT NULL, ts INTEGER NOT NULL);
  CREATE INDEX IF NOT EXISTS hora_pv ON hora_partidas(player, ventana);
  CREATE TABLE IF NOT EXISTS premios (player TEXT NOT NULL, item TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (player, item));
  -- CPU por el que se desconecta (18/11; cpu.mjs): cortes por jugador y el informe para cuando vuelve
  CREATE TABLE IF NOT EXISTS caidas (player TEXT NOT NULL, ts INTEGER NOT NULL);
  CREATE INDEX IF NOT EXISTS caidas_p ON caidas(player, ts);
  CREATE TABLE IF NOT EXISTS cpu_informe (id INTEGER PRIMARY KEY AUTOINCREMENT, player TEXT NOT NULL, rival TEXT, turnos INTEGER NOT NULL,
    total INTEGER NOT NULL, gano INTEGER NOT NULL, delta INTEGER, ts INTEGER NOT NULL, seen INTEGER NOT NULL DEFAULT 0);
  -- Retratos desbloqueables (27/11; retratos.mjs): los 2-4 que ganó cada jugador (el 1 es de todos) y victorias por raza
  CREATE TABLE IF NOT EXISTS retratos_desbloq (player TEXT NOT NULL, id TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (player, id));
  CREATE TABLE IF NOT EXISTS victorias_raza (player TEXT NOT NULL, race TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (player, race));
  CREATE TABLE IF NOT EXISTS fondos (player TEXT NOT NULL, set_id TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (player, set_id));
`);
// columnas nuevas en bases que ya existen (Fly): se agregan una sola vez
if (db) {
  const add = (table, col, def) => { if (!db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === col)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`); };
  add('players', 'pub', 'TEXT'); add('players', 'name_locked', 'INTEGER NOT NULL DEFAULT 0'); add('players', 'hidden', 'INTEGER NOT NULL DEFAULT 0');
  add('matches', 'season', 'TEXT'); add('matches', 'race_a', 'TEXT'); add('matches', 'race_b', 'TEXT');
  add('matches', 'kind', "TEXT NOT NULL DEFAULT 'persona'");
  add('matches', 'rka', 'INTEGER'); add('matches', 'rkb', 'INTEGER'); // puntos de rango que movió cada uno (24/11)
  add('season_stats', 'rk_r', 'INTEGER'); add('season_stats', 'rk_n', 'INTEGER'); add('season_stats', 'rk_p', 'INTEGER'); // ranked visible (24/11; ranked.mjs)
  add('players', 'pais', 'TEXT'); add('players', 'pais_season', 'TEXT'); // país elegido y en qué temporada (17/11; paises.mjs)
  add('players', 'fondo', "TEXT NOT NULL DEFAULT 'a'"); add('ghosts', 'fondo', "TEXT NOT NULL DEFAULT 'a'"); add('ghosts', 'principe', 'TEXT'); /* (S08 24/12) el fantasma juega con el príncipe con que lo guardaron */ // set de fondo elegido (16/11) // persona | fantasma | bot (contra fantasma, b = el dueño; contra bot, b = 'bot')
  add('matches', 'sra', 'INTEGER'); add('matches', 'srb', 'INTEGER'); add('matches', 'sda', 'INTEGER'); add('matches', 'sdb', 'INTEGER');
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS players_pub ON players (pub)');
  // 11/11: el nombre por defecto ya no es una palabra en castellano sino vacío (player.default en cada idioma)
  db.exec("UPDATE players SET name = '' WHERE name IN ('Jugador', 'Anónimo')");
  db.exec('CREATE INDEX IF NOT EXISTS matches_a ON matches (a, ts)'); db.exec('CREATE INDEX IF NOT EXISTS matches_b ON matches (b, ts)');
  const fill = db.prepare('UPDATE players SET pub = ? WHERE id = ?');
  for (const r of db.prepare('SELECT id FROM players WHERE pub IS NULL').all()) fill.run(pubOf(r.id), r.id);
}

const hash = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');
const now = () => Date.now();
// id público: no deja ver el id secreto del jugador (con el que se identifica) y sirve para ver perfiles de otros
export const rawDb = () => db; // para diario.mjs y nube.mjs
export const hashToken = (t) => hash(t);
export function pubOf(id) { return crypto.createHash('sha256').update('pub:' + id).digest('base64url').slice(0, 12); }

// ---- temporadas: una por mes calendario (UTC). id 'AAAA-MM' ----
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
// Temporadas TRIMESTRALES desde el ranked (Juan 24/11): id 'AAAA-Tn' (T1 = ene-mar…). Las mensuales viejas ('AAAA-MM') se siguen mostrando.
export function seasonInfo(id = null) {
  if (id && /^\d{4}-\d{2}$/.test(id)) { // mensual vieja
    const [y, m] = id.split('-').map(Number), start = Date.UTC(y, m - 1, 1), end = Date.UTC(y, m, 1);
    return { id, label: `Temporada de ${MESES[m - 1]} ${y}`, year: y, month: m, start, end, current: now() >= start && now() < end };
  }
  const d = new Date(now());
  const sid = id && /^\d{4}-T[1-4]$/.test(id) ? id : `${d.getUTCFullYear()}-T${Math.floor(d.getUTCMonth() / 3) + 1}`;
  const y = Number(sid.slice(0, 4)), t = Number(sid.slice(6));
  const start = Date.UTC(y, (t - 1) * 3, 1), end = Date.UTC(y, t * 3, 1);
  return { id: sid, label: `Temporada ${t} de ${y}`, year: y, quarter: t, start, end, current: now() >= start && now() < end };
}
const softStart = (allTime) => Math.round(1000 + (allTime - 1000) / 2); // arranque de temporada: la mitad de la distancia al 1000
const kFactor = (games, rating) => (games < 10 ? 40 : rating >= 1600 ? 20 : 30);

const q = !db ? null : {
  get: db.prepare('SELECT * FROM players WHERE id = ?'),
  getPub: db.prepare('SELECT * FROM players WHERE pub = ?'),
  ins: db.prepare('INSERT INTO players (id, token_hash, name, created, updated, pub) VALUES (?, ?, ?, ?, ?, ?)'),
  name: db.prepare('UPDATE players SET name = ?, updated = ? WHERE id = ?'),
  top: db.prepare('SELECT id, pub, name, rating, games, wins, pais FROM players WHERE games > 0 AND hidden = 0 ORDER BY rating DESC, wins DESC LIMIT ?'),
  rank: db.prepare('SELECT COUNT(*) AS n FROM players WHERE games > 0 AND hidden = 0 AND rating > ?'),
  cards: db.prepare('SELECT card, n FROM card_plays WHERE player = ? ORDER BY n DESC LIMIT 3'),
  addCard: db.prepare('INSERT INTO card_plays (player, card, n) VALUES (?, ?, ?) ON CONFLICT(player, card) DO UPDATE SET n = n + excluded.n'),
  upd: db.prepare(`UPDATE players SET rating = ?, peak = MAX(peak, ?), games = games + 1, wins = wins + ?, losses = losses + ?, abandons = abandons + ?,
    streak = ?, best_streak = MAX(best_streak, ?), fastest_win = CASE WHEN ? = 1 AND (fastest_win IS NULL OR fastest_win > ?) THEN ? ELSE fastest_win END, updated = ? WHERE id = ?`),
  match: db.prepare('INSERT INTO matches (a, b, winner, reason, turns, ra, rb, delta, ts, season, race_a, race_b, sra, srb, sda, sdb) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'),
  matchK: db.prepare('INSERT INTO matches (a, b, winner, reason, turns, ra, rb, delta, ts, season, race_a, race_b, sra, srb, sda, sdb, kind) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'),
  sGet: db.prepare('SELECT * FROM season_stats WHERE season = ? AND player = ?'),
  sIns: db.prepare('INSERT INTO season_stats (season, player, rating, peak) VALUES (?, ?, ?, ?)'),
  sRk: db.prepare('UPDATE season_stats SET rk_r = ?, rk_n = ?, rk_p = ? WHERE season = ? AND player = ?'),
  sPrevRk: db.prepare('SELECT rk_r, rk_n, rk_p FROM season_stats WHERE player = ? AND season < ? AND rk_r IS NOT NULL ORDER BY season DESC LIMIT 1'),
  sPos: db.prepare(`SELECT COUNT(*) AS n FROM season_stats s JOIN players p ON p.id = s.player WHERE s.season = ? AND s.games > 0 AND p.hidden = 0
    AND (s.rk_r > ? OR (s.rk_r = ? AND (s.rk_n < ? OR (s.rk_n = ? AND (s.rk_p > ? OR (s.rk_p = ? AND s.rating > ?))))))`),
  matchRk: db.prepare('UPDATE matches SET rka = ?, rkb = ? WHERE rowid = last_insert_rowid()'),
  coronaPos: db.prepare(`SELECT COUNT(*) AS n FROM season_stats s JOIN players p ON p.id = s.player WHERE s.season = ? AND s.rk_r = 6 AND p.hidden = 0 AND s.rating > ?`),
  sUpd: db.prepare('UPDATE season_stats SET rating = ?, peak = MAX(peak, ?), games = games + 1, wins = wins + ?, losses = losses + ?, abandons = abandons + ? WHERE season = ? AND player = ?'),
  sTop: db.prepare(`SELECT p.id, p.pub, p.name, p.pais, s.rating, s.games, s.wins, s.rk_r, s.rk_n, s.rk_p FROM season_stats s JOIN players p ON p.id = s.player
    WHERE s.season = ? AND s.games > 0 AND p.hidden = 0 ORDER BY s.rk_r DESC, s.rk_n ASC, s.rk_p DESC, s.rating DESC, s.wins DESC LIMIT ?`),
  sRank: db.prepare(`SELECT COUNT(*) AS n FROM season_stats s JOIN players p ON p.id = s.player WHERE s.season = ? AND s.games > 0 AND p.hidden = 0 AND s.rating > ?`),
  sCount: db.prepare(`SELECT COUNT(*) AS n FROM season_stats s JOIN players p ON p.id = s.player WHERE s.season = ? AND s.games > 0 AND p.hidden = 0`),
  sList: db.prepare('SELECT season, COUNT(*) AS n FROM season_stats WHERE games > 0 GROUP BY season ORDER BY season DESC'),
  sMine: db.prepare('SELECT * FROM season_stats WHERE player = ? AND games > 0 ORDER BY season DESC LIMIT 24'),
  tok: db.prepare('SELECT * FROM tokens WHERE token_hash = ?'),
  tokUsed: db.prepare('UPDATE tokens SET used = ? WHERE token_hash = ?'),
  hist: db.prepare(`SELECT m.*, pa.name AS na, pa.pub AS pa, pb.name AS nb, pb.pub AS pb FROM matches m
    LEFT JOIN players pa ON pa.id = m.a LEFT JOIN players pb ON pb.id = m.b WHERE m.a = ? OR (m.b = ? AND m.kind = 'persona') ORDER BY m.ts DESC LIMIT ?`), // las de su fantasma no son partidas suyas
};

// Identidad de invitado: el cliente genera id + token y los guarda. Más adelante se reemplaza por la cuenta de Steam.
export function auth(id, token, name) {
  if (!db) return MEMAPI.auth(id, token, name);
  if (typeof id !== 'string' || typeof token !== 'string' || id.length < 8 || id.length > 64 || token.length < 16) return null;
  const p = q.get.get(id);
  if (!p) { q.ins.run(id, hash(token), name || '', now(), now(), pubOf(id)); return q.get.get(id); }
  if (p.token_hash !== hash(token)) {
    // otro dispositivo vinculado con un código (nube.mjs): cada uno tiene su llave
    const t = q.tok.get(hash(token)); if (!t || t.player !== id) return null;
    q.tokUsed.run(now(), t.token_hash);
  }
  if (name && name !== p.name && !p.name_locked) q.name.run(name, now(), id); // name_locked: le cambiaron el nombre por reportes
  return q.get.get(id);
}

function seasonRow(season, p) {
  let s = q.sGet.get(season, p.id);
  if (!s) {
    const r = softStart(p.rating);
    const prev = q.sPrevRk.get(p.id, season); // ranked: arranca donde terminó la temporada anterior, 3 rangos más abajo
    const k = RK.reinicio(prev ? { r: prev.rk_r, n: prev.rk_n, p: prev.rk_p } : null);
    if (prev) darPremios(p.id, RK.premiosFinTemporada({ r: prev.rk_r, n: prev.rk_n, p: prev.rk_p })); // (todavía vacío)
    q.sIns.run(season, p.id, r, r); q.sRk.run(k.r, k.n, k.p, season, p.id); s = q.sGet.get(season, p.id);
  }
  if (s.rk_r == null) { q.sRk.run(0, 4, 0, season, p.id); s = q.sGet.get(season, p.id); }
  return s;
}
// Premios del ranked: se guardan en `premios` (tabla de hora.mjs). Por ahora no hay ninguno.
function darPremios(pid, items) { for (const it of items || []) try { db.prepare('INSERT OR IGNORE INTO premios (player, item, ts) VALUES (?, ?, ?)').run(pid, String(it), now()); } catch {} }
export const rkDe = (s) => RK.norm(s && s.rk_r != null ? { r: s.rk_r, n: s.rk_n, p: s.rk_p } : null);
// Ranked de una partida para un asiento: aplica y guarda; devuelve { antes, despues, delta, pasos, puesto? } (puesto solo en Corona)
function rankedPartida(season, pid, s, gano, kind = 'persona') {
  const cur = rkDe(s);
  if (!RK.cuenta(kind, cur)) return { antes: cur, despues: cur, delta: 0, pasos: [], noCuenta: true };
  const x = RK.aplicar(cur, gano);
  q.sRk.run(x.despues.r, x.despues.n, x.despues.p, season, pid);
  if (x.despues.r > x.antes.r) darPremios(pid, RK.premiosRango(x.antes, x.despues)); // (todavía vacío)
  return x;
}
// Puesto entre los Corona (por el ELO escondido de la temporada)
export const coronaPuesto = (season, rating) => q.coronaPos.get(season, rating).n + 1;
// Marco de retrato (premio por rango, S04 26/11): 'clasico' o el de un rango que alguna vez alcanzó (cualquier temporada)
export function marcoValido(id, marco) {
  const k = RK.RANGOS.indexOf(String(marco || '')); if (k < 0 || !db || !id) return 'clasico';
  const m = db.prepare('SELECT MAX(rk_r) AS r FROM season_stats WHERE player = ?').get(id)?.r ?? 0;
  return k <= m ? RK.RANGOS[k] : 'clasico';
}
// Rango actual de un jugador en esta temporada (si todavía no jugó: donde arrancaría) + puesto si es Corona
export function rkActual(id) {
  if (!db || !id) return { ...RK.INICIAL };
  const cur = seasonInfo().id, sc = q.sGet.get(cur, id);
  if (sc) { const k = rkDe(sc); return k.r === RK.CORONA ? { ...k, puesto: coronaPuesto(cur, sc.rating) } : k; }
  const prev = q.sPrevRk.get(id, cur); return RK.reinicio(prev ? { r: prev.rk_r, n: prev.rk_n, p: prev.rk_p } : null);
}
// Puesto en la tabla de la temporada (por rango, nivel, puntos y, a igualdad, el ELO escondido)
const rkPos = (season, s) => { const k = rkDe(s); return q.sPos.get(season, k.r, k.r, k.n, k.n, k.p, k.p, s.rating).n + 1; };

// Registra el resultado. Devuelve por asiento { before, after } de la TEMPORADA (lo que ve el jugador) + all: { before, after } histórico.
// scale (18/11): por asiento, cuánto de los puntos le cuentan (1 normal; 0,5 si la CPU jugó la mayor parte por él; 0 si ganó así y se viene cortando seguido)
export function recordMatch({ ids, winner, reason, turns, plays, races = [], scale = [1, 1] }) {
  if (!db) return MEMAPI.recordMatch({ ids, winner, reason, turns, plays });
  const [a, b] = ids.map((id) => q.get.get(id));
  if (!a || !b) return null;
  const season = seasonInfo().id;
  const elo = (ra, rb, ga, gb) => { const ea = 1 / (1 + 10 ** ((rb - ra) / 400)), sa = winner === 0 ? 1 : 0; return [Math.round(kFactor(ga, ra) * (sa - ea)), Math.round(kFactor(gb, rb) * ((1 - sa) - (1 - ea)))]; };
  const res = [];
  db.exec('BEGIN');
  try {
    const sc = (x, i) => Math.round(x * (scale[i] ?? 1));
    let [da, db2] = elo(a.rating, b.rating, a.games, b.games); da = sc(da, 0); db2 = sc(db2, 1);
    const sa = seasonRow(season, a), sb = seasonRow(season, b);
    let [sda, sdb] = elo(sa.rating, sb.rating, sa.games, sb.games); sda = sc(sda, 0); sdb = sc(sdb, 1);
    for (const [i, p, d, s, sd] of [[0, a, da, sa, sda], [1, b, db2, sb, sdb]]) {
      const won = winner === i ? 1 : 0, r = Math.max(100, p.rating + d), sr = Math.max(100, s.rating + sd);
      const streak = won ? Math.max(0, p.streak) + 1 : 0;
      const abandoned = reason === 'abandon' && !won ? 1 : 0;
      q.upd.run(r, r, won, 1 - won, abandoned, streak, streak, won, turns, turns, now(), p.id);
      q.sUpd.run(sr, sr, won, 1 - won, abandoned, season, p.id);
      for (const [card, n] of Object.entries(plays[i] || {})) q.addCard.run(p.id, Number(card), n);
      const rk = rankedPartida(season, p.id, s, !!won); // ranked visible (24/11): la desconexión con CPU cuenta normal
      if (rk.despues.r === RK.CORONA) rk.puesto = coronaPuesto(season, sr);
      res.push({ before: s.rating, after: sr, all: { before: p.rating, after: r }, rk, ...(scale[i] !== 1 && scale[i] != null ? { cpu: scale[i] } : {}) });
    }
    q.match.run(a.id, b.id, winner, reason, turns, a.rating, b.rating, da, now(), season, races[0] ?? null, races[1] ?? null, sa.rating, sb.rating, sda, sdb);
    q.matchRk.run(res[0].rk.delta, res[1].rk.delta);
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  return res;
}

// Partida contra la IA (fantasma o bot, S08 14/11): solo cuenta para el jugador de verdad y mueve la MITAD que contra una persona.
// kind 'fantasma': owner = dueño del fantasma (su historial no la muestra; si el fantasma gana, el dueño suma un poco: fantasmas.mjs).
export function recordVsAi({ id, seat, aiRating, owner = null, kind, winner, reason, turns, plays, races = [] }) {
  if (!db) return null;
  const a = q.get.get(id); if (!a) return null;
  const season = seasonInfo().id, won = winner === seat ? 1 : 0;
  const half = (r, g) => { const e = 1 / (1 + 10 ** ((aiRating - r) / 400)); return Math.round((kFactor(g, r) * (won - e)) / 2); };
  let res;
  db.exec('BEGIN');
  try {
    const sa = seasonRow(season, a), d = half(a.rating, a.games), sd = half(sa.rating, sa.games);
    const r = Math.max(100, a.rating + d), sr = Math.max(100, sa.rating + sd), streak = won ? Math.max(0, a.streak) + 1 : 0, abandoned = reason === 'abandon' && !won ? 1 : 0;
    q.upd.run(r, r, won, 1 - won, abandoned, streak, streak, won, turns, turns, now(), a.id);
    q.sUpd.run(sr, sr, won, 1 - won, abandoned, season, a.id);
    for (const [card, n] of Object.entries(plays || {})) q.addCard.run(a.id, Number(card), n);
    const w = won ? 0 : 1; // en la tabla, a = el jugador y b = la IA
    q.matchK.run(a.id, kind === 'bot' ? 'bot' : owner, w, reason, turns, a.rating, aiRating, d, now(), season, races[seat] ?? null, races[1 - seat] ?? null, sa.rating, aiRating, sd, 0, kind);
    const rk = rankedPartida(season, a.id, sa, !!won, kind);
    if (rk.despues.r === RK.CORONA) rk.puesto = coronaPuesto(season, sr);
    q.matchRk.run(rk.delta, 0);
    res = { before: sa.rating, after: sr, all: { before: a.rating, after: r }, half: true, rk };
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  return res;
}
// Sumarle al dueño de un fantasma (nunca restar): al histórico y a la temporada
export function addRating(id, n) {
  if (!db || !n) return; const p = q.get.get(id); if (!p) return;
  const season = seasonInfo().id, s = seasonRow(season, p);
  db.prepare('UPDATE players SET rating = rating + ?, peak = MAX(peak, rating + ?) WHERE id = ?').run(n, n, id);
  db.prepare('UPDATE season_stats SET rating = rating + ?, peak = MAX(peak, rating + ?) WHERE season = ? AND player = ?').run(n, n, season, id);
  return s;
}

// Ranking. season: 'AAAA-MM' (por defecto la actual) o 'all' (histórico).
// paises: null (global) o lista de códigos (Mi región / Mi país). Cada fila trae el país para la bandera.
const FQ = new Map();
const filtrada = (kind, n) => {
  const k = kind + n; if (FQ.has(k)) return FQ.get(k);
  const inn = Array(n).fill('?').join(',');
  const st = kind === 'all'
    ? db.prepare(`SELECT id, pub, name, rating, games, wins, pais FROM players WHERE games > 0 AND hidden = 0 AND pais IN (${inn}) ORDER BY rating DESC, wins DESC LIMIT ?`)
    : kind === 'count'
      ? db.prepare(`SELECT COUNT(*) AS n FROM season_stats s JOIN players p ON p.id = s.player WHERE s.season = ? AND s.games > 0 AND p.hidden = 0 AND p.pais IN (${inn})`)
      : db.prepare(`SELECT p.id, p.pub, p.name, p.pais, s.rating, s.games, s.wins, s.rk_r, s.rk_n, s.rk_p FROM season_stats s JOIN players p ON p.id = s.player
          WHERE s.season = ? AND s.games > 0 AND p.hidden = 0 AND p.pais IN (${inn}) ORDER BY s.rk_r DESC, s.rk_n ASC, s.rk_p DESC, s.rating DESC, s.wins DESC LIMIT ?`);
  FQ.set(k, st); return st;
};
// el ELO no sale (24/11): cada fila trae su rango (rk) y, en Corona, su puesto entre los Corona
const rowS = (season) => (p, i) => { const rk = p.rk_r != null ? rkDe(p) : null; return { pos: i + 1, id: p.id.slice(0, 6), pub: p.pub, name: p.name, games: p.games, wins: p.wins, pais: p.pais || null, rk, ...(rk?.r === RK.CORONA ? { puesto: coronaPuesto(season, p.rating) } : {}) }; };
const row = (p, i) => ({ pos: i + 1, id: p.id.slice(0, 6), pub: p.pub, name: p.name, games: p.games, wins: p.wins, pais: p.pais || null });
export function ranking(season = null, limit = 50, paises = null) {
  limit = Math.max(1, Math.min(100, Number(limit) || 50));
  if (!db) { const rows = MEMAPI.leaderboard(limit); return { season: seasonInfo(), seasons: [seasonInfo().id], rows }; }
  const seasons = [...new Set([seasonInfo().id, ...q.sList.all().map((x) => x.season)])].sort().reverse();
  const pp = Array.isArray(paises) && paises.length ? paises : null;
  if (season === 'all') return { season: { id: 'all', label: 'Histórico' }, seasons, rows: (pp ? filtrada('all', pp.length).all(...pp, limit) : q.top.all(limit)).map(row) };
  const info = seasonInfo(season);
  return { season: info, seasons, players: pp ? filtrada('count', pp.length).get(info.id, ...pp).n : q.sCount.get(info.id).n, rows: (pp ? filtrada('s', pp.length).all(info.id, ...pp, limit) : q.sTop.all(info.id, limit)).map(rowS(info.id)) };
}
// País del jugador: se elige una vez por temporada (17/11)
export function setPais(id, pais) {
  if (!db) return { error: 'sin base' };
  const p = q.get.get(id); if (!p) return { error: 'identidad' };
  const cur = seasonInfo().id;
  if (p.pais && p.pais !== pais && p.pais_season === cur) return { error: 'una vez por temporada', err: 'pais.locked', pais: p.pais };
  if (p.pais !== pais) db.prepare('UPDATE players SET pais = ?, pais_season = ? WHERE id = ?').run(pais, cur, id);
  return { ok: true, pais, cambiaDesde: seasonInfo().end };
}
export const paisDe = (id) => (db ? q.get.get(id) : null)?.pais || null;
// compatibilidad (clientes viejos y la página): arreglo con el top de la temporada actual
export const leaderboard = (limit = 20) => ranking(null, limit).rows;

// Perfil por id secreto (el propio) o por id público (de otros). Con temporada actual, temporadas pasadas e historial.
export function profile(id) {
  if (!db) return MEMAPI.profile(id);
  id = String(id);
  const own = q.get.get(id), p = own || q.getPub.get(id); if (!p) return null;
  const cur = seasonInfo(), sc = q.sGet.get(cur.id, p.id);
  // ranked (24/11): el ELO queda escondido; se ve rango, nivel y puntos. Sin partidas esta temporada: donde arrancaría.
  const prevRk = q.sPrevRk.get(p.id, cur.id), rkCur = sc ? rkDe(sc) : RK.reinicio(prevRk ? { r: prevRk.rk_r, n: prevRk.rk_n, p: prevRk.rk_p } : null);
  const seasons = q.sMine.all(p.id).filter((s) => s.season !== cur.id).map((s) => ({ ...seasonInfo(s.season), rank: s.rk_r != null ? rkPos(s.season, s) : q.sRank.get(s.season, s.rating).n + 1, of: q.sCount.get(s.season).n, rk: s.rk_r != null ? rkDe(s) : null, games: s.games, wins: s.wins }));
  const history = q.hist.all(p.id, p.id, 20).map((m) => {
    const me = m.a === p.id ? 0 : 1;
    return { ts: m.ts, won: m.winner === me, reason: m.reason, turns: m.turns, race: me ? m.race_b : m.race_a,
      opp: { pub: me ? m.pa : m.kind === 'bot' ? null : m.pb, name: me ? m.na : m.kind === 'bot' ? '' : m.nb, race: me ? m.race_a : m.race_b, kind: m.kind || 'persona' },
      delta: (me ? m.rkb : m.rka) ?? null, season: m.season }; // puntos de rango (el ELO no se muestra)
  });
  return {
    pub: p.pub, name: p.name, pais: p.pais || null, paisCambia: p.pais && p.pais_season === seasonInfo().id ? seasonInfo().end : null,
    ...(own ? { rating: p.rating } : {}), // el ELO solo al dueño (lo usa la búsqueda por nivel); la pantalla no lo muestra
    games: p.games, wins: p.wins, losses: p.losses, abandons: p.abandons,
    streak: p.streak, bestStreak: p.best_streak, fastestWin: p.fastest_win, rank: p.games && !p.hidden ? q.rank.get(p.rating).n + 1 : null,
    season: { ...cur, rk: rkCur, puesto: rkCur.r === RK.CORONA && sc ? coronaPuesto(cur.id, sc.rating) : null, games: sc?.games ?? 0, wins: sc?.wins ?? 0, rank: sc?.games && !p.hidden ? rkPos(cur.id, sc) : null, of: q.sCount.get(cur.id).n },
    seasons, history,
    favorites: q.cards.all(p.id).map((c) => ({ card: c.card, n: c.n })),
  };
}
export const ratingOf = (id) => (!db ? MEMAPI.ratingOf(id) : q.get.get(id)?.rating ?? 1000);

// ---- reportes (S08, 25/10) ----
export const REPORT_REASONS = ['nombre', 'trampa', 'abandono', 'conducta', 'otro'];
const DAY = 24 * 3600 * 1000;
const qr = !db ? null : {
  byReporter: db.prepare('SELECT COUNT(*) AS n FROM reports WHERE reporter = ? AND ts > ?'),
  pair: db.prepare('SELECT COUNT(*) AS n FROM reports WHERE reporter = ? AND target = ? AND ts > ?'),
  ins: db.prepare('INSERT INTO reports (reporter, target, reason, note, ts) VALUES (?, ?, ?, ?, ?)'),
  distinct: db.prepare('SELECT COUNT(DISTINCT reporter) AS n FROM reports WHERE target = ? AND reason = ? AND ts > ?'),
  lockName: db.prepare("UPDATE players SET name = '', name_locked = 1, updated = ? WHERE id = ?"), // sin nombre (cada cliente lo muestra en su idioma)
  pending: db.prepare(`SELECT r.target, p.pub, p.name, p.hidden, p.name_locked, p.games, COUNT(*) AS n, COUNT(DISTINCT r.reporter) AS reporters,
    GROUP_CONCAT(r.reason) AS reasons, GROUP_CONCAT(COALESCE(r.note, ''), ' | ') AS notes, MAX(r.ts) AS last
    FROM reports r JOIN players p ON p.id = r.target WHERE r.done = 0 GROUP BY r.target ORDER BY reporters DESC, last DESC LIMIT 100`),
  done: db.prepare('UPDATE reports SET done = 1 WHERE target = ?'),
  hide: db.prepare('UPDATE players SET hidden = ? WHERE id = ?'),
  unlock: db.prepare('UPDATE players SET name_locked = 0 WHERE id = ?'),
  del: [ // borrado a pedido (privacidad): jugador, estadísticas, temporadas, reportes; en las partidas del rival queda como "borrado"
    db.prepare('DELETE FROM card_plays WHERE player = ?'), db.prepare('DELETE FROM season_stats WHERE player = ?'),
    db.prepare('DELETE FROM reports WHERE target = ? OR reporter = ?'), db.prepare("UPDATE matches SET a = 'borrado' WHERE a = ?"),
    db.prepare("UPDATE matches SET b = 'borrado' WHERE b = ?"), db.prepare('DELETE FROM daily WHERE player = ?'),
    db.prepare('DELETE FROM saves WHERE player = ?'), db.prepare('DELETE FROM tokens WHERE player = ?'), db.prepare('DELETE FROM link_codes WHERE player = ?'),
    db.prepare('DELETE FROM accounts WHERE player = ?'), db.prepare('DELETE FROM ghosts WHERE player = ?'), db.prepare('DELETE FROM ghost_log WHERE owner = ?'),
    db.prepare('DELETE FROM fondos WHERE player = ?'), db.prepare('DELETE FROM retratos_desbloq WHERE player = ?'), db.prepare('DELETE FROM victorias_raza WHERE player = ?'), db.prepare('DELETE FROM caidas WHERE player = ?'), db.prepare('DELETE FROM cpu_informe WHERE player = ?'), db.prepare('DELETE FROM hora_partidas WHERE player = ?'), db.prepare('DELETE FROM premios WHERE player = ?'), db.prepare('DELETE FROM players WHERE id = ?')],
  oldMatches: db.prepare('DELETE FROM matches WHERE ts < ?'),
  oldReports: db.prepare('DELETE FROM reports WHERE done = 1 AND ts < ?'),
  oldCodes: db.prepare('DELETE FROM link_codes WHERE expires < ?'),
};
// Devuelve { ok } o { error }. Límites: 10 reportes por día por jugador, 1 por día al mismo jugador, hay que haber jugado.
// Acción automática: si 3 jugadores distintos reportan el NOMBRE en 7 días, pasa a "Jugador" y no lo puede cambiar.
export function report({ pid, ptoken, target, reason, note }) {
  if (!db) return { error: 'sin base' };
  const me = typeof pid === 'string' ? q.get.get(pid) : null;
  if (!me || me.token_hash !== hash(ptoken)) return { error: 'identidad' };
  const t = q.getPub.get(String(target || '')); if (!t) return { error: 'jugador' };
  if (t.id === me.id) return { error: 'vos' };
  if (!REPORT_REASONS.includes(reason)) return { error: 'motivo' };
  if (me.games < 1) return { error: 'jugá primero' };
  if (qr.byReporter.get(me.id, now() - DAY).n >= 10) return { error: 'límite' };
  if (qr.pair.get(me.id, t.id, now() - DAY).n >= 1) return { ok: true, repeated: true };
  qr.ins.run(me.id, t.id, reason, note ? String(note).replace(/[<>]/g, '').slice(0, 200) : null, now());
  if (reason === 'nombre' && !t.name_locked && qr.distinct.get(t.id, 'nombre', now() - 7 * DAY).n >= 3) qr.lockName.run(now(), t.id);
  return { ok: true };
}
// Borrar un jugador del todo (a pedido, o "Borrar mi cuenta"): estadísticas, temporadas, reportes, diario, nube, llaves y
// cuentas; en las partidas del rival queda como "borrado"
export function deletePlayer(id) {
  if (!db) return;
  db.exec('BEGIN'); try { qr.del.forEach((st, i) => (i === 2 ? st.run(id, id) : st.run(id))); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
  try { db.prepare('DELETE FROM estad WHERE jug = ?').run(id); } catch {}   // (S08 11/12) estadísticas de juego (estadisticas.mjs)
  for (const f of AL_BORRAR) try { f(id); } catch (e) { console.error('borrar jugador', e); }   // (S08 13/12) repeticiones (partidas.mjs)
}
export const AL_BORRAR = [];   // otros módulos que guardan cosas del jugador se anotan acá (no pueden importarse desde db.mjs)
// Para revisar (con la clave ADMIN_KEY): reportes pendientes agrupados por jugador
export const pendingReports = () => (db ? qr.pending.all() : []);
// acciones: hide (sacar del ranking), unhide, rename (nombre "Jugador" y bloqueado), unlock (puede volver a cambiar el nombre), done (archivar)
export function adminAction(pub, action) {
  if (!db) return { error: 'sin base' };
  const t = q.getPub.get(String(pub || '')); if (!t) return { error: 'jugador' };
  if (action === 'delete') { deletePlayer(t.id); return { ok: true, deleted: true }; }
  if (action === 'hide') qr.hide.run(1, t.id); else if (action === 'unhide') qr.hide.run(0, t.id);
  else if (action === 'rename') qr.lockName.run(now(), t.id); else if (action === 'unlock') qr.unlock.run(t.id);
  else if (action !== 'done') return { error: 'acción' };
  qr.done.run(t.id);
  return { ok: true };
}

// Plazos (privacidad, pedido de S07): el historial de partidas se guarda HISTORY_DAYS días (por defecto 730 = 2 años; las
// estadísticas y temporadas quedan) y los reportes ya revisados, 180 días. Se limpia al arrancar y una vez por día.
export function cleanup() {
  if (!db) return;
  const days = Number(process.env.HISTORY_DAYS) || 730;
  qr.oldMatches.run(now() - days * DAY); qr.oldReports.run(now() - 180 * DAY); qr.oldCodes.run(now());
}
if (db) { try { cleanup(); } catch (e) { console.error('limpieza', e.message); } setInterval(() => { try { cleanup(); } catch {} }, DAY).unref(); }
