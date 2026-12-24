// Errores que llegan solos (S08, Juan 22/12). El cliente (client/src/game/errores.js) manda cada error nuevo del juego:
// mensaje, archivo:línea, pila recortada, versión, pantalla y si es app de PC / web / celular. Del navegador y sistema se
// guarda solo el nombre corto (sacado del user agent, como equipos.mjs). NADA personal: ni mail, ni id de jugador, ni IP
// guardada (la IP se usa en memoria solo para el tope por hora).
// Se agrupan por mensaje + archivo: cantidad, primera y última vez, y cuántas veces en cada versión / tipo / navegador / pantalla.
// Ver: GET /api/errores/resumen?key=ADMIN_KEY[&dias=7][&n=50] (JSON, los más frecuentes).
import crypto from 'node:crypto';
import * as DB from './db.mjs';
import { delUA } from './equipos.mjs';

const db = DB.rawDb();
if (db) db.exec(`CREATE TABLE IF NOT EXISTS errores (clave TEXT PRIMARY KEY, mensaje TEXT NOT NULL, archivo TEXT, pila TEXT,
  cantidad INTEGER NOT NULL, primera INTEGER NOT NULL, ultima INTEGER NOT NULL, versiones TEXT, tipos TEXT, navs TEXT, pantallas TEXT);
  CREATE INDEX IF NOT EXISTS errores_ultima ON errores (ultima);`);
const MEM = new Map();   // sin SQLite (app de escritorio hosteando): en memoria
export const MAX_FILAS = 2000, POR_ENVIO = 10;
const TIPOS = new Set(['pc', 'web', 'cel']);
const txt = (v, n) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').slice(0, n);
// lo que pueda tener datos de alguien se tapa: mails, ids largos (uuid/tokens) y direcciones de la propia página
const limpio = (s, n) => txt(s, n).replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '<mail>').replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '<id>').replace(/\b[A-Za-z0-9_-]{32,}\b/g, '<largo>');
const J = (s) => { try { return JSON.parse(s || '{}'); } catch { return {}; } };
const suma = (o, k) => { if (!k) return o; k = String(k).slice(0, 40); if (o[k] == null && Object.keys(o).length >= 30) return o; o[k] = (o[k] || 0) + 1; return o; };

// topes: 60 por hora por IP (en memoria) y 5000 por hora en total
let VENT = { t: 0, n: 0, ip: new Map() };
export function guardar(b = {}, ua = '', ip = '') {
  const lista = (Array.isArray(b.errores) ? b.errores : [b]).slice(0, POR_ENVIO);
  const now = Date.now(); if (now - VENT.t > 3600e3) VENT = { t: now, n: 0, ip: new Map() };
  const k = crypto.createHash('sha256').update(String(ip)).digest('hex').slice(0, 16);   // ni la IP queda en memoria tal cual
  const mio = (VENT.ip.get(k) || 0) + lista.length; if (mio > 60 || VENT.n + lista.length > 5000) return { ok: false, error: 'muchos' };
  VENT.ip.set(k, mio); VENT.n += lista.length;
  const u = delUA(ua), el = String(ua).match(/Electron\/(\d+)/), nav = [el ? 'Electron ' + el[1] : u.nav, u.so].filter(Boolean).join(' · ');   // la app de PC dice Chrome y Electron: va Electron
  const tipo = TIPOS.has(b.tipo) ? b.tipo : 'web', version = txt(b.version, 20) || '?';
  let n = 0;
  for (const e of lista) {
    const mensaje = limpio(e?.m, 300).trim(); if (!mensaje) continue;
    const archivo = limpio(e.d, 160).replace(/\?[^:]*/, ''), pila = limpio(e.p, 1200), veces = Math.max(1, Math.min(1000, Math.round(Number(e.n) || 1)));
    const pantalla = txt(e.pant || b.pantalla, 40);
    const clave = crypto.createHash('sha1').update(mensaje + '|' + archivo).digest('hex').slice(0, 20);
    const viejo = db ? db.prepare('SELECT * FROM errores WHERE clave = ?').get(clave) : MEM.get(clave);
    const add = (campo, kk) => { const o = J(viejo?.[campo]); for (let i = 0; i < veces; i++) suma(o, kk); return JSON.stringify(o); };
    const fila = { clave, mensaje, archivo, pila: pila || viejo?.pila || '', cantidad: (viejo?.cantidad || 0) + veces, primera: viejo?.primera || now, ultima: now,
      versiones: add('versiones', version), tipos: add('tipos', tipo), navs: add('navs', nav), pantallas: add('pantallas', pantalla) };
    if (db) db.prepare(`INSERT INTO errores (clave,mensaje,archivo,pila,cantidad,primera,ultima,versiones,tipos,navs,pantallas) VALUES (?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(clave) DO UPDATE SET pila=excluded.pila, cantidad=excluded.cantidad, ultima=excluded.ultima, versiones=excluded.versiones, tipos=excluded.tipos, navs=excluded.navs, pantallas=excluded.pantallas`)
      .run(fila.clave, fila.mensaje, fila.archivo, fila.pila, fila.cantidad, fila.primera, fila.ultima, fila.versiones, fila.tipos, fila.navs, fila.pantallas);
    else { MEM.set(clave, fila); if (MEM.size > 500) MEM.delete(MEM.keys().next().value); }
    n++;
  }
  if (db && Math.random() < 0.05) db.prepare(`DELETE FROM errores WHERE clave IN (SELECT clave FROM errores ORDER BY ultima DESC LIMIT -1 OFFSET ${MAX_FILAS})`).run();
  return { ok: true, n };
}

// los más frecuentes de los últimos `dias` (por cantidad), con su detalle
export function resumen({ dias = 7, n = 50 } = {}) {
  dias = Math.max(1, Math.min(365, Number(dias) || 7)); n = Math.max(1, Math.min(500, Number(n) || 50));
  const desde = Date.now() - dias * 864e5;
  const rs = db ? db.prepare('SELECT * FROM errores WHERE ultima >= ? ORDER BY cantidad DESC LIMIT ?').all(desde, n) : [...MEM.values()].filter((r) => r.ultima >= desde).sort((a, b) => b.cantidad - a.cantidad).slice(0, n);
  const total = db ? db.prepare('SELECT COUNT(*) AS c, COALESCE(SUM(cantidad),0) AS s FROM errores WHERE ultima >= ?').get(desde) : { c: rs.length, s: rs.reduce((a, r) => a + r.cantidad, 0) };
  return { dias, distintos: total.c, veces: total.s, errores: rs.map((r) => ({ mensaje: r.mensaje, archivo: r.archivo, cantidad: r.cantidad, primera: new Date(r.primera).toISOString(), ultima: new Date(r.ultima).toISOString(),
    versiones: J(r.versiones), tipos: J(r.tipos), navs: J(r.navs), pantallas: J(r.pantallas), pila: r.pila })) };
}
