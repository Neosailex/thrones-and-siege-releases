// Repeticiones en el servidor (S08, Juan 13/12). Formato de la grabación: docs/repeticiones.md (lo hizo S02).
// - Online y ranked: las guarda la sala sola al terminar (AsedioRoom.finish → guardarOnline), para los dos jugadores.
// - CPU y dos en un equipo: las sube el cliente (POST /api/partidas/subir) si el jugador tiene cuenta (Google), o al tocar
//   "Compartir". Esas solo las ve el dueño (salvo que la comparta).
// - Perfil → Partidas: las online/ranked de cualquiera (GET /api/partidas/jugador/:pub); las propias, todas (POST /mias).
// - Link público /partida/<id> (lo arma index.mjs): abre el juego en el reproductor; imagen para redes /partida/<id>/imagen.png.
// - Privada: cualquiera de los que jugaron la puede poner privada; entonces ni el link ni los perfiles la muestran a
//   terceros (los que jugaron la siguen viendo en su lista).
// Tope: 150 partidas por jugador (se van las más viejas); una partida sin ningún jugador se borra. "Borrar todo" del perfil
// quita sus partidas y su nombre de las que quedan en la lista del rival.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as DB from './db.mjs';
import { KINGS } from '../shared/races.js';

const DIR = path.dirname(fileURLToPath(import.meta.url));
export const POR_JUGADOR = 150, MAX_BYTES = 96 * 1024, MAX_ACTS = 4000;
const PUBLICOS = ['online', 'ranked'], DEL_CLIENTE = ['cpu', 'hot'];
const RAZAS = new Set(['humano', 'enano', 'elfo', 'drow', 'gnomo', 'orco']);
const db = DB.rawDb();
let q = null;
if (db) {
  db.exec(`CREATE TABLE IF NOT EXISTS partidas (id TEXT PRIMARY KEY, ts INTEGER NOT NULL, modo TEXT NOT NULL, ver TEXT, nivel TEXT,
      nombres TEXT, razas TEXT, pubs TEXT, kinds TEXT, ganador INTEGER, razon TEXT, turnos INTEGER, fin TEXT, ini TEXT NOT NULL,
      acts TEXT NOT NULL, compartida INTEGER NOT NULL DEFAULT 0, origen TEXT);
    CREATE TABLE IF NOT EXISTS partida_jug (player TEXT NOT NULL, partida TEXT NOT NULL, seat INTEGER NOT NULL, ts INTEGER NOT NULL,
      priv INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (player, partida));
    CREATE INDEX IF NOT EXISTS partida_jug_p ON partida_jug (player, ts);
    CREATE INDEX IF NOT EXISTS partida_jug_x ON partida_jug (partida);
    CREATE INDEX IF NOT EXISTS partidas_orig ON partidas (origen);`);
  q = {
    ins: db.prepare(`INSERT OR IGNORE INTO partidas (id, ts, modo, ver, nivel, nombres, razas, pubs, kinds, ganador, razon, turnos, fin, ini, acts, compartida, origen)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`),
    link: db.prepare('INSERT OR IGNORE INTO partida_jug (player, partida, seat, ts, priv) VALUES (?,?,?,?,?)'),
    get: db.prepare('SELECT * FROM partidas WHERE id = ?'),
    porOrigen: db.prepare('SELECT id FROM partidas WHERE origen = ?'),
    jugs: db.prepare('SELECT player, seat, priv FROM partida_jug WHERE partida = ?'),
    mias: db.prepare('SELECT p.*, j.seat AS yo, j.priv AS mipriv FROM partida_jug j JOIN partidas p ON p.id = j.partida WHERE j.player = ? ORDER BY j.ts DESC LIMIT ?'),
    contar: db.prepare('SELECT COUNT(*) AS n FROM partida_jug WHERE player = ?'),
    viejas: db.prepare('SELECT partida FROM partida_jug WHERE player = ? ORDER BY ts DESC LIMIT -1 OFFSET ?'),
    unlink: db.prepare('DELETE FROM partida_jug WHERE player = ? AND partida = ?'),
    sola: db.prepare('DELETE FROM partidas WHERE id = ? AND NOT EXISTS (SELECT 1 FROM partida_jug WHERE partida = ?)'),
    priv: db.prepare('UPDATE partida_jug SET priv = ? WHERE player = ? AND partida = ?'),
    compartir: db.prepare('UPDATE partidas SET compartida = 1 WHERE id = ?'),
    deJugador: db.prepare('SELECT partida FROM partida_jug WHERE player = ?'),
    renombrar: db.prepare('UPDATE partidas SET nombres = ?, pubs = ? WHERE id = ?'),
    cuenta: db.prepare('SELECT 1 FROM accounts WHERE player = ? LIMIT 1'),
    byPub: db.prepare('SELECT id FROM players WHERE pub = ?'),
  };
}
const J = (s, d = null) => { try { return s == null ? d : JSON.parse(s); } catch { return d; } };
const nuevoId = () => crypto.randomBytes(8).toString('base64url').replace(/[-_]/g, '').slice(0, 10).padEnd(10, 'x');
const txt = (v, n) => (v == null ? null : String(v).replace(/[\u0000-\u001f]/g, '').slice(0, n));
// mazos de 186 cantidades → texto base 36 (como game/partidas.js)
const packDeck = (d) => (Array.isArray(d) && d.every((n) => Number.isInteger(n) && n >= 0 && n < 36) ? d.map((n) => n.toString(36)).join('') : d);
const packIni = (ini) => ({ ...ini, args: { ...ini.args, ...(Array.isArray(ini?.args?.decks) ? { decks: ini.args.decks.map(packDeck) } : {}) } });

function recortar(player) {   // tope por jugador: se van las más viejas (y la partida si ya no es de nadie)
  if (q.contar.get(player).n <= POR_JUGADOR) return;
  for (const { partida } of q.viejas.all(player, POR_JUGADOR)) { q.unlink.run(player, partida); q.sola.run(partida, partida); }
}

// ---- la sala guarda la online/ranked (los dos jugadores; los fantasmas/bots no tienen lista) ----
// seats: [{ pid, pub, name, race, ai?, kind? }], rep: grabacion(g), rks: [rango|null] → modo ranked si alguno tiene rango
export function guardarOnline({ seats, rep, winner, reason, turns, ranked, ver = null, fin = null }) {
  if (!q || !rep?.ini || !Array.isArray(rep.acts) || !rep.acts.length) return null;
  const id = nuevoId(), ts = Date.now(), modo = ranked ? 'ranked' : 'online';
  const ini = JSON.stringify(packIni(rep.ini)), acts = JSON.stringify(rep.acts);
  if (ini.length + acts.length > MAX_BYTES * 2) return null;
  q.ins.run(id, ts, modo, txt(ver, 20), null, JSON.stringify(seats.map((s) => txt(s.name, 40) || ''))
    , JSON.stringify(seats.map((s) => s.race || null)), JSON.stringify(seats.map((s) => (s.ai ? null : s.pub || null)))
    , JSON.stringify(seats.map((s) => s.kind || (s.ai ? 'bot' : 'persona'))), winner ?? null, txt(reason, 20), turns ?? null, Array.isArray(fin) ? JSON.stringify(fin.slice(0, 4)) : null, ini, acts, 0, null);
  for (const [i, s] of seats.entries()) if (!s.ai && s.pid) { q.link.run(String(s.pid), id, i, ts, 0); recortar(String(s.pid)); }
  return id;
}

// ---- el cliente sube una suya (CPU / dos en un equipo) ----
// rec: el registro de game/partidas.js. Solo se acepta si tiene cuenta (Google) o si es para compartir.
export function subir({ pid, ptoken, rec, compartir = false }) {
  if (!q) return { error: 'sin base' };
  const me = DB.auth(pid, ptoken, null); if (!me) return { error: 'identidad' };
  if (!compartir && !q.cuenta.get(me.id)) return { error: 'sin cuenta' };
  if (!rec || rec.v !== 1 || !DEL_CLIENTE.includes(rec.modo) || !rec.ini?.args || !Array.isArray(rec.acts) || !rec.acts.length || rec.acts.length > MAX_ACTS) return { error: 'partida' };
  const ini = JSON.stringify(packIni(rec.ini)), acts = JSON.stringify(rec.acts);
  if (ini.length + acts.length > MAX_BYTES) return { error: 'muy grande' };
  const origen = me.id + ':' + txt(rec.id, 40);   // la misma partida subida dos veces es una sola
  const ya = q.porOrigen.get(origen);
  if (ya) { if (compartir) q.compartir.run(ya.id); return { ok: true, id: ya.id }; }
  const id = nuevoId(), ts = Number.isFinite(rec.fecha) && rec.fecha < Date.now() + 60e3 ? rec.fecha : Date.now();
  const yo = rec.yo === 1 ? 1 : 0, razas = (rec.razas || []).slice(0, 2).map((r) => (RAZAS.has(r) ? r : null));
  const nombres = (rec.nombres || []).slice(0, 2).map((n) => txt(n, 40) || ''), pubs = [null, null]; pubs[yo] = DB.pubOf(me.id);
  q.ins.run(id, ts, rec.modo, txt(rec.ver, 20), txt(rec.nivel, 12), JSON.stringify(nombres), JSON.stringify(razas), JSON.stringify(pubs), JSON.stringify(['persona', rec.modo === 'cpu' ? 'cpu' : 'persona']),
    Number.isInteger(rec.ganador) ? rec.ganador : null, txt(rec.razon, 20), Number.isInteger(rec.turnos) ? rec.turnos : null, Array.isArray(rec.fin) ? JSON.stringify(rec.fin.slice(0, 4)) : null, ini, acts, compartir ? 1 : 0, origen);
  q.link.run(me.id, id, yo, ts, 0); recortar(me.id);
  return { ok: true, id };
}

// ¿la ve cualquiera? online/ranked o compartida, y ninguno de los que jugaron la puso privada
const publica = (p, jugs = q.jugs.all(p.id)) => (PUBLICOS.includes(p.modo) || p.compartida) && !jugs.some((j) => j.priv);
const fila = (p, yo, extra = {}) => ({ id: p.id, fecha: p.ts, modo: p.modo, ver: p.ver, nivel: p.nivel, yo, nombres: J(p.nombres, []), razas: J(p.razas, []),
  pubs: J(p.pubs, []), kinds: J(p.kinds, []), ganador: p.ganador, razon: p.razon, turnos: p.turnos, ...extra });

// lista pública de un jugador (perfil de otro): sus online/ranked públicas
export function deJugador(pub, limit = 50) {
  if (!q) return { ok: true, partidas: [] };
  const p = q.byPub.get(String(pub)); if (!p) return { ok: true, partidas: [] };
  const out = [];
  for (const x of q.mias.all(p.id, POR_JUGADOR)) { if (!PUBLICOS.includes(x.modo) || !publica(x)) continue; out.push(fila(x, x.yo)); if (out.length >= limit) break; }
  return { ok: true, partidas: out };
}
// las mías: todas, con si es privada (mía o del rival) y si la ve cualquiera
export function mias({ pid, ptoken }) {
  if (!q) return { ok: true, partidas: [] };
  const me = DB.auth(pid, ptoken, null); if (!me) return { error: 'identidad' };
  return { ok: true, partidas: q.mias.all(me.id, POR_JUGADOR).map((x) => { const jugs = q.jugs.all(x.id); return fila(x, x.yo, { privada: !!x.mipriv, privadaRival: jugs.some((j) => j.priv && j.player !== me.id), publica: publica(x, jugs) }); }) };
}
// una partida para el reproductor: pública, o de uno de los que jugaron (pid/ptoken)
export function obtener(id, quien = null) {
  if (!q) return null;
  const p = q.get.get(String(id)); if (!p) return null;
  const jugs = q.jugs.all(p.id); let yo = null;
  if (quien?.pid) { const me = DB.auth(quien.pid, quien.ptoken, null); const j = me && jugs.find((x) => x.player === me.id); if (j) yo = j.seat; }
  if (yo == null && !publica(p, jugs)) return null;
  return { v: 1, ...fila(p, yo ?? 0, { mia: yo != null }), fin: J(p.fin), ini: J(p.ini), acts: J(p.acts, []) };
}
export function privada({ pid, ptoken, id, priv }) {
  if (!q) return { error: 'sin base' };
  const me = DB.auth(pid, ptoken, null); if (!me) return { error: 'identidad' };
  const r = q.priv.run(priv ? 1 : 0, me.id, String(id)); if (!r.changes) return { error: 'no es tuya' };
  return { ok: true, privada: !!priv };
}
// compartir una que ya está en el servidor (online/ranked o una CPU ya subida): si la había puesto privada, deja de serlo
export function compartir({ pid, ptoken, id }) {
  if (!q) return { error: 'sin base' };
  const me = DB.auth(pid, ptoken, null); if (!me) return { error: 'identidad' };
  const jugs = q.jugs.all(String(id)); if (!jugs.some((j) => j.player === me.id)) return { error: 'no es tuya' };
  q.priv.run(0, me.id, String(id)); q.compartir.run(String(id));
  if (jugs.some((j) => j.priv && j.player !== me.id)) return { error: 'privada del rival' };
  return { ok: true, id: String(id) };
}
// "borrar todo": se van sus partidas; en las que quedan en la lista del rival, sin su nombre
export function borrarJugador(id) {
  if (!q) return;
  for (const { partida } of q.deJugador.all(String(id))) {
    const p = q.get.get(partida), seat = q.jugs.all(partida).find((j) => j.player === String(id))?.seat;
    q.unlink.run(String(id), partida);
    if (!q.sola.run(partida, partida).changes && p && seat != null) { const n = J(p.nombres, []), pb = J(p.pubs, []); n[seat] = ''; pb[seat] = null; q.renombrar.run(JSON.stringify(n), JSON.stringify(pb), partida); }
  }
}

// ---- imagen para redes (1200x630): los dos reyes y el resultado ----
const REY = Object.fromEntries(Object.entries(KINGS).map(([r, k]) => [r, String(k?.name || k).replace(/^(Rey|Reina) /, '')]));
let RESVG = null, FUENTES = null;
async function motor() {
  if (RESVG === false) return null;
  if (!RESVG) try {
    const m = await import('@resvg/resvg-wasm');
    await m.initWasm(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.resolve('@resvg/resvg-wasm'))), 'index_bg.wasm')));
    FUENTES = ['cinzel-700.ttf', 'alegreya-sans-500.ttf'].map((f) => new Uint8Array(fs.readFileSync(path.join(DIR, 'og', f))));
    RESVG = m;
  } catch (e) { console.error('imagen de partida: sin resvg', e.message); RESVG = false; return null; }
  return RESVG;
}
const xml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
const corto = (n, m = 22) => { n = String(n || '').split(' · ')[0]; return n.length > m ? n.slice(0, m - 1) + '…' : n; };
const retrato = (r) => { try { return 'data:image/jpeg;base64,' + fs.readFileSync(path.join(DIR, 'og', `portada_${RAZAS.has(r) ? r : 'humano'}.jpg`)).toString('base64'); } catch { return ''; } };
export function textos(p) {
  const n = (p.nombres || []).map((x, i) => corto(x) || (p.kinds?.[i] === 'cpu' ? 'CPU' : 'Jugador')), rz = p.razas || [];
  const g = p.ganador, titulo = `${n[0]} vs ${n[1]}`;
  const res = g == null ? 'Empate' : `${p.razon === 'abandon' ? 'Ganó por abandono' : 'Ganó'} ${n[g]} con ${REY[rz[g]] || 'su rey'}`;
  return { n, titulo, res, desc: `${REY[rz[0]] || '?'} contra ${REY[rz[1]] || '?'} · ${res}${p.turnos ? ` · ${Math.ceil(p.turnos / 2)} turnos` : ''}. Mirá la repetición en Thrones & Siege.` };
}
const CACHE = new Map();
export async function imagen(id) {
  if (CACHE.has(id)) return CACHE.get(id);
  const p = obtener(id); if (!p) return null;
  const m = await motor(); if (!m) return null;
  const T = textos(p), g = p.ganador, W = 1200, H = 630;
  const lado = (i) => { const x = i ? W - 420 : 0, gano = g === i, perdio = g != null && !gano;
    return `<g ${i ? `transform="translate(${W},0) scale(-1,1)"` : ''}><image href="${retrato(p.razas?.[i])}" x="0" y="0" width="420" height="630" preserveAspectRatio="xMidYMid slice" ${perdio ? 'opacity="0.55"' : ''}/></g>
      <rect x="${x}" y="470" width="420" height="160" fill="url(#pie)"/>
      <text x="${x + 210}" y="560" text-anchor="middle" font-family="Cinzel" font-size="38" fill="${gano ? '#f6d27a' : '#e9dcc4'}">${xml(T.n[i])}</text>
      <text x="${x + 210}" y="600" text-anchor="middle" font-family="Alegreya Sans" font-size="26" fill="#cbb994">${xml(REY[p.razas?.[i]] || '')}</text>
      ${gano ? `<text x="${x + 210}" y="80" text-anchor="middle" font-family="Cinzel" font-size="40" fill="#f6d27a" stroke="#2a1a08" stroke-width="2" paint-order="stroke">VICTORIA</text>` : ''}`; };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <defs><linearGradient id="fondo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1f33"/><stop offset="1" stop-color="#110c08"/></linearGradient>
      <linearGradient id="pie" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.85"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#fondo)"/>${lado(0)}${lado(1)}
    <text x="600" y="300" text-anchor="middle" font-family="Cinzel" font-size="96" fill="#f6d27a" stroke="#2a1a08" stroke-width="3" paint-order="stroke">VS</text>
    <text x="600" y="120" text-anchor="middle" font-family="Cinzel" font-size="34" fill="#f0e6d2">Thrones &amp; Siege</text>
    <text x="600" y="380" text-anchor="middle" font-family="Alegreya Sans" font-size="28" fill="#f0e6d2">${xml(g == null ? 'Empate' : p.razon === 'abandon' ? 'por abandono' : '')}</text>
    <text x="600" y="420" text-anchor="middle" font-family="Alegreya Sans" font-size="26" fill="#cbb994">${p.turnos ? xml(Math.ceil(p.turnos / 2) + ' turnos') : ''}</text></svg>`;
  try {
    const png = new m.Resvg(svg, { font: { fontBuffers: FUENTES, defaultFontFamily: 'Alegreya Sans', loadSystemFonts: false }, fitTo: { mode: 'width', value: W } }).render().asPng();
    const b = Buffer.from(png); CACHE.set(id, b); if (CACHE.size > 200) CACHE.delete(CACHE.keys().next().value);
    return b;
  } catch (e) { console.error('imagen de partida', e.message); return null; }
}
if (db) DB.AL_BORRAR.push(borrarJugador);

// estado de una mía (panel de compartir): si la ve cualquiera, si la puse privada yo o el rival
export function estado({ pid, ptoken, id }) {
  if (!q) return { error: 'sin base' };
  const me = DB.auth(pid, ptoken, null); if (!me) return { error: 'identidad' };
  const p = q.get.get(String(id)); const jugs = p ? q.jugs.all(p.id) : []; const mia = jugs.find((j) => j.player === me.id);
  if (!mia) return { error: 'no es tuya' };
  return { ok: true, id: p.id, modo: p.modo, privada: !!mia.priv, privadaRival: jugs.some((j) => j.priv && j.player !== me.id), publica: publica(p, jugs) };
}
// página del link (/partida/<id>): título e imagen para redes y al juego en el reproductor
export function pagina(id, base) {
  const p = obtener(id), u = `${base}/partida/${encodeURIComponent(id)}`, jugar = `/jugar/?partida=${encodeURIComponent(id)}`;
  const T = p ? textos(p) : { titulo: 'Partida de Thrones & Siege', desc: 'Esta partida no existe o es privada.' };
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${xml(T.titulo)} — Thrones &amp; Siege</title><meta name="description" content="${xml(T.desc)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Thrones &amp; Siege"><meta property="og:title" content="${xml(T.titulo)}">
<meta property="og:description" content="${xml(T.desc)}"><meta property="og:url" content="${xml(u)}">
<meta property="og:image" content="${xml(p ? `${u}/imagen.png` : `${base}/sitio/og.jpg`)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0;url=${xml(jugar)}"><link rel="icon" href="/sitio/icon-32.png"></head>
<body style="background:#16120d;color:#f0e6d2;font-family:sans-serif;text-align:center;padding:40px"><p><a style="color:#e8c46a" href="${xml(jugar)}">${xml(T.titulo)}</a></p><script>location.replace(${JSON.stringify(jugar)})</script></body></html>`;
}
