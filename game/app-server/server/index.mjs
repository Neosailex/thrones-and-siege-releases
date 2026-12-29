import http from 'node:http';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server, matchMaker } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { AsedioRoom } from './AsedioRoom.mjs';
import * as DB from './db.mjs';
import * as FD from './fondos.mjs';
import * as HO from './hora.mjs';
import * as PA from './paises.mjs';
import * as CPU from './cpu.mjs';
import * as RT from './retratos.mjs';
import { ENG } from './version.mjs';
import * as DIARIO from './diario.mjs';
import * as NUBE from './nube.mjs';
import * as CUENTA from './cuenta.mjs';
import * as GH from './fantasmas.mjs';
import * as EQ from './equipos.mjs';
import * as ES from './estadisticas.mjs';
import { dominio } from './dominio.mjs';
import * as REP from './partidas.mjs';
import * as ERR from './errores.mjs';
import * as PG from './progreso.mjs';
import { apiCodes } from './codigos.mjs';

// Instaladores (Releases del repo público, los arma instalador.yml): Windows .exe, Mac .dmg (Apple Silicon e Intel) y
// Linux .AppImage. Se consulta a GitHub como mucho 1 vez cada 15 min; si falla o falta uno, se manda a la página de la
// última versión. /descargar?os=win|mac|mac-intel|linux (sin ?os se adivina por el navegador). (S08 11/12: por sistema)
const RELEASES = 'https://github.com/Neosailex/thrones-and-siege-releases/releases/latest';
let INST = { at: 0, so: {}, version: null };
export const SO_INST = { win: /\.exe$/i, mac: /Mac-arm64\.dmg$/i, 'mac-intel': /Mac-x64\.dmg$/i, linux: /\.AppImage$/i };
export async function instaladores() {
  if (Date.now() - INST.at < 15 * 60000) return INST;
  INST.at = Date.now();
  try { const j = await (await fetch('https://api.github.com/repos/Neosailex/thrones-and-siege-releases/releases/latest', { headers: { 'User-Agent': 'thrones-and-siege' }, signal: AbortSignal.timeout(5000) })).json();
    const so = {}; for (const [k, re] of Object.entries(SO_INST)) { const a = (j.assets || []).find((x) => re.test(x.name)); if (a) so[k] = a.browser_download_url; }
    INST = { at: INST.at, so, version: String(j.tag_name || j.name || '').replace(/^v/, '') || null };
  } catch { INST.so = INST.so || {}; }
  return INST;
}
export const soDe = (ua = '') => (/Mac OS X|Macintosh/i.test(ua) && !/iPhone|iPad/i.test(ua) ? 'mac' : /Linux|X11/i.test(ua) && !/Android/i.test(ua) ? 'linux' : 'win');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export async function startServer({ port = Number(process.env.PORT) || 2567, staticDir = path.join(ROOT, 'dist') } = {}) {
const PORT = port;
const app = express();
app.set('trust proxy', true);
// ---- sitio público (S08, 24/10): "/" = página de presentación, "/jugar/" = el juego, "/descargar" = último instalador ----
// Caché: los archivos con hash de Vite (assets/*) se guardan para siempre; todo lo demás se revalida siempre
// (no-cache + ETag por contenido), así nunca queda una versión vieja y lo que no cambió no se vuelve a bajar (304).
try { const { default: compression } = await import('compression'); app.use(compression()); } catch {} // opcional (la app de escritorio no la trae)
const SITE = path.join(ROOT, 'deploy');
const LANDING = path.join(SITE, 'landing.html');
const ETAGS = new Map(); // ruta -> [mtime, size, etag] (hash del contenido: el mismo archivo da el mismo ETag en cada deploy)
const contentTag = (file, st) => { const c = ETAGS.get(file); if (c && c[0] === st.mtimeMs && c[1] === st.size) return c[2];
  const t = '"' + crypto.createHash('sha1').update(fs.readFileSync(file)).digest('base64url').slice(0, 22) + '"'; ETAGS.set(file, [st.mtimeMs, st.size, t]); return t; };
const cacheHeaders = (r, file, st) => {
  if (/[\\/]assets[\\/][^\\/]+-[A-Za-z0-9_-]{8}\.\w+$/.test(file)) r.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  else { r.setHeader('Cache-Control', 'no-cache'); r.setHeader('ETag', contentTag(file, st)); }
};
const serve = (dir) => express.static(dir, { lastModified: false, setHeaders: cacheHeaders });
const DOM = dominio(app, ENG); // (S08 11/12) las páginas van a https://thronesandsiege.com cuando el dominio ya anda (dominio.mjs)
// la app de escritorio (origen app://) y otros sitios leen el ranking y los jugadores online
app.use(['/api', '/stats'], (q, r, next) => { r.setHeader('Access-Control-Allow-Origin', '*'); if (q.method === 'OPTIONS') { r.setHeader('Access-Control-Allow-Methods', 'GET, POST'); r.setHeader('Access-Control-Allow-Headers', 'content-type'); return r.sendStatus(204); } next(); });
app.use('/api', apiCodes); // errores con código para cada idioma ({ error, err }) — codigos.mjs
app.use('/api/nube', express.json({ limit: '900kb' })); // progreso en la nube: el guardado completo puede pesar
app.use('/api/estad', express.json({ limit: '64kb' })); // (S08 11/12) estadísticas: hasta 40 partidas juntas
app.use('/api/partidas', express.json({ limit: '128kb' })); // (S08 13/12) repeticiones: una partida pesa unos pocos KB (tope 96 KB)
app.use('/api/errores', express.json({ limit: '32kb' })); // (S08 22/12) errores del juego: hasta 10 juntos con su pila recortada
app.use('/api', express.json({ limit: '4kb' }));
app.get('/', (q, r, next) => { if (q.query.server || process.env.NO_LANDING) return next(); r.setHeader('Cache-Control', 'no-cache'); r.sendFile(LANDING, (e) => e && next()); });
app.get('/ranking', (_q, r) => { r.setHeader('Cache-Control', 'no-cache'); r.sendFile(path.join(SITE, 'ranking.html')); }); // ranking y perfiles en la web (?p=<id público>)
app.use('/sitio', serve(path.join(SITE, 'sitio'))); // imágenes y estilos de la página de presentación (S04)
app.use('/jugar', serve(staticDir));
app.get('/descargar', async (q, r) => { const so = SO_INST[q.query.os] ? q.query.os : soDe(q.get('user-agent')); r.redirect(302, (await instaladores()).so[so] || RELEASES); });
// qué descargar en la portada (S08 11/12): con STEAM_URL (fly.toml) el botón grande pasa a "Descargar en Steam"
app.get('/api/descargas', async (_q, r) => { const I = await instaladores(); r.setHeader('Cache-Control', 'no-cache'); r.json({ steam: process.env.STEAM_URL || null, version: I.version, so: Object.fromEntries(Object.keys(SO_INST).map((k) => [k, !!I.so[k]])) }); });
app.use(serve(staticDir));
app.get('/health', (_q, r) => r.send('ok'));
app.get('/version', (_q, r) => { r.setHeader('Access-Control-Allow-Origin', '*'); r.json({ eng: ENG }); }); // huella del motor (ver version.mjs)
app.get('/api/leaderboard', (_q, r) => r.json(DB.leaderboard(20))); // compatibilidad: top 20 de la temporada actual
// ranking con temporadas (S08, 25/10): ?season=AAAA-MM | all (histórico), ?limit=1..100
// ?region=latam|europa|… o ?pais=AR filtran (Mi región / Mi país, 17/11); sin nada, global
app.get('/api/ranking', (q, r) => {
  const pais = String(q.query.pais || '').toUpperCase(), reg = String(q.query.region || '');
  const paises = PA.esPais(pais) ? [pais] : PA.paisesDe(reg);
  r.json({ ...DB.ranking(q.query.season ? String(q.query.season) : null, q.query.limit, paises), filtro: PA.esPais(pais) ? { pais } : paises ? { region: reg } : null });
});
app.get('/api/paises', (_q, r) => r.json({ regiones: PA.REGIONES }));
// progreso en la nube y vinculación (S08, 09/11; API en docs/sesiones/S08 "Progreso en la nube")
const nubeAns = (r, x) => r.status(x.ok ? 200 : x.error === 'identidad' ? 401 : x.error === 'demasiados' ? 429 : x.error === 'muy grande' ? 413 : 400).json(x);
const reqIp = (q) => q.get('fly-client-ip') || q.ip || q.socket?.remoteAddress || '?';
app.post('/api/nube/bajar', (q, r) => nubeAns(r, NUBE.bajar(q.body || {})));
app.post('/api/nube/subir', (q, r) => nubeAns(r, NUBE.subir(q.body || {})));
app.post('/api/nube/codigo', (q, r) => nubeAns(r, NUBE.crearCodigo(q.body || {})));
app.post('/api/nube/vincular', (q, r) => nubeAns(r, NUBE.vincular(q.body || {}, reqIp(q))));
// cuentas (S08, 09/11; Google primero; API en docs/sesiones/S08 "Cuentas")
const ctaAns = (r, x) => r.status(x.ok ? 200 : x.error === 'identidad' ? 401 : x.error === 'apagado' ? 503 : 400).json(x);
app.get('/api/cuenta/config', (_q, r) => r.json(CUENTA.config()));
app.post('/api/cuenta/estado', (q, r) => ctaAns(r, CUENTA.estado(q.body || {})));
app.post('/api/cuenta/google', async (q, r) => { const b = q.body || {}; const v = await CUENTA.verifyGoogle(b.credential); ctaAns(r, v.ok ? CUENTA.unir(v, b) : v); });
app.post('/api/cuenta/navegador/iniciar', (q, r) => ctaAns(r, CUENTA.sesionIniciar(q.body || {})));
app.post('/api/cuenta/navegador/google', async (q, r) => ctaAns(r, await CUENTA.sesionGoogle(q.body || {})));
app.post('/api/cuenta/navegador/estado', (q, r) => ctaAns(r, CUENTA.sesionEstado(q.body || {})));
app.post('/api/cuenta/desconectar', (q, r) => ctaAns(r, CUENTA.desconectar(q.body || {})));
// (S08 13/12) repeticiones en el servidor (partidas.mjs; formato docs/repeticiones.md)
const BASE = (q) => (process.env.DOMINIO ? 'https://' + process.env.DOMINIO : `${q.protocol}://${q.get('host')}`);
const paAns = (r, x) => r.status(x?.error ? (x.error === 'identidad' ? 403 : 400) : 200).json(x);
app.post('/api/partidas/subir', (q, r) => { const x = REP.subir(q.body || {}); paAns(r, x.ok ? { ...x, url: `${BASE(q)}/partida/${x.id}` } : x); });
app.post('/api/partidas/mias', (q, r) => paAns(r, REP.mias(q.body || {})));
app.post('/api/partidas/estado', (q, r) => { const x = REP.estado(q.body || {}); paAns(r, x.ok ? { ...x, url: `${BASE(q)}/partida/${x.id}` } : x); });
app.post('/api/partidas/privada', (q, r) => paAns(r, REP.privada(q.body || {})));
app.post('/api/partidas/compartir', (q, r) => { const x = REP.compartir(q.body || {}); paAns(r, x.ok ? { ...x, url: `${BASE(q)}/partida/${x.id}` } : x); });
app.get('/api/partidas/jugador/:pub', (q, r) => r.json(REP.deJugador(q.params.pub)));
app.get('/api/partida/:id', (q, r) => { const p = REP.obtener(q.params.id); p ? r.json(p) : r.status(404).json({ error: 'no existe' }); });
app.post('/api/partida/:id', (q, r) => { const p = REP.obtener(q.params.id, q.body || {}); p ? r.json(p) : r.status(404).json({ error: 'no existe' }); }); // las propias (también privadas)
app.get('/partida/:id', (q, r) => { r.setHeader('Cache-Control', 'no-cache'); r.type('html').send(REP.pagina(q.params.id, BASE(q))); });
app.get('/partida/:id/imagen.png', async (q, r) => { const b = await REP.imagen(q.params.id); if (!b) return r.redirect(302, '/sitio/og.jpg'); r.setHeader('Cache-Control', 'public, max-age=86400'); r.type('png').send(b); });
app.post('/api/cuenta/borrar', (q, r) => ctaAns(r, CUENTA.borrar(q.body || {})));
app.get('/privacidad', (_q, r) => { r.setHeader('Cache-Control', 'no-cache'); r.sendFile(path.join(SITE, 'privacidad.html')); }); // política de privacidad pública (la pide Google para "Entrar con Google")
app.get('/cuenta', (_q, r) => { r.setHeader('Cache-Control', 'no-cache'); r.sendFile(path.join(SITE, 'cuenta.html')); }); // entrar con Google desde la app
// desafío diario de campaña (S08, 25/10; API en docs/sesiones/S08 "Desafío diario")
const answer = (r, x) => r.status(x.ok || !x.error ? 200 : x.error === 'ya jugaste' ? 409 : x.error === 'identidad' ? 401 : 400).json(x);
app.get('/api/diario', (q, r) => r.json(DIARIO.ranking(q.query.dia ? String(q.query.dia) : null, q.query.limit)));
app.get('/api/diario/hoy', (_q, r) => { const i = DIARIO.dayInfo(); r.json({ ...i, maxFloor: DIARIO.MAX_FLOOR, winMinFloor: DIARIO.WIN_MIN_FLOOR, rules: DIARIO.RULES }); });
app.post('/api/diario/empezar', (q, r) => answer(r, DIARIO.start(q.body || {})));
app.post('/api/diario/yo', (q, r) => answer(r, DIARIO.mine(q.body || {})));
app.post('/api/diario/resultado', (q, r) => answer(r, DIARIO.finish(q.body || {})));
app.get('/diario', (_q, r) => { r.setHeader('Cache-Control', 'no-cache'); r.sendFile(path.join(SITE, 'diario.html')); }); // ranking del día en la web
// reportar jugador (S08, 25/10): { pid, ptoken, target (id público), reason, note }
app.post('/api/report', (q, r) => { const x = DB.report(q.body || {}); r.status(x.ok ? 200 : 400).json(x); });
// revisión de reportes: solo con la clave ADMIN_KEY (en Fly: fly secrets set ADMIN_KEY=...). Sin clave cargada, apagado.
const adminOk = (k) => !!process.env.ADMIN_KEY && typeof k === 'string' && k.length === process.env.ADMIN_KEY.length && crypto.timingSafeEqual(Buffer.from(k), Buffer.from(process.env.ADMIN_KEY));
app.get('/api/admin/reports', (q, r) => (adminOk(q.query.key) ? r.json(DB.pendingReports()) : r.sendStatus(403)));
app.post('/api/admin/action', (q, r) => (adminOk(q.body?.key) ? r.json(DB.adminAction(q.body.target, q.body.action)) : r.sendStatus(403)));
// (S02 22/11) equipos con problemas (imágenes que no cargan, menos de 20 FPS): reporte corto sin datos personales (equipos.mjs)
// (S08 22/12) errores del juego que llegan solos (errores.mjs; cliente game/errores.js). Sin datos personales; resumen con ADMIN_KEY
app.post('/api/errores', (q, r) => { const x = ERR.guardar(q.body || {}, q.headers['user-agent'], q.headers['fly-client-ip'] || q.ip); r.status(x.ok ? 200 : x.error === 'muchos' ? 429 : 400).json(x); });
app.get('/api/errores/resumen', (q, r) => (adminOk(q.query.key) ? r.json(ERR.resumen({ dias: q.query.dias, n: q.query.n })) : r.sendStatus(403)));
app.post('/api/equipo', (q, r) => { const x = EQ.guardar(q.body || {}, q.headers['user-agent']); r.status(x.ok ? 200 : 400).json(x); });
// (S08 11/12) estadísticas de juego: resumen de cada partida (estadisticas.mjs); se apagan en Ajustes. Página para Juan con ADMIN_KEY
app.post('/api/estad', (q, r) => { const x = ES.guardar(q.body || {}); r.status(x.ok ? 200 : 400).json(x); });
app.get('/api/admin/estadisticas', (q, r) => (adminOk(q.query.key) ? r.json(ES.resumen(q.query.dias)) : r.sendStatus(403)));
app.get('/estadisticas', (q, r) => { if (!adminOk(q.query.key)) return r.sendStatus(403); r.setHeader('Cache-Control', 'no-store'); r.type('html').send(ES.pagina(ES.resumen(q.query.dias), q.query.key)); });
app.get('/api/admin/equipos', (q, r) => (adminOk(q.query.key) ? r.json(EQ.listar(q.query.limit)) : r.sendStatus(403)));
app.get('/equipos', (q, r) => { if (!adminOk(q.query.key)) return r.sendStatus(403); r.setHeader('Cache-Control', 'no-store'); r.type('html').send(EQ.pagina(EQ.listar(q.query.limit))); });
app.get('/api/profile/:id', (q, r) => { const p = DB.profile(q.params.id); p ? r.json(p) : r.status(q.query.soft ? 200 : 404).json({ error: 'sin partidas' }); }); // soft: sin 404 en la consola del cliente
app.get('/stats', async (_q, r) => {
  const rooms = await matchMaker.query({}); // públicas ('asedio') y privadas con código ('amigos')
  // partidas: contra persona / fantasma / bot y cuánto se espera rival (últimas 24 h y 7 días, S08 14/11)
  r.json({ online: rooms.reduce((a, x) => a + x.clients, 0), waiting: rooms.filter((x) => x.name === 'asedio' && x.clients === 1 && !x.locked).length, partidas: GH.statsSummary() });
});
// Emparejamiento que se abre (S08 14/11): ¿hay alguien esperando en este rango de rating? El cliente arranca en ±100,
// pasa a ±250 a los 10 s y a cualquiera a los 20 s. Con ?sala=<la suya> solo da salas que esperan desde ANTES que la suya
// (así, si dos se encuentran, se mueve uno solo). Devuelve también cuántos hay conectados.
// Sets de fondo del perfil (16/11): ver fondos.mjs
const conId = (fn) => (q, r) => { const b = q.body || {}, me = DB.auth(b.pid, b.ptoken, null); if (!me) return r.status(403).json({ error: 'identidad', err: 'auth.identity' }); const out = fn(me.id, b); r.status(out?.error ? 400 : 200).json(out?.error ? out : { ok: true, ...out }); };
app.post('/api/fondos', conId((id) => FD.estado(id)));
app.post('/api/fondos/desbloquear', conId((id, b) => FD.desbloquear(id, b.sets)));
app.post('/api/fondos/elegir', conId((id, b) => FD.elegir(id, String(b.fondo || ''))));
// Retratos desbloqueables (27/11): estado del jugador; la campaña avisa los 2 y 3 (el 4 lo da el contador de victorias)
app.post('/api/retratos', conId((id) => ({ ...RT.estado(id), maestria: PG.niveles(id) })));   // (27/12) + nivel de maestría de cada raza (cartas de maestría)
// (S08 27/12) progreso del PvP (progreso.mjs; docs/pvp-progreso.md): el propio, elegir las 3 destacadas, el medallero de otro
// (tocando su retrato en la partida: ?raza= la raza con que juega) y un trofeo de fatality con su clip
app.post('/api/progreso', conId((id) => PG.propio(id)));
app.post('/api/progreso/destacadas', conId((id, b) => PG.destacar(id, b.ids)));
app.post('/api/progreso/cosmeticos', conId((id, b) => PG.elegirCosmeticos(id, b)));   // título, dorso de maestría y cartel (los ve el rival)
app.get('/api/medallero/:pub', (q, r) => { const o = PG.publico(q.params.pub, String(q.query.raza || '')); r.status(o.error && !q.query.soft ? 404 : 200).json(o); });
app.get('/api/trofeo/:id', (q, r) => { const t = PG.trofeo(q.params.id); t ? r.json(t) : r.status(404).json({ error: 'trofeo' }); });
app.post('/api/retratos/desbloquear', conId((id, b) => RT.desbloquearCampana(id, b.ids)));
app.post('/api/cpu/novedades', conId((id) => ({ informes: CPU.novedades(id) }))); // (18/11) cómo le fue a la CPU mientras no estabas
app.post('/api/pais', conId((id, b) => { const c = String(b.pais || '').toUpperCase(); return PA.esPais(c) ? { ...DB.setPais(id, c), region: PA.regionDe(c) } : { error: 'país', err: 'pais.invalid' }; }));
// Hora del asedio (17/11): cuándo es y, con identidad, cuánto llevás
app.get('/api/hora', (q, r) => r.json({ ok: true, ...HO.ventana(), meta: HO.META, jugando: HO.jugaronEsta() }));
app.post('/api/hora', conId((id) => ({ ...HO.progreso(id), jugando: HO.jugaronEsta(), premios: HO.premios(id).map((x) => x.item) })));
// Lo que hizo tu fantasma mientras no estabas (una sola vez: queda marcado como visto)
app.post('/api/fantasma/novedades', (q, r) => {
  const b = q.body || {}, me = DB.auth(b.pid, b.ptoken, null);
  if (!me) return r.status(403).json({ error: 'identidad', err: 'auth.identity' });
  r.json({ ok: true, novedades: GH.ghostNews(me.id) });
});
app.get('/api/buscar', async (q, r) => {
  const rating = Number(q.query.rating) || 1000, range = Math.max(0, Number(q.query.range) || 100), mine = String(q.query.sala || '');
  const all = await matchMaker.query({}), online = all.reduce((a, x) => a + x.clients, 0);
  const myRoom = all.find((x) => x.roomId === mine), mySince = myRoom?.metadata?.since ?? Infinity;
  const c = all.filter((x) => x.name === 'asedio' && !x.locked && x.clients === 1 && x.roomId !== mine && x.metadata?.rating != null
    && Math.abs(x.metadata.rating - rating) <= range && (x.metadata.since ?? 0) < mySince).sort((a, b) => (a.metadata.since ?? 0) - (b.metadata.since ?? 0));
  r.json({ roomId: c[0]?.roomId || null, online });
});

const httpServer = http.createServer(app);
const gameServer = new Server({ transport: new WebSocketTransport({ server: httpServer }) });
// joinOrCreate + maxClients 2 = emparejamiento automático: el primero espera, el segundo completa la sala.
gameServer.define('asedio', AsedioRoom);
// Sala privada con amigos: create('amigos') devuelve un código de 5 letras (room.roomId); el otro entra con joinById(código).
gameServer.define('amigos', AsedioRoom, { priv: true });
await gameServer.listen(PORT);
console.log(`Asedio online en http://localhost:${PORT}`);
// backup diario del ranking (se guardan los últimos 7)
try { const dbf = process.env.DB_FILE || path.resolve('data/asedio.db'); const dir = path.join(path.dirname(dbf), 'backups');
  const backup = () => { try { if (!fs.existsSync(dbf)) return; fs.mkdirSync(dir, { recursive: true }); const name = path.join(dir, `asedio-${new Date().toISOString().slice(0, 10)}.db`); fs.copyFileSync(dbf, name); const old = fs.readdirSync(dir).filter((f) => f.endsWith('.db')).sort().slice(0, -7); for (const f of old) fs.unlinkSync(path.join(dir, f)); } catch (e) { console.error('backup', e.message); } };
  setTimeout(backup, 60000); setInterval(backup, 24 * 3600 * 1000); } catch {}
return { port: PORT, stop: () => gameServer.gracefullyShutdown(false) };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await startServer();
