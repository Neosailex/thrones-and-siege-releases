// (S03 30/11, Juan) Palabras clave de las cartas, estilo Magic: el texto de la carta se acorta y el detalle va a un panel que aparece al
// ver la carta grande (S02) y al compendio (S06). NO cambia ninguna regla: solo cómo se escribe.
//
// KEYWORDS[clave] = { name, short, long, ico? }
//   name  = como se escribe en la carta (castellano; los otros idiomas, en shared/i18n/<idioma>.js → keywords[clave] = { name, short, long })
//   short = explicación corta para el panel de la carta grande (una o dos líneas)
//   long  = explicación completa para el compendio / "Cómo se juega"
//   ico   = clave de ícono de client/src/game/cards-dom.js (KW_ICON) cuando ya hay uno pintado (S04)
// kwOfCard(id)  = qué palabras clave tiene una carta (sale de las reglas: FX, RAPID, camp.kw, MYTH…, y para las de campaña del texto de
//                 regla en castellano, que es la fuente de NAMES). Es la lista que va al panel.
// SHORT[id]     = texto corto (castellano) con las palabras clave marcadas: [clave] o [clave|como se lee acá]; los números que cambian con
//                 pasivas/efectos van con las mismas marcas que la plantilla larga ({o6}, {s6}…; ver cardtext.js). Si una carta no tiene
//                 texto corto todavía, la UI sigue mostrando el largo. S06 escribe los que faltan (y los de cada idioma: keywordsShort[id]).
// realOf (cardtext.js) devuelve además { short, kw }: el corto armado con las marcas y la lista para el panel.
import { NAMES, FX, RAPID, SPECIAL, CARDS, MYTH, NCARDS } from './cards.js';
import { CAMP_RAPID, CURSE_IDS } from './campaign-cards.js';

export const KEYWORDS = {
  // ---------- PvP (y campaña) ----------
  rapida: { name: 'Rápida', ico: 'rapida', mark: '⚡ ',
    short: 'Cuando la jugás, seguís jugando: podés jugar otra carta en el mismo turno.',
    long: 'Cuando jugás una carta Rápida tu turno no termina: podés jugar otra carta o descartar. Máximo 2 Rápidas por turno: si la segunda también es Rápida, con esa termina tu turno. En la campaña, la Rápida no gasta jugada.' },
  trampa: { name: 'Trampa', ico: 'trampa',
    short: 'Queda armada y oculta; salta sola en el turno rival cuando pasa lo que dice.',
    long: 'Una Trampa queda armada en tu lado y salta sola en el turno rival cuando se cumple lo que dice. Es oculta: el rival sabe que hay una, pero no cuál (el Ojo del vigía la deja ver). Tenés una a la vez: si armás otra, reemplaza a la anterior.' },
  turnos: { name: 'Turnos', ico: 'efecto',
    short: 'Efecto que dura: actúa al empezar cada turno tuyo durante los turnos que dice.',
    long: 'Los efectos de varios turnos ("3 turnos: …") actúan al empezar cada turno tuyo durante los turnos que dice la carta. Al lado del castillo se ve cuántos turnos le quedan. Si jugás otro igual, el nuevo reemplaza al anterior.' },
  escudo: { name: 'Escudo', ico: 'escudo',
    short: 'Frena el daño del próximo ataque rival (muro y castillo).',
    long: 'El Escudo frena el daño del próximo ataque rival: no te baja ni el muro ni el castillo. Lo que ese ataque te quite de recursos o unidades sí te lo quita. Se gasta con el primer ataque.' },
  directo: { name: 'Directo',
    short: 'Daño que va directo al castillo, sin pasar por el muro.',
    long: 'El daño directo ("15 directo al castillo") no toca el muro: le baja el castillo al rival aunque tenga muro. El Escudo y la Puerta de hierro lo frenan.' },
  ataque_rey: { name: 'Ataque del rey', ico: 'ataque_rey',
    short: 'Tu rey baja a pelear: daño 30 y su poder. Pide el rey despierto (no el turno en que actuó solo); después queda Desmayado 2 turnos.',
    long: 'Las cartas míticas (una por raza, se guardan en la manga) son el Ataque del rey: daño 30 más el poder propio de ese rey. Solo se puede jugar con tu rey despierto y no el turno en que actuó solo; después tu rey queda Desmayado 2 turnos. Desde la manga cuesta un tercio más.' },
  desmayado: { name: 'Desmayado', ico: 'desmayo',
    short: 'El rey desmayado no actúa solo ni puede bajar con el Ataque del rey hasta despertarse.',
    long: 'Un rey Desmayado no actúa solo, no carga con efectos y no puede usar el Ataque del rey hasta que se le pasen los turnos de desmayo (o lo despierte el Médico de la corte). Algunas cartas pegan más si el rey rival está desmayado.' },
  carga: { name: 'Carga', ico: 'carga',
    short: 'La carga del rey: cuando se llena, tu rey actúa solo.',
    long: 'Cada rey junta carga turno a turno; cuando se llena, actúa solo (su acción depende de la raza) y la carga vuelve a cero. Hay cartas que te dan carga, se la sacan al rival o se la roban.' },
  el_doble: { name: 'El doble',
    short: 'Tu próximo ataque normal hace el doble.',
    long: 'Tu próximo ataque normal hace el doble de daño (también lo que pasa del muro al castillo). No duplica el daño directo al castillo, el Ataque del rey ni la manga.' },
  robo: { name: 'Robo',
    short: 'Le sacás algo al rival y te lo quedás vos.',
    long: 'Robo: le sacás al rival lo que dice la carta (recursos, carga del rey o una carta de su mano) y te lo quedás. Una carta robada se juega una vez y no va a tu mazo.' },
  escolta: { name: 'Escolta',
    short: 'La próxima carta contra tu rey falla (no frena el Ataque del rey).',
    long: 'Escolta: la próxima carta del rival contra tu rey (desmayo, sacarle carga, Luto, Usurpación) falla. No frena el Ataque del rey.' },
  sin_as: { name: 'Sin As', ico: 'manga',
    short: 'Ese turno no podés jugar tu As (la carta de la manga).',
    long: 'Sin As: el turno en que la jugás no podés jugar la carta que tenés guardada en la manga (el As).' },
  sombra: { name: 'Sombra',
    short: 'Al empezar tu turno, el rival recibe daño según sus recursos.',
    long: 'Sombra (Ataque del rey drow): durante los turnos que dice, al empezar tu turno el rival recibe daño igual al 35 % de sus ladrillos, armas y cristales, con tope. Contra un bicho de campaña sin recursos pega fijo.' },
  fabrica: { name: 'Fábrica',
    short: 'Al empezar tu turno sale al azar: un trabajador, recursos, un cañonazo o un dron.',
    long: 'Fábrica (Ataque del rey gnomo): durante los turnos que dice, al empezar tu turno sale al azar uno de cuatro: +1 trabajador (máximo 2 en total, la chance baja después del primero), +1 o +2 de cada recurso, un cañonazo al rival o un globo dron que deja Dormido al rey rival (una sola vez).' },
  dormido: { name: 'Dormido',
    short: 'Rey dormido: sin pasiva de raza y sin poder jugar la manga.',
    long: 'Dormido: mientras dure, el jugador pierde la pasiva de su raza y no puede jugar la carta de la manga. Lo deja el dron de la Fábrica (2 turnos del rival).' },
  // ---------- campaña ----------
  se_quema: { name: 'Se quema', ico: 'se_quema', camp: true,
    short: 'Después de jugarla sale del mazo hasta que termina la pelea.',
    long: 'Se quema: después de jugarla sale del mazo hasta el fin de la pelea; en la pelea siguiente vuelve.' },
  obra: { name: 'Obra', ico: 'obra', camp: true,
    short: 'Queda construida y actúa al empezar cada turno tuyo hasta el fin de la pelea (máx. 3).',
    long: 'Obra: queda construida en tu campo y actúa al empezar cada turno tuyo hasta el fin de la pelea. Máximo 3 Obras a la vez; una cuarta reemplaza a la más vieja.' },
  crece: { name: 'Crece', ico: 'crece', camp: true,
    short: 'Mejora para toda la run cada vez que se cumple lo que dice.',
    long: 'Crece: la carta mejora para siempre (toda la run) cada vez que se cumple su condición, hasta el tope que dice.' },
  guardada: { name: 'Guardada', ico: 'guardada', camp: true,
    short: 'No se descarta al terminar el turno: sigue en tu mano.',
    long: 'Guardada: al terminar tu turno no se descarta; sigue en tu mano para el turno siguiente.' },
  de_mano: { name: 'De mano', ico: 'de_mano', camp: true,
    short: 'Arranca siempre en tu mano inicial.',
    long: 'De mano: en cada pelea arranca siempre en tu mano inicial.' },
  maldicion: { name: 'Maldición', ico: 'maldicion', camp: true,
    short: 'Carta mala que te mete el enemigo o un evento; ocupa lugar en tu mano.',
    long: 'Maldición: carta mala que entra a tu mazo por un enemigo o un evento. No te sirve y ocupa lugar en la mano; algunas castigan si la tenés o la descartás. Se sacan en la aldea o con cartas que limpian.' },
  veneno: { name: 'Veneno', ico: 'veneno', camp: true,
    short: 'Al empezar su turno el rival pierde vida igual al veneno, y el veneno baja 1.',
    long: 'Veneno (drow de campaña): el rival acumula veneno; al empezar su turno pierde esa cantidad de vida y el veneno baja 1. "Veneno 5" le suma 5.' },
  runa: { name: 'Runa', ico: 'runa', camp: true,
    short: 'El enano graba runas; cuantas más tenés, más fuertes sus cartas rúnicas.',
    long: 'Runa (enano de campaña): hay cartas que graban runas y otras que se hacen más fuertes según las runas que tengas.' },
  furia: { name: 'Furia', ico: 'furia', camp: true,
    short: 'El orco junta Furia; con mucha entra en Frenesí y sus cartas hacen más.',
    long: 'Furia (orco de campaña): las cartas suben o gastan Furia. Con Furia alta entrás en Frenesí, y hay cartas que hacen más en Frenesí.' },
  caldera: { name: 'Caldera', ico: 'caldera', camp: true,
    short: 'El gnomo junta presión en la caldera y la libera de golpe como daño.',
    long: 'Caldera (gnomo de campaña): tus cartas suben la presión de la caldera; otras la liberan y hacen daño según la presión acumulada.' },
  punteria: { name: 'Puntería', ico: 'punteria', camp: true,
    short: 'El elfo suma Puntería: cada Flecha pega más.',
    long: 'Puntería (elfo de campaña): la Puntería se suma al daño de tus Flechas durante la pelea.' },
};

// ---------- qué palabras clave tiene cada carta (sale de las reglas, no del texto corto) ----------
const T = (id) => NAMES[id]?.[1] || '';
const base = (id) => (id > 1000 ? id - 1000 : id);
const KA = (id) => FX[id]?.k === 'kingAttack';
const MYTH_KW = { 183: ['sombra'], 184: ['fabrica', 'dormido'], 182: ['robo'] };
export function kwOfCard(id) {
  const out = [], add = (k) => { if (!out.includes(k)) out.push(k); }, b = base(id), tx = T(id), f = FX[id] || {};
  if (RAPID.has(id) || CAMP_RAPID?.has?.(id) || /^⚡ Rápida/.test(tx)) add('rapida');
  if (f.k === 'trap') add('trampa');
  if (KA(id)) { add('ataque_rey'); add('desmayado'); if (MYTH[f.myth]?.e) add('turnos'); for (const k of MYTH_KW[b] || []) add(k); }
  else if (f.k === 'effect' || /^\d+ turnos:/.test(tx)) add('turnos');
  if (f.k === 'shield' || SPECIAL[id] === 'shield' || /\bEscudo\b/.test(tx)) add('escudo');
  if (CARDS[id]?.[2]?.[7] > 0 || /\d+ directo al castillo/.test(tx)) add('directo');
  if (!KA(id) && /desmayad/.test(tx)) add('desmayado');
  if (/\bcarga\b/.test(tx)) add('carga');
  if (/próximo ataque (normal )?hace el doble/.test(tx)) add('el_doble');
  if (/Robás hasta|Robás \d+ de carga|te la quedás|le robás/i.test(tx)) add('robo');
  if (/contra tu rey .*falla/.test(tx)) add('escolta');
  if (/no podés jugar tu As/.test(tx)) add('sin_as');
  const kw = f.camp?.kw || [];
  if (kw.includes('quema') || /\bSe quema\b/.test(tx)) add('se_quema');
  if (kw.includes('obra') || /^Obra:/.test(tx)) add('obra');
  if (kw.includes('crece') || /\bCrece:/.test(tx)) add('crece');
  if (kw.includes('guardada') || /\bGuardada\b/.test(tx)) add('guardada');
  if (kw.includes('mano')) add('de_mano');
  if (CURSE_IDS?.includes?.(b) || CURSE_IDS?.has?.(b)) add('maldicion');
  if (b > NCARDS) {   // razas de campaña: la mecánica sale del texto de regla
    if (/veneno/i.test(tx)) add('veneno');
    if (/\brunas?\b/i.test(tx)) add('runa');
    if (/\bFuria\b|\bFrenesí\b/.test(tx)) add('furia');
    if (/caldera|presión/i.test(tx)) add('caldera');
    if (/Puntería/.test(tx)) add('punteria');
  }
  return out;
}

// ---------- textos cortos (castellano). Los cinco primeros son los ejemplos aprobados por Juan (30/11); el resto lo escribe S06 ----------
export const SHORT = {
  184: '[ataque_rey] {o6}. [fabrica] 5 turnos: cada turno sale al azar un trabajador, recursos, un cañonazo o un dron.',
  21: 'Tu próximo ataque hace [el_doble|el doble].',
  187: '[rapida]. Cambiá hasta 6 recursos, 1 a 1. Pagás 2 del que entregás. [sin_as].',
  125: '[escolta]: la próxima carta contra tu rey falla. Rey +1 de [carga|carga].',
  494: '[veneno] 5. [crece]: +5 de veneno inicial (máx. 15).',
};
export const SHORT_APPROVED = { // cómo lo aprobó Juan (texto plano), para la auditoría
  184: 'Ataque del rey 30. Fábrica 5 turnos: cada turno sale al azar un trabajador, recursos, un cañonazo o un dron.',
  21: 'Tu próximo ataque hace el doble.',
  187: '⚡ Rápida. Cambiá hasta 6 recursos, 1 a 1. Pagás 2 del que entregás. Sin As.',
  125: 'Escolta: la próxima carta contra tu rey falla. Rey +1 de carga.',
  494: 'Veneno 5. Crece: +5 de veneno inicial (máx. 15).',
};

// nombre / explicación de una palabra clave en un idioma (respaldo: castellano). L = shared/i18n/<idioma>.js (su `keywords`), si se pasa.
export function kwInfo(k, L = null) { const e = KEYWORDS[k]; if (!e) return null; const t = L?.keywords?.[k] || {}; return { key: k, name: t.name || e.name, short: t.short || e.short, long: t.long || e.long, ico: e.ico || null, mark: e.mark || '' }; }
// marcas [clave] / [clave|texto] de un texto corto → HTML (o texto plano si html = false)
export const KW_RE = /\[([a-z_]+)(?:\|([^\]]+))?\]/g;
export function renderKw(s, L = null, html = true) {
  return String(s).replace(KW_RE, (m, k, lbl) => { const i = kwInfo(k, L); if (!i) return m; const txt = (lbl ? '' : i.mark) + (lbl || i.name); return html ? `<span class="kw" data-kw="${k}">${txt}</span>` : txt; });
}
export const kwKeysIn = (s) => [...String(s).matchAll(KW_RE)].map((m) => m[1]);
