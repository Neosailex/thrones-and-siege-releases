// Progreso del PvP en el servidor (S08, Juan 27/12; docs/pvp-progreso.md). Los NÚMEROS y la LISTA DE MEDALLAS no están acá:
// están en shared/progreso.js (los ajusta S03). Acá solo se guarda y se sirve. Las pantallas las hace S04.
//   1. Maestría por raza: experiencia por partida online (ranked, fantasma/bot, amigos; nunca CPU), nivel 1–50.
//      El contador del príncipe sigue siendo victorias_raza (retratos.mjs): solo victorias que cuentan para el ranked.
//   2. Medallas: las da el servidor al terminar cada partida (partida()). Las 3 destacadas las elige el jugador (destacar()).
//   3. Rivalidades: historial entre cada par de PERSONAS (ganadas de cada uno, quién ganó la última, racha).
//   4. Trofeos de fatality: rival (nombre SIEMPRE), fecha, carta y la repetición con el punto donde arranca el tramo final.
//   5. Para el perfil (propio()), para el medallero de otro en plena partida (publico()) y para el versus (previa()).
// No cuenta: partidas de menos de XP.minTurnos turnos; con un amigo, pasadas las XP.amigoTopeDia del día contra el mismo rival;
// el servidor embebido de la app (su base no es la de nadie: ahí la sala solo avisa la fatality).
// Borrar la cuenta borra todo lo propio y sus rivalidades; en los trofeos de OTROS el trofeo queda pero sin su nombre (rival: '').
import crypto from 'node:crypto';
import * as DB from './db.mjs';
import * as RT from './retratos.mjs';
import { PRINCIPE_META } from '../shared/principes.js';
import { premiosEntre, cosmeticosDe, COSMETICOS, TROFEO_TEMPORADA_DESDE } from '../shared/progreso.js';
import { RAZAS, XP, barra, nivelDe, xpPartida, evaluar, catalogo, MEDALLAS_TODAS, DESTACADAS, TROFEO_TRAMO, TROFEOS_CON_CLIP, fatalityTipo } from '../shared/progreso.js';

const db = DB.rawDb();
let q = null;
if (db) {
  db.exec(`CREATE TABLE IF NOT EXISTS maestria (player TEXT NOT NULL, race TEXT NOT NULL, xp INTEGER NOT NULL DEFAULT 0, partidas INTEGER NOT NULL DEFAULT 0,
      ganadas INTEGER NOT NULL DEFAULT 0, dia_vict TEXT, PRIMARY KEY (player, race));
    CREATE TABLE IF NOT EXISTS progreso_jug (player TEXT PRIMARY KEY, racha INTEGER NOT NULL DEFAULT 0, racha_max INTEGER NOT NULL DEFAULT 0,
      dia TEXT, dias INTEGER NOT NULL DEFAULT 0, dias_max INTEGER NOT NULL DEFAULT 0, destacadas TEXT);
    CREATE TABLE IF NOT EXISTS progreso_cont (player TEXT NOT NULL, clave TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (player, clave));
    CREATE TABLE IF NOT EXISTS medallas (player TEXT NOT NULL, id TEXT NOT NULL, nivel INTEGER NOT NULL, ts INTEGER NOT NULL, dato TEXT, PRIMARY KEY (player, id, nivel));
    CREATE TABLE IF NOT EXISTS rivalidades (a TEXT NOT NULL, b TEXT NOT NULL, wa INTEGER NOT NULL DEFAULT 0, wb INTEGER NOT NULL DEFAULT 0,
      ult TEXT, ult_ts INTEGER, racha INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (a, b));
    CREATE INDEX IF NOT EXISTS rivalidades_b ON rivalidades (b);
    CREATE TABLE IF NOT EXISTS trofeos (id TEXT PRIMARY KEY, player TEXT NOT NULL, rival TEXT, rival_nombre TEXT NOT NULL, rival_tipo TEXT NOT NULL,
      carta INTEGER NOT NULL, tipo TEXT NOT NULL, raza TEXT, rival_raza TEXT, modo TEXT, ts INTEGER NOT NULL, partida TEXT, rep TEXT, desde INTEGER);
    CREATE INDEX IF NOT EXISTS trofeos_p ON trofeos (player, ts);
    CREATE INDEX IF NOT EXISTS trofeos_r ON trofeos (rival);
    CREATE TABLE IF NOT EXISTS progreso_tope (player TEXT NOT NULL, rival TEXT NOT NULL, dia TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (player, rival, dia));`);
  if (!db.prepare('PRAGMA table_info(progreso_jug)').all().some((c) => c.name === 'cosmeticos')) db.exec('ALTER TABLE progreso_jug ADD COLUMN cosmeticos TEXT');
  q = {
    jug: db.prepare('SELECT * FROM progreso_jug WHERE player = ?'),
    jugSet: db.prepare(`INSERT INTO progreso_jug (player, racha, racha_max, dia, dias, dias_max) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(player) DO UPDATE SET racha = excluded.racha, racha_max = excluded.racha_max, dia = excluded.dia, dias = excluded.dias, dias_max = excluded.dias_max`),
    dest: db.prepare('INSERT INTO progreso_jug (player, destacadas) VALUES (?, ?) ON CONFLICT(player) DO UPDATE SET destacadas = excluded.destacadas'),
    cosm: db.prepare('INSERT INTO progreso_jug (player, cosmeticos) VALUES (?, ?) ON CONFLICT(player) DO UPDATE SET cosmeticos = excluded.cosmeticos'),
    ultTemp: db.prepare('SELECT season, rk_r, rk_n FROM season_stats WHERE player = ? AND games > 0 AND rk_r IS NOT NULL AND season != ? ORDER BY rk_r DESC, season DESC LIMIT 1'),   // (Juan 28/12) el MEJOR de sus temporadas cerradas; a igual rango, el más reciente
    mae: db.prepare('SELECT * FROM maestria WHERE player = ? AND race = ?'),
    maes: db.prepare('SELECT * FROM maestria WHERE player = ?'),
    maeSet: db.prepare(`INSERT INTO maestria (player, race, xp, partidas, ganadas, dia_vict) VALUES (?, ?, ?, 1, ?, ?)
      ON CONFLICT(player, race) DO UPDATE SET xp = xp + excluded.xp, partidas = partidas + 1, ganadas = ganadas + excluded.ganadas, dia_vict = COALESCE(excluded.dia_vict, dia_vict)`),
    conts: db.prepare('SELECT clave, n FROM progreso_cont WHERE player = ?'),
    contSet: db.prepare('INSERT INTO progreso_cont (player, clave, n) VALUES (?, ?, ?) ON CONFLICT(player, clave) DO UPDATE SET n = excluded.n'),
    contMas: db.prepare('INSERT INTO progreso_cont (player, clave, n) VALUES (?, ?, 1) ON CONFLICT(player, clave) DO UPDATE SET n = n + 1'),
    med: db.prepare('INSERT OR IGNORE INTO medallas (player, id, nivel, ts, dato) VALUES (?, ?, ?, ?, ?)'),
    meds: db.prepare('SELECT id, nivel, ts, dato FROM medallas WHERE player = ? ORDER BY ts DESC'),
    medUna: db.prepare('SELECT id, nivel, ts, dato FROM medallas WHERE player = ? AND id = ? AND nivel = ?'),
    riv: db.prepare('SELECT * FROM rivalidades WHERE a = ? AND b = ?'),
    rivSet: db.prepare(`INSERT INTO rivalidades (a, b, wa, wb, ult, ult_ts, racha) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(a, b) DO UPDATE SET wa = excluded.wa, wb = excluded.wb, ult = excluded.ult, ult_ts = excluded.ult_ts, racha = excluded.racha`),
    rivs: db.prepare(`SELECT r.*, p.name, p.pub FROM rivalidades r JOIN players p ON p.id = CASE WHEN r.a = ?1 THEN r.b ELSE r.a END
      WHERE r.a = ?1 OR r.b = ?1 ORDER BY r.wa + r.wb DESC, r.ult_ts DESC LIMIT ?2`),
    trofIns: db.prepare('INSERT INTO trofeos (id, player, rival, rival_nombre, rival_tipo, carta, tipo, raza, rival_raza, modo, ts, partida, rep, desde) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)'),
    trofs: db.prepare(`SELECT t.id, t.rival_nombre, t.rival_tipo, t.carta, t.tipo, t.raza, t.rival_raza, t.modo, t.ts, t.partida, t.rep IS NOT NULL AS clip, p.pub AS rival_pub
      FROM trofeos t LEFT JOIN players p ON p.id = t.rival AND t.rival_tipo = 'persona' WHERE t.player = ? ORDER BY t.ts DESC LIMIT ?`),
    trof: db.prepare('SELECT t.*, p.name AS nombre, p.pub AS pub FROM trofeos t LEFT JOIN players p ON p.id = t.player WHERE t.id = ?'),
    trofMio: db.prepare('SELECT id, rival_nombre, rival_tipo, carta, tipo, ts FROM trofeos WHERE id = ? AND player = ?'),
    trofN: db.prepare('SELECT COUNT(*) AS n FROM trofeos WHERE player = ?'),
    trofViejos: db.prepare('UPDATE trofeos SET rep = NULL, desde = NULL WHERE player = ? AND rep IS NOT NULL AND id NOT IN (SELECT id FROM trofeos WHERE player = ? ORDER BY ts DESC LIMIT ?)'),
    tope: db.prepare('SELECT n FROM progreso_tope WHERE player = ? AND rival = ? AND dia = ?'),
    topeMas: db.prepare('INSERT INTO progreso_tope (player, rival, dia, n) VALUES (?, ?, ?, 1) ON CONFLICT(player, rival, dia) DO UPDATE SET n = n + 1'),
    topeViejo: db.prepare('DELETE FROM progreso_tope WHERE dia < ?'),
    byPub: db.prepare('SELECT id, name, pub FROM players WHERE pub = ?'),
    byId: db.prepare('SELECT id, name, pub FROM players WHERE id = ?'),
    temps: db.prepare('SELECT season, rk_r, rk_n FROM season_stats WHERE player = ? AND games > 0 AND rk_r IS NOT NULL AND season != ?'),
  };
  DB.AL_BORRAR.push((id) => {
    for (const t of ['maestria', 'progreso_jug', 'progreso_cont', 'medallas', 'trofeos']) db.prepare(`DELETE FROM ${t} WHERE player = ?`).run(id);
    db.prepare('DELETE FROM rivalidades WHERE a = ? OR b = ?').run(id, id);
    db.prepare('DELETE FROM progreso_tope WHERE player = ? OR rival = ?').run(id, id);
    db.prepare("UPDATE trofeos SET rival = NULL, rival_nombre = '' WHERE rival = ? AND rival_tipo = 'persona'").run(id);   // en los trofeos de OTROS deja de figurar su nombre (igual que en las repeticiones; política de privacidad)
    db.prepare('UPDATE trofeos SET rival = NULL WHERE rival = ?').run(id);
  });
  try { q.topeViejo.run(new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10)); } catch {}
}
const J = (s, d = null) => { try { return s == null ? d : JSON.parse(s); } catch { return d; } };
const dia = (ts = Date.now()) => new Date(ts).toISOString().slice(0, 10);   // día UTC (igual que las temporadas)
const txt = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, '').slice(0, n);
const nuevoId = () => crypto.randomBytes(8).toString('base64url').replace(/[-_]/g, '').slice(0, 10).padEnd(10, 'x');
const conts = (pid) => Object.fromEntries(q.conts.all(pid).map((x) => [x.clave, x.n]));
const medOut = (m) => ({ id: m.id, nivel: m.nivel, ts: m.ts, ...(m.dato ? { dato: J(m.dato) } : {}) });
const trofOut = (t) => ({ id: t.id, rival: t.rival_nombre, rivalTipo: t.rival_tipo, ...(t.rival_pub ? { rivalPub: t.rival_pub } : {}), carta: t.carta, tipo: t.tipo, raza: t.raza, rivalRaza: t.rival_raza, modo: t.modo, ts: t.ts, clip: !!t.clip });

// ---- rivalidades: una fila por par (a < b) ----
const par = (x, y) => (x < y ? [x, y] : [y, x]);
// visto desde `yo`: { yo, el, ult: 'yo' | 'el' | null, ts, racha (victorias seguidas del que ganó la última), rachaDe }
function rivalidad(yo, el) {
  if (!q || !yo || !el || yo === el) return null;
  const [a, b] = par(yo, el), r = q.riv.get(a, b); if (!r) return null;
  const soyA = a === yo;
  return { yo: soyA ? r.wa : r.wb, el: soyA ? r.wb : r.wa, ult: r.ult ? (r.ult === yo ? 'yo' : 'el') : null, ts: r.ult_ts, racha: r.racha };
}
function rivalidadSuma(ganador, perdedor, ts) {
  const [a, b] = par(ganador, perdedor), r = q.riv.get(a, b) || { wa: 0, wb: 0, ult: null, racha: 0 };
  q.rivSet.run(a, b, r.wa + (a === ganador ? 1 : 0), r.wb + (b === ganador ? 1 : 0), ganador, ts, r.ult === ganador ? r.racha + 1 : 1);
}

// ---- medallas de temporada: el rango con que cerró cada temporada pasada (se dan solas la primera vez que se mira) ----
function temporadas(pid) {
  try { const cur = DB.seasonInfo().id; for (const s of q.temps.all(pid, cur)) q.med.run(pid, `temporada_${s.season}`, s.rk_r + 1, DB.seasonInfo(s.season)?.end || Date.now(), JSON.stringify({ r: s.rk_r, n: s.rk_n })); } catch {}
}

// Las destacadas ya resueltas (para el versus y el medallero): medalla { t: 'm', id, nivel, ts } o trofeo { t: 't', id, carta, tipo, rival, ts }
function destacadasDe(pid, fila = q.jug.get(pid)) {
  const out = [];
  for (const k of J(fila?.destacadas, []) || []) {
    const mt = /^trofeo:([A-Za-z0-9]{6,16})$/.exec(k), mm = /^([a-z0-9_-]+):(\d)$/i.exec(k);
    if (mt) { const t = q.trofMio.get(mt[1], pid); if (t) out.push({ t: 't', id: t.id, carta: t.carta, tipo: t.tipo, rival: t.rival_nombre, ts: t.ts }); }
    else if (mm) { const m = q.medUna.get(pid, mm[1], Number(mm[2])); if (m) out.push({ t: 'm', ...medOut(m) }); }
  }
  return out;
}

// ---- lo que el rival VE en tu castillo (S04 27/12, docs/pvp-progreso-datos.md): príncipes desbloqueados (estandartes), trofeo de la
// última temporada cerrada y los cosméticos de maestría elegidos (solo los que de verdad tiene; si no, null) ----
export const niveles = (pid) => (q ? nivelesDe(pid) : Object.fromEntries(RAZAS.map((r) => [r, 1])));   // nivel de maestría de cada raza (cartas de maestría, editor)
const nivelesDe = (pid) => { const n = Object.fromEntries(RAZAS.map((r) => [r, 1])); for (const m of q.maes.all(pid)) if (m.race in n) n[m.race] = nivelDe(m.xp); return n; };
function lucir(pid, fila = q.jug.get(pid)) {
  const vic = RT.estado(pid).victorias, principes = RAZAS.filter((r) => (vic[r] || 0) >= PRINCIPE_META);
  let trofeoTemporada = null; try { const t = q.ultTemp.get(pid, DB.seasonInfo().id); if (t && t.rk_r >= TROFEO_TEMPORADA_DESDE) trofeoTemporada = { temporada: t.season, r: t.rk_r, n: t.rk_n }; } catch {}
  const el = J(fila?.cosmeticos, {}) || {}, tiene = cosmeticosDe(nivelesDe(pid)), out = { principes, trofeoTemporada };
  for (const k of Object.keys(COSMETICOS)) out[k] = el[k] && tiene[k].includes(el[k]) ? el[k] : null;
  return out;
}
// Elegir título, dorso de maestría y cartel de victoria: POST /api/progreso/cosmeticos { titulo, dorsoMaestria, cartel } (null = ninguno;
// el campo que no viene queda como estaba; uno que no tiene se rechaza)
export function elegirCosmeticos(pid, b = {}) {
  if (!q) return { error: 'sin base' };
  const el = J(q.jug.get(pid)?.cosmeticos, {}) || {}, tiene = cosmeticosDe(nivelesDe(pid));
  for (const k of Object.keys(COSMETICOS)) { if (!(k in b)) continue; if (b[k] == null || b[k] === '') delete el[k]; else if (tiene[k].includes(String(b[k]))) el[k] = String(b[k]); else return { error: 'no lo tenés', err: 'progress.locked', campo: k }; }
  q.cosm.run(pid, JSON.stringify(el));
  return { ok: true, ...lucir(pid), desbloqueados: tiene };
}

// ---------------------------------------------------------------- al terminar una partida ----
// seats: los de la sala ({ pid, ai, kind, owner, name, race }). track[i] = { min, desv, muro } (lo que fue midiendo la sala).
// fatality: { seat, card, tipo } | null. Devuelve [porAsiento] para el mensaje 'over' (null: IA o no cuenta) o null si no hay base.
export function partida({ seats, winner, reason, turns = 0, priv = false, track = [], plays = [], fatality = null, fin = [], rep = null, repId = null, escala = [] }) {
  if (!q || (winner !== 0 && winner !== 1) || seats.length !== 2) return null;
  const ts = Date.now(), hoy = dia(ts), ayer = dia(ts - 864e5), out = [null, null];
  if (turns < XP.minTurnos) return seats.map((s) => (s.ai || !s.pid ? null : { cuenta: false, motivo: 'corta' }));
  const personas = seats.every((s) => !s.ai && s.pid) && seats[0].pid !== seats[1].pid;
  db.exec('BEGIN');
  try {
    if (personas) rivalidadSuma(seats[winner].pid, seats[1 - winner].pid, ts);   // el historial se anota siempre (también pasado el tope)
    for (const [i, s] of seats.entries()) {
      if (s.ai || !s.pid) continue;
      const pid = String(s.pid), o = seats[1 - i], raza = RAZAS.includes(s.race) ? s.race : null; if (!raza) continue;
      if (priv && personas) {   // con un amigo: tope por día contra el mismo rival
        if ((q.tope.get(pid, o.pid, hoy)?.n || 0) >= XP.amigoTopeDia) { out[i] = { cuenta: false, motivo: 'tope' }; continue; }
        q.topeMas.run(pid, o.pid, hoy);
      }
      const gano = winner === i, abandono = reason === 'abandon' && !gano, rivalAbandono = reason === 'abandon' && gano;
      const fat = gano && fatality && fatality.seat === i ? fatality : null, tr = track[i] || {};
      const m0 = q.mae.get(pid, raza), j0 = q.jug.get(pid) || { racha: 0, racha_max: 0, dia: null, dias: 0, dias_max: 0 };
      // experiencia y maestría
      const remontada = gano && (tr.desv ?? 0) >= XP.remontadaDesde, primeraDelDia = gano && m0?.dia_vict !== hoy;
      const xp = xpPartida({ gano, abandono, fatality: !!fat, remontada, primeraDelDia, escala: escala[i] });
      q.maeSet.run(pid, raza, xp.total, gano ? 1 : 0, gano ? hoy : null);
      const antes = nivelDe(m0?.xp || 0), b = barra((m0?.xp || 0) + xp.total);
      // rachas (victorias seguidas; días seguidos jugando)
      const racha = gano ? j0.racha + 1 : 0, dias = j0.dia === hoy ? j0.dias || 1 : j0.dia === ayer ? j0.dias + 1 : 1;
      q.jugSet.run(pid, racha, Math.max(j0.racha_max, racha), hoy, dias, Math.max(j0.dias_max, dias));
      // trofeo de fatality (contra persona o fantasma; el bot no tiene nombre de nadie)
      let trofeo = null;
      if (fat) {
        q.contMas.run(pid, `fat:${fat.card}`);
        const tipoR = o.ai ? (o.kind === 'fantasma' ? 'fantasma' : 'bot') : 'persona';
        if (tipoR !== 'bot') {
          trofeo = nuevoId(); const acts = rep?.acts?.length || 0;
          q.trofIns.run(trofeo, pid, o.ai ? o.owner || null : o.pid, txt(o.name, 40), tipoR, fat.card, fat.tipo || fatalityTipo(fat.card) || 'legendaria', raza, o.race || null, priv ? 'amigos' : 'ranked', ts,
            repId || null, rep ? JSON.stringify(rep) : null, rep ? Math.max(0, acts - TROFEO_TRAMO) : null);
          if (q.trofN.get(pid).n > TROFEOS_CON_CLIP) q.trofViejos.run(pid, pid, TROFEOS_CON_CLIP);
        }
      }
      // medallas
      const c0 = conts(pid), jugadas = plays[i] || {};
      const ctx = { gano, abandono, rivalAbandono, turnos: turns, raza, rivalRaza: o.race || null, modo: priv ? 'amigos' : 'ranked', rivalTipo: o.ai ? (o.kind === 'fantasma' ? 'fantasma' : 'bot') : 'persona',
        fatality: fat?.card ?? null, fatalityTipo: fat?.tipo ?? null, castilloFin: fin[i] ?? null, rivalCastilloFin: fin[1 - i] ?? null, castilloMin: tr.min ?? null, desventajaMax: tr.desv ?? 0,
        remontada, muroSubio: !!tr.muro, jugadas, cartasJugadas: Object.values(jugadas).reduce((a, n) => a + n, 0), nivel: b.nivel, racha, dias, victoriasRaza: RT.victoriasDe(pid, raza),
        rival: personas ? rivalidad(pid, o.pid) : null, fatalitiesCartas: Object.keys(c0).filter((k) => k.startsWith('fat:')).length + (fat && !c0[`fat:${fat.card}`] ? 1 : 0) };
      if (ctx.rival) ctx.rival.rachaYo = ctx.rival.ult === 'yo' ? ctx.rival.racha : 0;
      const ev = evaluar(ctx, c0), nuevas = [];
      for (const [k, n] of Object.entries(ev.cont)) q.contSet.run(pid, k, n);
      for (const g of ev.ganadas) if (q.med.run(pid, g.id, g.nivel, ts, null).changes) nuevas.push(g);
      out[i] = { cuenta: true, raza, xp: xp.total, detalle: xp.detalle, maestria: { ...b, antes, subio: b.nivel > antes }, principe: { victorias: ctx.victoriasRaza, meta: PRINCIPE_META },
        medallas: nuevas, premios: premiosEntre(raza, antes, b.nivel), racha, dias, ...(trofeo ? { trofeo } : {}), ...(ctx.rival ? { rival: ctx.rival } : {}) };
    }
    db.exec('COMMIT');
  } catch (e) { try { db.exec('ROLLBACK'); } catch {} throw e; }
  return out;
}

// ---------------------------------------------------------------- para el versus (mensaje 'start') ----
// { progreso: [porAsiento | null], rivalidad: { v: [ganadas asiento 0, asiento 1], ult: asiento que ganó la última, racha } | null }
export function previa(seats) {
  if (!q) return null;
  try {
    const progreso = seats.map((s) => {
      if (s.ai || !s.pid) return null;
      const f = q.jug.get(s.pid), m = q.mae.get(s.pid, s.race);
      return { nivel: nivelDe(m?.xp || 0), racha: f?.racha || 0, destacadas: destacadasDe(s.pid, f), ...lucir(s.pid, f) };
    });
    let riv = null;
    if (seats.length === 2 && seats.every((s) => !s.ai && s.pid)) { const r = rivalidad(seats[0].pid, seats[1].pid); if (r) riv = { v: [r.yo, r.el], ult: r.ult === 'yo' ? 0 : r.ult === 'el' ? 1 : null, racha: r.racha }; }
    return { progreso, rivalidad: riv };
  } catch (e) { console.error('Progreso (previa)', e); return null; }
}

// ---------------------------------------------------------------- API ----
function base(p, raza) {
  temporadas(p.id);
  const f = q.jug.get(p.id), c = conts(p.id), ms = Object.fromEntries(q.maes.all(p.id).map((m) => [m.race, m]));
  const maestria = Object.fromEntries(RAZAS.map((r) => [r, { ...barra(ms[r]?.xp || 0), partidas: ms[r]?.partidas || 0, ganadas: ms[r]?.ganadas || 0 }]));
  return { f, c, out: { pub: p.pub, name: p.name, ...(raza && RAZAS.includes(raza) ? { raza, nivel: maestria[raza].nivel } : {}), maestria,
    partidas: c.partidas || 0, victorias: c.victorias || 0, racha: f?.racha || 0, rachaMax: f?.racha_max || 0, dias: f?.dias || 0,
    fatalities: c.fatality || 0, ...lucir(p.id, f), destacadas: destacadasDe(p.id, f), medallas: q.meds.all(p.id).map(medOut) } };
}
// El medallero de OTRO (tocando su retrato en plena partida, o desde su perfil): GET /api/medallero/:pub?raza=elfo
export function publico(pub, raza = null) {
  if (!q) return { error: 'sin base' };
  const p = q.byPub.get(String(pub || '')); if (!p) return { error: 'jugador', err: 'player.notFound' };
  const { out } = base(p, raza);
  return { ...out, trofeos: q.trofs.all(p.id, 30).map(trofOut) };
}
// El propio (perfil): además los contadores (para "te faltan 3"), el príncipe, los rivales más jugados y el catálogo de medallas
export function propio(pid) {
  if (!q) return { error: 'sin base' };
  const p = q.byId.get(String(pid)); if (!p) return { error: 'jugador' };
  const { out, c } = base(p, null), vic = RT.estado(p.id).victorias;
  return { ...out, contadores: Object.fromEntries(Object.entries(c).filter(([k]) => !k.startsWith('fat:'))), fatalityCartas: Object.keys(c).filter((k) => k.startsWith('fat:')).map((k) => Number(k.slice(4))),
    principe: { meta: PRINCIPE_META, victorias: vic }, elegidas: J(q.jug.get(p.id)?.destacadas, []) || [], desbloqueados: cosmeticosDe(nivelesDe(p.id)),
    rivales: q.rivs.all(p.id, 10).map((r) => { const soyA = r.a === p.id; return { pub: r.pub, name: r.name, yo: soyA ? r.wa : r.wb, el: soyA ? r.wb : r.wa, ult: r.ult === p.id ? 'yo' : 'el', ts: r.ult_ts, racha: r.racha }; }),
    trofeos: q.trofs.all(p.id, 200).map(trofOut), catalogo: catalogo() };
}
// Elegir las destacadas: hasta 3 entre sus medallas ('id:nivel') y sus trofeos ('trofeo:<id>'); las que no tiene se ignoran
export function destacar(pid, ids) {
  if (!q) return { error: 'sin base' };
  const ok = [];
  for (const k of (Array.isArray(ids) ? ids : []).slice(0, 12)) {
    if (typeof k !== 'string' || ok.includes(k) || ok.length >= DESTACADAS) continue;
    const mt = /^trofeo:([A-Za-z0-9]{6,16})$/.exec(k), mm = /^([a-z0-9_-]+):(\d)$/i.exec(k);
    if (mt ? q.trofMio.get(mt[1], pid) : mm && q.medUna.get(pid, mm[1], Number(mm[2]))) ok.push(k);
  }
  q.dest.run(pid, JSON.stringify(ok));
  return { ok: true, elegidas: ok, destacadas: destacadasDe(pid) };
}
// Un trofeo con su clip (público, para verlo desde el medallero y compartirlo): GET /api/trofeo/:id
export function trofeo(id) {
  if (!q) return null;
  const t = q.trof.get(String(id || '')); if (!t) return null;
  return { id: t.id, de: { name: t.nombre || '', pub: t.pub || null }, rival: t.rival_nombre, rivalTipo: t.rival_tipo, carta: t.carta, tipo: t.tipo, raza: t.raza, rivalRaza: t.rival_raza, modo: t.modo, ts: t.ts,
    ...(t.partida ? { partida: t.partida } : {}), ...(t.rep ? { rep: J(t.rep), desde: t.desde } : {}) };
}
export const MEDALLAS_N = MEDALLAS_TODAS.length;
