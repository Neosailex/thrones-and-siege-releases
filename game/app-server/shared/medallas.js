// MEDALLAS del PvP: LA lista única (S03 27/12, Juan; docs/pvp-progreso.md §1/§4/§5 y docs/pvp-medallas-maestria.md).
// La usan el servidor (server/progreso.mjs: evaluar) para darlas y las pantallas (S04: MEDALLAS_LISTA / catalogo) para mostrar en gris
// las que faltan. shared/progreso.js la re-exporta (los que importan de ahí siguen andando). Motor puro: sin base ni DOM.
import { LEGENDARY, MYTHIC, PRINCE_MYTHIC, RACES, ARROW_IDS, GNOME_MACHINES, CARDS } from './cards.js';
import { PRINCIPE_META } from './principes.js';

export const RAZAS = ['humano', 'enano', 'elfo', 'drow', 'gnomo', 'orco'];
export const CASTILLO_INICIAL = 30;
// cartas que cuentan para la medalla propia de cada raza (sale de los datos de las cartas: si se agrega una carta, entra sola)
const deRaza = (r, f) => RACES[r].cards.filter((id) => CARDS[id] && !MYTHIC.has(id) && f(CARDS[id]));
export const RAZA_CARTAS = {
  humano: deRaza('humano', ([, s]) => s[1] > 0 || s[3] > 0 || s[5] > 0),                               // dan recursos
  enano: deRaza('enano', ([, s]) => s[6] > 0),                                                         // levantan muro
  elfo: [...ARROW_IDS],                                                                                 // flechas
  drow: deRaza('drow', ([, , o]) => [0, 1, 2, 3, 4, 5].some((i) => o[i] > 0)),                          // le quitan al rival
  gnomo: [...GNOME_MACHINES],                                                                           // máquinas
  orco: deRaza('orco', ([, , o]) => o[6] + o[7] > 0),                                                   // hacen daño
};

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
  { id: 'castillos', grupo: 'volumen', metas: [10, 100, 500], suma: (c) => (c.gano && c.rivalCastilloFin <= 0 ? 1 : 0) },   // castillos destruidos
  { id: 'cartas', grupo: 'volumen', metas: [500, 5000, 50000], suma: (c) => c.cartasJugadas || 0 },
  { id: 'partidas', grupo: 'volumen', metas: [25, 250, 2500], suma: () => 1 },
  // Hazañas (una vez; no cuentan si el rival abandonó)
  { id: 'al_limite', grupo: 'hazana', suma: (c) => (c.gano && !c.rivalAbandono && c.castilloFin < 5 ? 1 : 0) },   // ganar con menos de 5 de castillo
  { id: 'remontada', grupo: 'hazana', suma: (c) => (c.gano && !c.rivalAbandono && c.remontada ? 1 : 0) },        // ganar habiendo estado 20 abajo
  { id: 'sin_muro', grupo: 'hazana', suma: (c) => (c.gano && !c.rivalAbandono && !c.muroSubio ? 1 : 0) },        // ganar sin construir muro
  { id: 'relampago', grupo: 'hazana', suma: (c) => (c.gano && !c.rivalAbandono && c.turnos <= 8 ? 1 : 0) },      // ganar en 8 turnos o menos
  { id: 'intocable', grupo: 'hazana', suma: (c) => (c.gano && !c.rivalAbandono && c.castilloMin >= CASTILLO_INICIAL ? 1 : 0) },   // tu castillo nunca bajó
  { id: 'a_lo_grande', grupo: 'hazana', suma: (c) => (c.gano && !c.rivalAbandono && c.rivalCastilloFin > 0 ? 1 : 0) },   // ganar construyendo a 100
  // Raza: victorias con cada una, la maestría (10/30/50) y el príncipe
  { id: 'raza', grupo: 'raza', porRaza: true, metas: [10, 50, 200], suma: (c) => (c.gano ? 1 : 0) },
  { id: 'maestria', grupo: 'raza', porRaza: true, metas: [10, 30, 50], valor: (c) => c.nivel },
  { id: 'principe', grupo: 'raza', porRaza: true, metas: [PRINCIPE_META], valor: (c) => c.victoriasRaza },
  // Raza: lo propio de cada una (cartas jugadas con esa raza; ids en RAZA_CARTAS, arriba)
  { id: 'mercader', grupo: 'raza', raza: 'humano', metas: [50, 500, 2500], suma: (c) => jug(c, ...RAZA_CARTAS.humano) },   // economía humana
  { id: 'muralla', grupo: 'raza', raza: 'enano', metas: [50, 500, 2500], suma: (c) => jug(c, ...RAZA_CARTAS.enano) },      // muros enanos
  { id: 'flechas', grupo: 'raza', raza: 'elfo', metas: [50, 500, 2500], suma: (c) => jug(c, ...RAZA_CARTAS.elfo) },        // flechas
  { id: 'sombras', grupo: 'raza', raza: 'drow', metas: [50, 500, 2500], suma: (c) => jug(c, ...RAZA_CARTAS.drow) },        // quitarle al rival
  { id: 'maquinas', grupo: 'raza', raza: 'gnomo', metas: [50, 500, 2500], suma: (c) => jug(c, ...RAZA_CARTAS.gnomo) },     // máquinas
  { id: 'furia', grupo: 'raza', raza: 'orco', metas: [100, 1000, 5000], suma: (c) => jug(c, ...RAZA_CARTAS.orco) },        // golpes orcos
  // Rachas
  { id: 'racha', grupo: 'racha', metas: [5, 10, 20], valor: (c) => c.racha },
  { id: 'dias', grupo: 'racha', metas: [7, 30, 100], valor: (c) => c.dias },
  // Rivalidades (solo contra personas)
  { id: 'nemesis', grupo: 'rival', metas: [10], valor: (c) => c.rival?.yo || 0 },        // le ganaste 10 veces al mismo
  { id: 'bestia_negra', grupo: 'rival', metas: [10], valor: (c) => c.rival?.el || 0 },   // el mismo te ganó 10 veces
  { id: 'duelo', grupo: 'rival', metas: [5], valor: (c) => c.rival?.rachaYo || 0 },      // le ganaste 5 seguidas al mismo
  // Fatalities
  { id: 'fatality', grupo: 'fatality', metas: [1, 10, 100], suma: (c) => (c.gano && c.fatality ? 1 : 0) },
  { id: 'fatality_real', grupo: 'fatality', suma: (c) => (c.gano && c.fatalityTipo === 'real' ? 1 : 0) },
  { id: 'fatality_draconica', grupo: 'fatality', suma: (c) => (c.gano && c.fatalityTipo === 'draconica' ? 1 : 0) },
  { id: 'fatality_aplastante', grupo: 'fatality', suma: (c) => (c.gano && c.fatalityTipo === 'aplastante' ? 1 : 0) },
  { id: 'fatality_todas', grupo: 'fatality', metas: [FATALITY_CARTAS.length], valor: (c) => c.fatalitiesCartas || 0 },   // dorada: con todas las cartas
];
// La lista "abierta": las porRaza se vuelven 6 (raza_humano, raza_enano…). Es lo que usan el servidor y el medallero.
export const MEDALLAS_TODAS = MEDALLAS.flatMap((m) => (m.porRaza ? RAZAS.map((r) => ({ ...m, id: `${m.id}_${r}`, base: m.id, raza: r })) : [{ ...m }])).map((m) => ({ ...m, metas: m.metas || [1] }));
// Temporada: no está en la lista (hay una por temporada jugada): id 'temporada_<AAAA-MM>', nivel = rango alcanzado + 1, dato { r, n }.
export const GRUPOS = ['volumen', 'hazana', 'raza', 'racha', 'rival', 'fatality', 'temporada'];
export const DESTACADAS = 3;   // las que elige el jugador para lucir (medalla 'id:nivel' o trofeo 'trofeo:<id>')
// Catálogo para las pantallas (sin funciones): [{ id, grupo, metas, raza? }]
// Lista PLANA para las pantallas (una fila por medalla y nivel: lo que falta se muestra en gris): [{ id, grupo, nivel, raza, meta }]
export const MEDALLAS_LISTA = MEDALLAS_TODAS.flatMap((m) => m.metas.map((meta, i) => ({ id: m.id, grupo: m.grupo, nivel: i + 1, raza: m.raza || null, meta })));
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
