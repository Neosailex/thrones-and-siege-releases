// Repeticiones de partidas (S02, Juan 13/12). Motor puro: lo usan el cliente (grabar y reproducir), el servidor online
// (grabar) y las herramientas (tools/tests/replay_sim.mjs). Formato documentado en docs/repeticiones.md.
//
// Una partida grabada es { v, ini, acts }:
//  - ini: lo que necesita newGame para arrancar IGUAL: { seed, args } (args = lo que se le pasó a newGame menos rnd)
//  - acts: las acciones del motor en orden, tal como las anotó engine.js (REC): [['chooseSleeve', 1, 184], ['play', 2, null], …]
// Con la misma semilla, los mismos args y las mismas acciones, el motor da exactamente la misma partida (mazos mezclados,
// robos, monedas, máquinas de gnomo…): todo el azar del motor sale de g._rnd. La IA no hace falta: sus decisiones ya están
// anotadas como acciones (y además juega con su propio azar con semilla, azarIA).
import * as E from './engine.js';

export const FORMATO = 1;

// Generador con semilla (mulberry32): rápido, 32 bits, igual en todos los navegadores y en Node
export function azar(seed) {
  let a = seed >>> 0;
  return function () { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const nuevaSemilla = () => (Math.floor(Math.random() * 4294967296) >>> 0) || 1;
export const azarIA = (seed) => azar((seed ^ 0x9e3779b9) >>> 0);   // la IA de la CPU: su propio azar, también con semilla

// Arranca una partida grabada: newGame con la semilla, y g._rep empieza a anotar. Devuelve g (con g._ini para guardar).
export function nuevaGrabada(args, seed = nuevaSemilla()) {
  const limpio = JSON.parse(JSON.stringify(args || {}));
  const g = E.newGame({ ...limpio, rnd: azar(seed) });
  g._ini = { seed, args: limpio }; g._rep = [];
  return g;
}
// lo que se guarda (y se manda): sin referencias al estado vivo
export const grabacion = (g) => (g?._ini && g._rep ? { v: FORMATO, ini: g._ini, acts: g._rep.map((a) => a.slice()) } : null);

// Rearma la partida hasta la acción n (por defecto, todas). Devuelve { g, eventos } (eventos[i] = lo que devolvió la acción i).
// paso(g, i, ev) se llama después de cada acción (el reproductor anima con eso).
export function reproducir(rep, n = Infinity, paso = null) {
  const g = E.newGame({ ...JSON.parse(JSON.stringify(rep.ini.args)), rnd: azar(rep.ini.seed) });
  const eventos = []; const hasta = Math.min(n, rep.acts.length);
  for (let i = 0; i < hasta; i++) { const ev = aplicar(g, rep.acts[i]); eventos.push(ev); paso?.(g, i, ev); }
  return { g, eventos };
}
export function aplicar(g, [nombre, ...args]) {
  const f = E.ACCIONES[nombre]; if (!f) throw new Error('acción desconocida en la repetición: ' + nombre);
  return f(g, ...JSON.parse(JSON.stringify(args)));
}
// huella del estado (para comparar que dos partidas salieron iguales)
export function huella(g) {
  const p = g.players.map((q) => [q.castle, q.wall, q.builder, q.brick, q.recruit, q.weapon, q.mage, q.crystal, q.favor, q.hand.join('.'), q.deck.join('.'), q.used.length, q.sleeve, q.kingCharge]);
  return JSON.stringify([g.winner, g.turn, g.turnNo, p]);
}
