// Progreso del PvP (Juan 27/12; docs/pvp-progreso.md). TODOS LOS NÚMEROS Y LA LISTA DE MEDALLAS VIVEN ACÁ (S03 los ajusta;
// el servidor —server/progreso.mjs— y las pantallas —S04— los leen de este archivo). Motor puro: sin base ni DOM.
//
// ► Para cambiar la experiencia o la tabla de niveles: XP y XP_NIVEL.
// ► Para sumar una medalla: una línea más en MEDALLAS (ver "Cómo se escribe una medalla").
// ► Para sumar una carta que hace fatality: FATALITY_EXTRA (las míticas de rey/príncipe y las legendarias ya entran solas).
import { PR_MASTERY } from './principe-cards.js';
import { RAZAS } from './medallas.js';


// ---------------------------------------------------------------- Maestría por raza (barra 1–50) ----
export const XP = {
  ganar: 100, perder: 40, abandonar: 0,   // por partida (cualquier modo online menos CPU)
  fatality: 20, remontada: 10, primeraDelDia: 10,   // extras del que gana
  remontadaDesde: 20,      // "remontada": ganó habiendo estado ≥ 20 de castillo abajo
  minTurnos: 4,            // partidas más cortas no dan experiencia ni medallas (rival que se va enseguida, etc.)
  amigoTopeDia: 5,         // con un amigo (sala privada): cuentan las primeras 5 partidas del día contra el MISMO rival (anti-granja)
};
export const NIVEL_MAX = 50;
// XP_NIVEL[n] = experiencia TOTAL para llegar al nivel n (XP_NIVEL[1] = 0). (S03 27/12, definitiva) para subir del n al n+1:
// 150 + 50·(n−1) hasta el nivel 10 y 600 + 40·(n−10) desde ahí. Con ~75 XP por partida (mitad ganadas): nivel 5 ≈ 12 partidas,
// 10 ≈ 42, 15 ≈ 87, 20 ≈ 146 (las 8 cartas de maestría en un par de semanas), 50 ≈ 780. Tabla en docs/pvp-medallas-maestria.md.
export const xpParaSubir = (n) => (n <= 10 ? 150 + 50 * (n - 1) : 600 + 40 * (n - 10));
export const XP_NIVEL = (() => { const t = [0, 0]; for (let n = 1; n < NIVEL_MAX; n++) t.push(t[n] + xpParaSubir(n)); return t; })();
export const nivelDe = (xp) => { let n = 1; while (n < NIVEL_MAX && xp >= XP_NIVEL[n + 1]) n++; return n; };
// para la barra: { nivel, xp, base (xp donde empezó el nivel), prox (xp del nivel que viene; null en el 50) }
export const barra = (xp) => { const nivel = nivelDe(xp); return { nivel, xp, base: XP_NIVEL[nivel], prox: nivel < NIVEL_MAX ? XP_NIVEL[nivel + 1] : null }; };
// experiencia de una partida. c = contexto del jugador (ver "Contexto"). escala: 1, o 0.5 si la CPU jugó casi todo por él
export function xpPartida(c) {
  const d = {};
  if (c.abandono) d.abandonar = XP.abandonar; else if (c.gano) d.ganar = XP.ganar; else d.perder = XP.perder;
  if (c.gano) { if (c.fatality) d.fatality = XP.fatality; if (c.remontada) d.remontada = XP.remontada; if (c.primeraDelDia) d.primeraDelDia = XP.primeraDelDia; }
  let total = 0; for (const k in d) total += d[k];
  if (c.escala != null && c.escala < 1) { total = Math.round(total * c.escala); d.escala = c.escala; }
  return { total, detalle: d };
}

// Medallas y fatalities: shared/medallas.js (lista única). Se re-exportan acá para el servidor y las pantallas.
export * from './medallas.js';

// Cosméticos que elige el jugador y ve el rival: campo → tipo de premio
export const COSMETICOS = { titulo: 'titulo', dorsoMaestria: 'dorso', cartel: 'cartel' };
// lo que tiene desbloqueado con sus niveles { raza: nivel } → { titulo: [ids], dorsoMaestria: [ids], cartel: [ids] }
export function cosmeticosDe(niveles) {
  const out = Object.fromEntries(Object.keys(COSMETICOS).map((k) => [k, []]));
  for (const r of RAZAS) for (const p of premiosEntre(r, 0, niveles?.[r] || 1)) for (const [k, t] of Object.entries(COSMETICOS)) if (p.tipo === t) out[k].push(...[].concat(p.id));
  return out;
}
// Trofeo de temporada colgado en el castillo (Juan 28/12): el MEJOR rango de todas sus temporadas cerradas (a igual rango, la más
// reciente), desde Caballero. Rangos: 0 escudero · 1 caballero · 2 barón · 3 conde · 4 duque · 5 rey · 6 corona. Por debajo: null.
export const TROFEO_TEMPORADA_DESDE = 1;


// ---------------------------------------------------------------- Qué da cada nivel de maestría ----
// (S03 27/12, Juan; docs/pvp-progreso.md §6) PREMIOS[raza][nivel] = [{ tipo, id }]. tipo: retrato, marco, estandarte, grito, dorso,
// emote, titulo, cartel (cartel de victoria y color del de fatality), torre (una más en tu castillo cada 10), cartas (2 de maestría en
// 5/10/15/20, ids reales de PR_MASTERY), medalla (la de maestría, bronce/plata/oro en 10/30/50). Los cosméticos son ids
// '<raza>.<tipo>.<n>': S04 dibuja cada uno y S06 nombra títulos y gritos (claves premio.<id>). Lo usan S08 (para darlos: el 'over'
// manda premios del nivel al que subiste) y S04 (para mostrarlos al subir y en la barra).
const COSM = { 2: ['retrato'], 3: ['marco'], 4: ['emote'], 6: ['estandarte'], 7: ['grito'], 8: ['titulo'], 9: ['dorso'], 12: ['retrato'],
  13: ['emote'], 14: ['marco'], 16: ['cartel'], 17: ['estandarte'], 18: ['titulo'], 19: ['grito'], 22: ['dorso'], 24: ['emote'],
  26: ['retrato'], 28: ['marco'], 32: ['estandarte'], 34: ['grito'], 36: ['titulo'], 38: ['cartel'], 42: ['dorso'], 44: ['emote'],
  46: ['marco'], 48: ['retrato'], 50: ['titulo', 'cartel', 'estandarte'] };
export const PREMIOS = Object.fromEntries(RAZAS.map((r) => {
  const t = {}, cuenta = {}, add = (n, p) => (t[n] ||= []).push(p);
  for (let n = 2; n <= NIVEL_MAX; n++) {
    for (const tipo of COSM[n] || []) { cuenta[tipo] = (cuenta[tipo] || 0) + 1; add(n, { tipo, id: `${r}.${tipo}.${cuenta[tipo]}` }); }
    if (n % 10 === 0) add(n, { tipo: 'torre', id: `${r}.torre.${n / 10}` });
    const cartas = (PR_MASTERY[r] || []).filter((x) => x.nivel === n).map((x) => x.id); if ([5, 10, 15, 20].includes(n)) add(n, { tipo: 'cartas', id: `${r}.cartas.${n}`, cartas });
    if ([10, 30, 50].includes(n)) add(n, { tipo: 'medalla', id: `maestria_${r}`, grado: n === 10 ? 1 : n === 30 ? 2 : 3 });
  }
  return [r, t];
}));
// premios al pasar de `antes` a `ahora` (los dos niveles): [{ nivel, tipo, id, ... }]
export const premiosEntre = (raza, antes, ahora) => { const out = []; for (let n = antes + 1; n <= ahora; n++) for (const p of PREMIOS[raza]?.[n] || []) out.push({ nivel: n, ...p }); return out; };
