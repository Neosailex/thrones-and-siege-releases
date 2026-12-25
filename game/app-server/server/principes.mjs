// Príncipes en el balcón (S08 24/12; docs/principes-pvp.md). El cliente pide al entrar a la sala jugar con el príncipe de su raza
// (option `principe`); el SERVIDOR decide: solo si tiene PRINCIPE_META victorias con esa raza (tabla victorias_raza, las mismas
// que dan el retrato 4). Si no, juega con el rey aunque el cliente diga otra cosa.
//   - En Fly (online, ranked y "jugar con un amigo" por código): se mira la base propia.
//   - Servidor embebido en la app ("jugar con un amigo" en LAN/UPnP): esa base no tiene las victorias de nadie, así que le pregunta
//     a Fly con la misma identidad del jugador (POST /api/retratos). Sin internet o si Fly no contesta en 3 s: el rey.
import { principeValido } from '../shared/principes.js';
import * as RT from './retratos.mjs';

export const EMBEBIDO = !!process.versions?.electron || process.env.ASEDIO_EMBEBIDO === '1';
const REMOTO = process.env.ASEDIO_REMOTO || 'https://thrones-and-siege.fly.dev';
const CACHE = new Map(); // pid → [ts, victorias] (5 min): la revancha y la reconexión no vuelven a preguntar

async function victoriasRemotas(pid, ptoken) {
  const c = CACHE.get(pid); if (c && Date.now() - c[0] < 300e3) return c[1];
  try {
    const r = await fetch(REMOTO + '/api/retratos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pid, ptoken }), signal: AbortSignal.timeout(3000) });
    const j = r.ok ? await r.json() : null, v = j?.victorias && typeof j.victorias === 'object' ? j.victorias : null;
    if (v) { CACHE.set(pid, [Date.now(), v]); if (CACHE.size > 500) CACHE.delete(CACHE.keys().next().value); }
    return v;
  } catch { return null; }
}
// Lo que hay que esperar antes de validar (solo en la app y si pidió príncipe); en Fly no espera nada.
export const prepararRemoto = async (o) => (EMBEBIDO && o?.principe && o.pid && o.ptoken ? victoriasRemotas(String(o.pid), String(o.ptoken)) : null);
// El príncipe con el que juega este asiento (nombre) o null = el rey. `remotas`: lo que devolvió prepararRemoto.
export function validar(pid, race, pedido, remotas = null) {
  if (!pedido || !pid) return null;
  const n = EMBEBIDO ? Number(remotas?.[race]) || 0 : RT.victoriasDe(pid, race);
  return principeValido(race, pedido, n);
}
