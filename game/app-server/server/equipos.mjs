// Reportes de equipos con problemas (S02 con S08, Juan 22/11): si a un jugador no le cargan las imágenes o el juego anda
// por debajo de 20 FPS sostenido, el cliente (client/src/game/reporte.js) manda un reporte corto. SIN datos personales:
// no se guarda IP, id de jugador ni nombre; solo el equipo (modelo y navegador sacados del user agent), memoria que dice
// el navegador, textura máxima de WebGL, placa de video, calidad, versión y qué falló.
// Ver: GET /equipos?key=ADMIN_KEY (página) o /api/admin/equipos?key=ADMIN_KEY (JSON). En Fly: fly secrets set ADMIN_KEY=...
import * as DB from './db.mjs';

const db = DB.rawDb();
if (db) db.exec(`CREATE TABLE IF NOT EXISTS equipos (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, tipo TEXT NOT NULL,
  modelo TEXT, nav TEXT, so TEXT, mem REAL, nucleos INTEGER, tex INTEGER, gpu TEXT, pantalla TEXT, calidad TEXT, paquete TEXT,
  fps REAL, version TEXT, detalle TEXT);
  CREATE INDEX IF NOT EXISTS equipos_ts ON equipos (ts);`);
const MEM = [];   // sin SQLite (app de escritorio hosteando): en memoria
const TIPOS = new Set(['imagenes', 'fps', 'memoria', 'webgl']);
const txt = (v, n) => String(v ?? '').replace(/[\u0000-\u001f<>"`]/g, '').slice(0, n);
const num = (v, a, b) => { if (v == null || v === '') return null; const x = Number(v); return Number.isFinite(x) ? Math.max(a, Math.min(b, x)) : null; };

// modelo / navegador / sistema desde el user agent (Android trae el modelo: "…; 25078RA3EL Build/…")
export function delUA(ua = '') {
  ua = String(ua).slice(0, 400);
  // "(Linux; Android 15; 25078RA3EL Build/AP3A…; wv)": el modelo es la parte después de "Android N" (Chrome nuevo lo esconde: "K")
  const par = (ua.match(/\(([^)]*)\)/) || [])[1] || '', seg = par.split(';').map((x) => x.trim()), ia = seg.findIndex((x) => /^Android/.test(x));
  const and = ia >= 0 ? [null, (seg[ia].match(/[\d.]+/) || [''])[0], (seg[ia + 1] || '').replace(/\s*Build\/.*$/, '')] : null;
  const so = /Android/.test(ua) ? 'Android ' + (and?.[1] || '') : /iPhone|iPad/.test(ua) ? 'iOS ' + ((ua.match(/OS (\d+[_\d]*)/) || [])[1] || '').replace(/_/g, '.') : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '?';
  const modelo = and?.[2] && !/^(K|wv)$/.test(and[2].trim()) ? and[2].trim() : /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : '';
  const nav = (ua.match(/(Electron|EdgA?|SamsungBrowser|OPR|Firefox|CriOS|FxiOS|Chrome|Version)\/([\d]+)/) || []).slice(1, 3).join(' ').replace(/^Version/, 'Safari');
  return { modelo: txt(modelo, 40), nav: txt(nav, 30), so: txt(so, 30) };
}

// límite: 300 reportes por hora en total (si alguien lo llena a mano, se cortan; no se guarda quién)
let VENT = { t: 0, n: 0 };
export function guardar(b = {}, ua = '') {   // b.modelo: el que da el navegador (Client Hints), si el user agent lo esconde
  const tipo = String(b.tipo || ''); if (!TIPOS.has(tipo)) return { ok: false, error: 'tipo' };
  const now = Date.now(); if (now - VENT.t > 3600e3) VENT = { t: now, n: 0 }; if (++VENT.n > 300) return { ok: false, error: 'muchos' };
  const u = delUA(ua); if (!u.modelo && b.modelo) u.modelo = txt(b.modelo, 40);
  const r = { ts: now, tipo, ...u, mem: num(b.mem, 0, 64), nucleos: num(b.nucleos, 0, 256), tex: num(b.tex, 0, 65536), gpu: txt(b.gpu, 80),
    pantalla: txt(b.pantalla, 20), calidad: txt(b.calidad, 10), paquete: txt(b.paquete, 10), fps: num(b.fps, 0, 500), version: txt(b.version, 20), detalle: txt(b.detalle, 300) };
  if (!db) { MEM.push(r); if (MEM.length > 500) MEM.shift(); return { ok: true }; }
  db.prepare(`INSERT INTO equipos (ts,tipo,modelo,nav,so,mem,nucleos,tex,gpu,pantalla,calidad,paquete,fps,version,detalle) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(r.ts, r.tipo, r.modelo, r.nav, r.so, r.mem, r.nucleos, r.tex, r.gpu, r.pantalla, r.calidad, r.paquete, r.fps, r.version, r.detalle);
  db.prepare('DELETE FROM equipos WHERE ts < ?').run(now - 90 * 864e5);   // se guardan 90 días
  return { ok: true };
}
export function listar(limit = 300) {
  const n = Math.max(1, Math.min(2000, Number(limit) || 300));
  return db ? db.prepare('SELECT * FROM equipos ORDER BY ts DESC LIMIT ?').all(n) : MEM.slice(-n).reverse();
}
// página simple para Juan
export function pagina(rows) {
  const e = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const f = (t) => new Date(t).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' });
  const tr = rows.map((r) => `<tr><td>${f(r.ts)}</td><td>${e(r.tipo)}</td><td>${e(r.modelo)}</td><td>${e(r.so)}</td><td>${e(r.nav)}</td><td>${r.mem ?? ''}</td><td>${r.nucleos ?? ''}</td><td>${r.tex ?? ''}</td><td>${e(r.gpu)}</td><td>${e(r.pantalla)}</td><td>${e(r.calidad)}</td><td>${e(r.paquete)}</td><td>${r.fps ?? ''}</td><td>${e(r.version)}</td><td>${e(r.detalle)}</td></tr>`).join('');
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Equipos con problemas</title>
<style>body{font:14px sans-serif;background:#15110d;color:#eee;margin:16px}table{border-collapse:collapse;font-size:12px}td,th{border:1px solid #444;padding:3px 6px;text-align:start;vertical-align:top}th{background:#2a2118;position:sticky;top:0}tr:nth-child(even){background:#1d1812}</style>
<h1>Equipos con problemas</h1><p>${rows.length} reportes (los últimos 90 días, sin datos personales). Tipos: imagenes = no cargaron imágenes · fps = menos de 20 FPS sostenido · memoria / webgl.</p>
<table><tr><th>Cuándo</th><th>Tipo</th><th>Modelo</th><th>Sistema</th><th>Navegador</th><th>Memoria GB</th><th>Núcleos</th><th>Textura máx.</th><th>Placa de video</th><th>Pantalla</th><th>Calidad</th><th>Paquete</th><th>FPS</th><th>Versión</th><th>Detalle</th></tr>${tr}</table>`;
}
