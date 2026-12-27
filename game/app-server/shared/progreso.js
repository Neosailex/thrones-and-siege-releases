// Progreso del PvP (Juan 27/12; docs/pvp-progreso.md). TODOS LOS NÚMEROS Y LA LISTA DE MEDALLAS VIVEN ACÁ (S03 los ajusta;
// el servidor —server/progreso.mjs— y las pantallas —S04— los leen de este archivo). Motor puro: sin base ni DOM.
//
// ► Para cambiar la experiencia o la tabla de niveles: XP y XP_NIVEL.
// ► Para sumar una medalla: una línea más en MEDALLAS (ver "Cómo se escribe una medalla").
// ► Para sumar una carta que hace fatality: FATALITY_EXTRA (las míticas de rey/príncipe y las legendarias ya entran solas).
import { LEGENDARY, MYTHIC, PRINCE_MYTHIC } from './races.js';
import { PRINCIPE_META } from './principes.js';

export const RAZAS = ['humano', 'enano', 'elfo', 'drow', 'gnomo', 'orco'];

// ---------------------------------------------------------------- Maestría por raza (barra 1–50) ----
export const XP = {
  ganar: 100, perder: 40, abandonar: 0,   // por partida (cualquier modo online menos CPU)
  fatality: 20, remontada: 10, primeraDelDia: 10,   // extras del que gana
  remontadaDesde: 20,      // "remontada": ganó habiendo estado ≥ 20 de castillo abajo
  minTurnos: 4,            // partidas más cortas no dan experiencia ni medallas (rival que se va enseguida, etc.)
  amigoTopeDia: 5,         // con un amigo (sala privada): cuentan las primeras 5 partidas del día contra el MISMO rival (anti-granja)
};
export const NIVEL_MAX = 50;
// XP_NIVEL[n] = experiencia TOTAL para llegar al nivel n (XP_NIVEL[1] = 0). Provisoria hasta que S03 pase la suya: los primeros
// niveles cada 2–3 partidas, después más lento (para subir del n al n+1: 200 + 40·(n−1)). S03: reemplazar por un arreglo fijo si querés.
export const XP_NIVEL = (() => { const t = [0, 0]; for (let n = 1; n < NIVEL_MAX; n++) t.push(t[n] + 200 + 40 * (n - 1)); return t; })();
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

// ---------------------------------------------------------------- Fatalities ----
// La carta que deja el castillo rival en 0: mítica de rey (180–185), mítica de príncipe, legendaria, o una de FATALITY_EXTRA.
// tipo → cartel: 'real' ¡VICTORIA REAL! · 'draconica' ¡VICTORIA DRACÓNICA! · 'aplastante' ¡VICTORIA APLASTANTE! · 'legendaria' (las demás)
export const FATALITY_EXTRA = { 46: 'draconica', 48: 'aplastante' };   // Dragón, Gólem
export const fatalityTipo = (card) => (MYTHIC.has(card) || PRINCE_MYTHIC.has(card) ? 'real' : FATALITY_EXTRA[card] || (LEGENDARY.has(card) ? 'legendaria' : null));
export const FATALITY_CARTAS = [...MYTHIC, ...PRINCE_MYTHIC, ...LEGENDARY, ...Object.keys(FATALITY_EXTRA).map(Number)];
export const TROFEO_TRAMO = 6;        // el "tramo final" de la repetición: las últimas 6 acciones (el clip arranca ahí)
export const TROFEOS_CON_CLIP = 100;  // por jugador: los 100 más nuevos guardan el clip; los más viejos, solo rival/fecha/carta

// ---------------------------------------------------------------- Medallas ----
// Contexto (c) que arma el servidor para CADA jugador al terminar la partida:
//   gano, abandono (se fue él), turnos, raza, rivalRaza, modo ('ranked' | 'amigos'), rivalTipo ('persona' | 'fantasma' | 'bot'),
//   fatality (id de la carta o null), fatalityTipo, castilloFin, castilloMin (lo más bajo que estuvo), desventajaMax (lo más
//   abajo que estuvo respecto del rival), remontada, muroSubio (alguna vez subió su muro), rivalCastilloFin,
//   jugadas { idCarta: veces } y cartasJugadas (total), nivel (maestría de la raza, ya con esta partida),
//   racha (victorias seguidas), dias (días seguidos jugando), victoriasRaza (las del príncipe),
//   rival { yo, el, rachaYo } (historial contra ESTE rival, solo persona; ya con esta partida), fatalitiesCartas (cuántas cartas distintas).
//
// Cómo se escribe una medalla:
//   { id, grupo, suma: (c) => número }   se ACUMULA en un contador propio; se gana al llegar a cada meta de `metas` (default [1])
//   { id, grupo, valor: (c) => número }  NO acumula: se gana cuando el valor de esa partida llega a la meta (rachas, niveles)
//   metas: [10, 100, 1000] → niveles 1 (bronce), 2 (plata), 3 (oro). Una sola meta = medalla única.
//   raza: 'enano' → solo cuenta jugando con esa raza (y `porRaza: true` hace una medalla igual para cada una de las 6).
// Los textos (nombre y descripción) van en los idiomas (S06) con la clave medalla.<id>.
export const jug = (c, ...ids) => ids.reduce((n, id) => n + (c.jugadas?.[id] || 0), 0);
export const MEDALLAS = [
  // Volumen (bronce / plata / oro)
  { id: 'victorias', grupo: 'volumen', metas: [10, 100, 1000], suma: (c) => (c.gano ? 1 : 0) },
  { id: 'castillos', grupo: 'volumen', metas: [10, 100, 1000], suma: (c) => (c.gano && c.rivalCastilloFin <= 0 ? 1 : 0) },   // castillos destruidos
  { id: 'cartas', grupo: 'volumen', metas: [500, 5000, 50000], suma: (c) => c.cartasJugadas || 0 },
  { id: 'partidas', grupo: 'volumen', metas: [25, 250, 2500], suma: () => 1 },
  // Hazañas
  { id: 'al_limite', grupo: 'hazana', suma: (c) => (c.gano && !c.rivalAbandono && c.castilloFin < 5 ? 1 : 0) },   // ganar con menos de 5 de castillo
  { id: 'remontada', grupo: 'hazana', suma: (c) => (c.gano && c.remontada ? 1 : 0) },                           // desde 20 abajo
  { id: 'sin_muro', grupo: 'hazana', suma: (c) => (c.gano && !c.rivalAbandono && !c.muroSubio ? 1 : 0) },        // ganar sin construir muro
  { id: 'relampago', grupo: 'hazana', suma: (c) => (c.gano && !c.rivalAbandono && c.turnos <= 8 ? 1 : 0) },      // ganar en ≤ 8 turnos
  // Raza: victorias con cada una y la maestría (10/30/50), una medalla por raza
  { id: 'raza', grupo: 'raza', porRaza: true, metas: [10, 50, 200], suma: (c) => (c.gano ? 1 : 0) },
  { id: 'maestria', grupo: 'raza', porRaza: true, metas: [10, 30, 50], valor: (c) => c.nivel },
  { id: 'principe', grupo: 'raza', porRaza: true, metas: [PRINCIPE_META], valor: (c) => c.victoriasRaza },
  // Raza: cosas propias. PROVISORIAS (S03 pasa la lista con los ids de carta): ejemplos de cómo se escriben
  // { id: 'runas', grupo: 'raza', raza: 'enano', metas: [50], suma: (c) => jug(c, 73, 74) },
  // { id: 'maquinas', grupo: 'raza', raza: 'gnomo', metas: [100], suma: (c) => jug(c, 104, 105, 106) },
  // Rachas
  { id: 'racha', grupo: 'racha', metas: [5, 10], valor: (c) => c.racha },
  { id: 'dias', grupo: 'racha', metas: [7], valor: (c) => c.dias },
  // Rivalidades (solo contra personas)
  { id: 'nemesis', grupo: 'rival', metas: [10], valor: (c) => c.rival?.yo || 0 },        // le ganaste 10 veces al mismo
  { id: 'bestia_negra', grupo: 'rival', metas: [10], valor: (c) => c.rival?.el || 0 },   // el mismo te ganó 10 veces
  // Fatalities
  { id: 'fatality', grupo: 'fatality', metas: [1, 10, 100], suma: (c) => (c.gano && c.fatality ? 1 : 0) },
  { id: 'fatality_todas', grupo: 'fatality', metas: [FATALITY_CARTAS.length], valor: (c) => c.fatalitiesCartas || 0 },   // dorada: con todas las cartas
];
// La lista "abierta": las porRaza se vuelven 6 (raza_humano, raza_enano…). Es lo que usan el servidor y el medallero.
export const MEDALLAS_TODAS = MEDALLAS.flatMap((m) => (m.porRaza ? RAZAS.map((r) => ({ ...m, id: `${m.id}_${r}`, base: m.id, raza: r })) : [{ ...m }])).map((m) => ({ ...m, metas: m.metas || [1] }));
// Temporada: no está en la lista (hay una por temporada jugada): id 'temporada_<AAAA-MM>', nivel = rango alcanzado + 1, dato { r, n }.
export const GRUPOS = ['volumen', 'hazana', 'raza', 'racha', 'rival', 'fatality', 'temporada'];
export const DESTACADAS = 3;   // las que elige el jugador para lucir (medalla 'id:nivel' o trofeo 'trofeo:<id>')
// Catálogo para las pantallas (sin funciones): [{ id, grupo, metas, raza? }]
export const catalogo = () => MEDALLAS_TODAS.map(({ id, grupo, metas, raza, base }) => ({ id, grupo, metas, ...(raza ? { raza } : {}), ...(base ? { base } : {}) }));

// Evalúa una partida para un jugador. cont = { id: acumulado ANTES }. Devuelve { cont: { id: nuevo acumulado }, ganadas: [{ id, nivel }] }
// (ganadas trae TODO nivel alcanzado; el servidor descarta las que ya tenía).
export function evaluar(c, cont = {}) {
  const nuevo = {}, ganadas = [];
  for (const m of MEDALLAS_TODAS) {
    if (m.raza && m.raza !== c.raza) continue;
    let v;
    try { if (m.suma) { const s = Number(m.suma(c)) || 0; if (!s && !cont[m.id]) continue; v = (cont[m.id] || 0) + s; if (s) nuevo[m.id] = v; } else v = Number(m.valor(c)) || 0; } catch { continue; }
    m.metas.forEach((meta, i) => { if (v >= meta) ganadas.push({ id: m.id, nivel: i + 1 }); });
  }
  return { cont: nuevo, ganadas };
}
