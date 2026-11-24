// Ranked con rangos y puntos visibles, como Magic Arena (pedido de Juan 24/11). Reglas puras, sin base de datos.
// - El ELO (rating) queda ESCONDIDO: solo empareja y ordena a los Corona. El jugador ve rango, nivel y puntos.
// - Rangos: Escudero → Caballero → Barón → Conde → Duque → Rey, y arriba Corona (como el Mítico).
// - Cada rango menos Corona: 4 niveles (IV → I), 6 puntos para subir de nivel. Del I con 6 puntos → nivel IV del rango siguiente.
// - Puntos: Escudero +2/0 · Caballero y Barón +2/−1 · Conde, Duque y Rey +1/−1.
// - Piso: se baja de nivel dentro del rango (con 0 puntos y perdiendo: nivel anterior con 5), nunca al rango anterior.
// - Corona: sin niveles; muestra el puesto entre los Corona según el ELO escondido.
// - Temporada trimestral; al empezar la nueva se baja 3 rangos con el mismo nivel (Rey I → Barón I) y Corona → Conde IV.
//   Tabla en docs/sesiones/S08-online-y-multijugador.md ("Ranked").
// Estado: { r: 0..6 (rango), n: 4..1 (nivel; 0 en Corona), p: 0..5 (puntos) }.
export const RANGOS = ['escudero', 'caballero', 'baron', 'conde', 'duque', 'rey', 'corona'];
export const CORONA = 6, NIVELES = 4, PUNTOS_NIVEL = 6, BAJA_TEMPORADA = 3;
const PUNTOS = [[2, 0], [2, -1], [2, -1], [1, -1], [1, -1], [1, -1]]; // por rango: [gana, pierde]
export const INICIAL = Object.freeze({ r: 0, n: 4, p: 0 });

export const valido = (s) => s && Number.isInteger(s.r) && s.r >= 0 && s.r <= CORONA;
export const norm = (s) => (valido(s) ? (s.r === CORONA ? { r: CORONA, n: 0, p: 0 } : { r: s.r, n: Math.min(4, Math.max(1, s.n | 0)), p: Math.min(5, Math.max(0, s.p | 0)) }) : { ...INICIAL });
export const puntosPor = (s, gano) => (s.r >= CORONA ? 0 : PUNTOS[s.r][gano ? 0 : 1]);

// Un punto de a uno, para que la pantalla anime cada paso
function paso(s, dir) {
  const x = { ...s };
  if (x.r >= CORONA) return { s: x, ev: null };
  if (dir > 0) {
    x.p++;
    if (x.p < PUNTOS_NIVEL) return { s: x, ev: 'punto' };
    x.p = 0;
    if (x.n > 1) { x.n--; return { s: x, ev: 'nivel' }; }
    x.r++; x.n = x.r === CORONA ? 0 : NIVELES; return { s: x, ev: x.r === CORONA ? 'corona' : 'rango' };
  }
  if (x.p > 0) { x.p--; return { s: x, ev: 'roto' }; }
  if (x.n < NIVELES) { x.n++; x.p = PUNTOS_NIVEL - 1; return { s: x, ev: 'bajaNivel' }; }
  return { s: x, ev: 'piso' }; // en el nivel IV con 0 puntos: no se baja de rango
}
// Resultado de una partida: { antes, despues, delta, pasos: [{ ev, s }] }
export function aplicar(antes, gano) {
  let s = norm(antes); const a = { ...s }, d = puntosPor(s, gano), pasos = [];
  for (let i = 0; i < Math.abs(d); i++) { const r = paso(s, Math.sign(d)); s = r.s; pasos.push({ ev: r.ev, s: { ...s } }); }
  return { antes: a, despues: s, delta: d, pasos };
}
// Al empezar una temporada nueva
export function reinicio(prev) {
  if (!valido(prev)) return { ...INICIAL };
  const s = norm(prev);
  return { r: Math.max(0, s.r - BAJA_TEMPORADA), n: s.r === CORONA ? NIVELES : s.n, p: 0 };
}
// ¿Esta partida mueve puntos de rango? Personas y fantasmas: sí. Bots: solo mientras sos Escudero (ahí aparecen).
export const cuenta = (kind, s) => (kind === 'bot' ? norm(s).r === 0 : true);

// ---- PREMIOS (todavía NO; Juan 24/11): solo para el online, nada de oro ni cartas de campaña. Acá se enganchan. ----
// Cuando se decidan, devolver ítems cosméticos (marcos, fondos, dorsos, títulos…) que el servidor guarda en la tabla
// `premios` (la misma de la Hora del asedio, hora.mjs) y el cliente muestra en Personalizar.
// - premiosFinTemporada(rk): al empezar la temporada nueva, por el rango con que se TERMINÓ la anterior (db.mjs → seasonRow).
// - premiosRango(antes, despues): la primera vez en la temporada que se llega a un rango (db.mjs → rankedPartida).
export const premiosFinTemporada = (/* rk */) => [];
export const premiosRango = (/* antes, despues */) => [];
