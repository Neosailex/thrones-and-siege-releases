// Estadísticas de juego (S08, Juan 11/12): cómo juegan los jugadores, para balance y para Juan. Prendidas por defecto, se
// apagan en Ajustes ("Enviar estadísticas de juego"); figuran en la política de privacidad (/privacidad).
// El cliente (client/src/game/estadisticas.js) manda un resumen de cada partida terminada: modo, nivel, raza propia y rival,
// mazo, ganó/perdió, motivo, turnos, cuántas veces jugó cada carta, daño. "jug" = el código de jugador (si jugó online) o un
// número al azar del aparato; no se guarda IP, nombre ni mail. Se guardan 18 meses; "borrar todo" del perfil las borra.
// Ver: GET /estadisticas?key=ADMIN_KEY (página) o /api/admin/estadisticas?key=ADMIN_KEY (JSON).
import * as DB from './db.mjs';
import { NAMES, NCARDS_ALL } from '../shared/cards.js';

const db = DB.rawDb();
if (db) db.exec(`CREATE TABLE IF NOT EXISTS estad (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, jug TEXT NOT NULL,
  modo TEXT NOT NULL, nivel TEXT, raza TEXT, raza_rival TEXT, mazo TEXT, manga INTEGER, gano INTEGER NOT NULL, motivo TEXT,
  turnos INTEGER, empezo INTEGER, castillo INTEGER, castillo_rival INTEGER, dano INTEGER, jugadas INTEGER, cartas TEXT,
  rival TEXT, version TEXT);
  CREATE INDEX IF NOT EXISTS estad_ts ON estad (ts);
  CREATE INDEX IF NOT EXISTS estad_jug ON estad (jug);`);
const MEM = [];   // sin SQLite (app de escritorio hosteando): en memoria
export const MODOS = new Set(['cpu', 'online', 'ranked', 'amigo', 'hot', 'campana', 'diario', 'tutorial']);
const RAZAS = new Set(['humano', 'enano', 'elfo', 'drow', 'gnomo', 'orco']);
const txt = (v, n) => (v == null ? null : String(v).replace(/[\u0000-\u001f<>"`]/g, '').slice(0, n) || null);
const int = (v, a, b) => { if (v == null || v === '') return null; const x = Math.round(Number(v)); return Number.isFinite(x) ? Math.max(a, Math.min(b, x)) : null; };
const NC = NCARDS_ALL || 600, MAXID = 1000 + NC;
const idOk = (k) => { const x = Number(k); return Number.isInteger(x) && ((x >= 1 && x <= NC) || (x > 1000 && x <= MAXID)) ? x : null; };

// límites: 40 partidas por envío, 400 por hora por aparato y 20.000 por hora en total (si alguien lo llena a mano, se cortan)
let VENT = { t: 0, n: 0, por: new Map() };
export function guardar(b = {}) {
  const jug = txt(b.jug, 40); if (!jug || !/^[\w-]{8,40}$/.test(jug)) return { ok: false, error: 'jug' };
  const evs = Array.isArray(b.ev) ? b.ev.slice(0, 40) : []; if (!evs.length) return { ok: false, error: 'ev' };
  const now = Date.now(); if (now - VENT.t > 3600e3) VENT = { t: now, n: 0, por: new Map() };
  const mio = (VENT.por.get(jug) || 0) + evs.length; if (mio > 400 || VENT.n + evs.length > 20000) return { ok: false, error: 'muchos' };
  VENT.por.set(jug, mio); VENT.n += evs.length;
  const ins = db?.prepare(`INSERT INTO estad (ts,jug,modo,nivel,raza,raza_rival,mazo,manga,gano,motivo,turnos,empezo,castillo,castillo_rival,dano,jugadas,cartas,rival,version)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  let n = 0;
  for (const e of evs) {
    if (!e || !MODOS.has(e.modo)) continue;
    const cartas = {}; if (e.cartas && typeof e.cartas === 'object') for (const [k, v] of Object.entries(e.cartas).slice(0, 120)) { const id = idOk(k), c = int(v, 1, 200); if (id && c) cartas[id] = c; }
    const ts = int(e.ts, now - 30 * 864e5, now) || now;
    const r = [ts, jug, e.modo, txt(e.nivel, 12), RAZAS.has(e.raza) ? e.raza : null, RAZAS.has(e.razaRival) ? e.razaRival : null, txt(e.mazo, 40),
      idOk(e.manga), e.gano ? 1 : 0, txt(e.motivo, 20), int(e.turnos, 0, 999), e.empezo == null ? null : e.empezo ? 1 : 0,
      int(e.castillo, -999, 999), int(e.castilloRival, -999, 999), int(e.dano, 0, 99999), int(e.jugadas, 0, 999), JSON.stringify(cartas), txt(e.rival, 40), txt(e.version, 20)];
    if (ins) ins.run(...r); else { MEM.push(r); if (MEM.length > 2000) MEM.shift(); }
    n++;
  }
  if (db && Math.random() < 0.02) db.prepare('DELETE FROM estad WHERE ts < ?').run(now - 548 * 864e5);   // se guardan 18 meses
  return { ok: true, n };
}
// borrar todo (perfil → "Borrar mis datos"): también las estadísticas de ese jugador
export function borrar(jug) { if (db && jug) db.prepare('DELETE FROM estad WHERE jug = ?').run(String(jug)); }

const COLS = ['ts', 'jug', 'modo', 'nivel', 'raza', 'raza_rival', 'mazo', 'manga', 'gano', 'motivo', 'turnos', 'empezo', 'castillo', 'castillo_rival', 'dano', 'jugadas', 'cartas', 'rival', 'version'];
function filas(dias) {
  const desde = Date.now() - dias * 864e5;
  return db ? db.prepare('SELECT * FROM estad WHERE ts >= ?').all(desde) : MEM.filter((r) => r[0] >= desde).map((r) => Object.fromEntries(COLS.map((c, i) => [c, r[i]])));
}
const nombre = (id) => (NAMES[id]?.[0] || (NAMES[id - 1000]?.[0] ? NAMES[id - 1000][0] + ' +' : '#' + id));
const pct = (g, n) => (n ? Math.round((1000 * g) / n) / 10 : null);
// resumen para Juan: por modo, por raza (y por nivel contra la CPU), mazos, cartas, campaña y por día
export function resumen(dias = 30) {
  dias = Math.max(1, Math.min(548, Number(dias) || 30));
  const rs = filas(dias), jugs = new Set(), modo = {}, raza = {}, cruce = {}, nivel = {}, mazo = {}, carta = {}, rival = {}, dia = {}, empieza = { s: [0, 0], n: [0, 0] };
  const sum = (o, k, g) => { const x = (o[k] ||= { n: 0, g: 0 }); x.n++; x.g += g; return x; };
  for (const r of rs) {
    jugs.add(r.jug); const g = r.gano ? 1 : 0;
    const m = sum(modo, r.modo, g); (m.jug ||= new Set()).add(r.jug); m.turnos = (m.turnos || 0) + (r.turnos || 0);
    if (r.raza) sum(raza, r.raza, g); if (r.raza && r.raza_rival) sum(cruce, r.raza + ' vs ' + r.raza_rival, g);
    if (r.modo === 'cpu') sum(nivel, r.nivel || '?', g);
    if (r.mazo) sum(mazo, (r.raza || '?') + ' · ' + r.mazo, g);
    if (r.modo === 'campana' && r.rival) sum(rival, r.rival, g);
    if (r.empezo != null) { empieza.n[r.empezo]++; empieza.s[r.empezo] += g; }
    const d = new Date(r.ts - 3 * 3600e3).toISOString().slice(0, 10); const dd = (dia[d] ||= { n: 0, jug: new Set() }); dd.n++; dd.jug.add(r.jug);
    let cs = {}; try { cs = JSON.parse(r.cartas || '{}'); } catch {}
    for (const [id, c] of Object.entries(cs)) { const x = (carta[id] ||= { veces: 0, partidas: 0, g: 0 }); x.veces += c; x.partidas++; x.g += g; }
  }
  const tabla = (o) => Object.entries(o).map(([k, v]) => ({ k, n: v.n, gana: pct(v.g, v.n) })).sort((a, b) => b.n - a.n);
  return {
    dias, partidas: rs.length, jugadores: jugs.size,
    modos: Object.entries(modo).map(([k, v]) => ({ k, n: v.n, jugadores: v.jug.size, gana: pct(v.g, v.n), turnos: v.n ? Math.round((10 * v.turnos) / v.n) / 10 : null })).sort((a, b) => b.n - a.n),
    razas: tabla(raza), cruces: tabla(cruce), niveles: tabla(nivel), mazos: tabla(mazo).slice(0, 40), campana: tabla(rival),
    empieza: { primero: pct(empieza.s[1], empieza.n[1]), segundo: pct(empieza.s[0], empieza.n[0]) },
    cartas: Object.entries(carta).map(([id, v]) => ({ id: +id, nombre: nombre(+id), veces: v.veces, partidas: v.partidas, gana: pct(v.g, v.partidas) })).sort((a, b) => b.veces - a.veces),
    porDia: Object.entries(dia).sort(([a], [b]) => (a < b ? 1 : -1)).map(([k, v]) => ({ dia: k, partidas: v.n, jugadores: v.jug.size })),
  };
}
// página simple para Juan
export function pagina(R, key = '') {
  const e = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const g = (v) => (v == null ? '—' : v + ' %');
  const t = (tit, cols, rows) => `<h2>${tit}</h2>${rows.length ? `<table><tr>${cols.map((c) => `<th>${c}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((x) => `<td>${e(x)}</td>`).join('')}</tr>`).join('')}</table>` : '<p class="v">Sin datos todavía.</p>'}`;
  const T = (tit, rows, k = 'Qué') => t(tit, [k, 'Partidas', '% gana'], rows.map((r) => [r.k, r.n, g(r.gana)]));
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Estadísticas de juego</title>
<style>body{font:14px sans-serif;background:#15110d;color:#eee;margin:16px;max-width:1100px}h1{margin:0 0 4px}h2{margin:22px 0 6px;color:#e8c46a;font-size:17px}table{border-collapse:collapse;font-size:13px}td,th{border:1px solid #444;padding:3px 8px;text-align:start}th{background:#2a2118}tr:nth-child(even){background:#1d1812}.v{color:#999}.cols{display:flex;flex-wrap:wrap;gap:0 28px}a{color:#e8c46a}</style>
<h1>Estadísticas de juego</h1><p>Últimos ${R.dias} días: <b>${R.partidas}</b> partidas de <b>${R.jugadores}</b> jugadores. Ver: ${[7, 30, 90, 365].map((d) => `<a href="?key=${encodeURIComponent(key)}&dias=${d}">${d} días</a>`).join(' · ')}</p>
${t('Por modo', ['Modo', 'Partidas', 'Jugadores', '% gana', 'Turnos promedio'], R.modos.map((r) => [r.k, r.n, r.jugadores, g(r.gana), r.turnos]))}
<div class="cols"><div>${T('Por raza', R.razas, 'Raza')}</div><div>${T('Contra la CPU, por nivel', R.niveles, 'Nivel')}</div>
<div>${t('Quién empieza', ['', '% gana'], [['Empieza', g(R.empieza.primero)], ['Segundo', g(R.empieza.segundo)]])}</div></div>
${T('Raza contra raza', R.cruces, 'Cruce')}
${T('Mazos más usados', R.mazos, 'Raza · mazo')}
${T('Campaña, por enemigo', R.campana, 'Enemigo')}
${t('Cartas (más jugadas primero)', ['#', 'Carta', 'Veces jugada', 'En partidas', '% gana cuando la juega'], R.cartas.map((c) => [c.id, c.nombre, c.veces, c.partidas, g(c.gana)]))}
${t('Por día', ['Día', 'Partidas', 'Jugadores'], R.porDia.map((d) => [d.dia, d.partidas, d.jugadores]))}`;
}
