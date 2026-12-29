import { prRaceOf } from './principe-cards.js';
// Razas: cada una tiene una habilidad pasiva (siempre activa) y 10 cartas exclusivas: 8 comunes, 1 rara (muy fuerte, 1 copia) y 1 legendaria (cambia la partida, 1 copia).
export const RACES = {
  humano: { name: 'Humanos', passive: 'Cada turno producen +1 del recurso que menos tienen (si tienen menos de 6) y muro +1 si tienen menos de 10', cards: [62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 130, 131, 132, 168, 169, 180], favor: 'Oro' },
  enano:  { name: 'Enanos', passive: 'Las cartas de muro dan +1', cards: [72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 133, 134, 135, 170, 171, 181], favor: 'Runas' },
  elfo:   { name: 'Elfos', passive: 'Pueden cambiar 2 cartas por turno en vez de 1, las cartas de cristales cuestan 2 cristales menos (mínimo 1) y sus flechas hacen +3 de daño', cards: [82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 136, 137, 138, 172, 173, 182], favor: 'Savia' },
  drow:   { name: 'Elfos oscuros', passive: 'Las cartas que le quitan recursos al rival quitan 1,5 veces más (redondeado para arriba), y ven las trampas del rival. Ceniza: lo que el piso del rival no deja quemar le pega al muro (1,5 por cada uno; sin muro se pierde)', cards: [92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 139, 140, 141, 174, 175, 183, 188], favor: 'Sombra' },
  gnomo:  { name: 'Gnomos', passive: 'Sus máquinas (Ballesta de repetición, Autómata, Catapulta gnoma, Gran máquina, Bombarda y Autómata mayor) cuestan 2 menos, y contra un muro de 15 o más sus ataques de 10 o más hacen además 4 directo al castillo', cards: [102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 142, 143, 144, 176, 177, 184], favor: 'Engranajes' },
  orco:   { name: 'Orcos', passive: 'Cada ataque de 6 o más de daño hace +2', cards: [112, 113, 114, 115, 116, 117, 118, 119, 120, 121, 145, 146, 147, 178, 179, 185], favor: 'Sangre' },
};
export const raceOf = (id) => princeOfCard(id) || prRaceOf(id) || Object.keys(RACES).find((k) => RACES[k].cards.includes(id)) || null;   // (S03 27/12) + cartas de príncipe de raza y de maestría   // (S03 24/12) la mítica del príncipe es de su raza
export const RARE_RACE = new Set([70, 80, 91, 100, 110, 120, 188]); // Juan 28/10: el elfo cambia (Reloj de arena rara, Arco de luna legendaria); Golpe de sombra (188) rara drow
export const LEGENDARY = new Set([71, 81, 90, 101, 111, 121]);
const Z = [0, 0, 0, 0, 0, 0, 0, 0];
const c = (b = 0, w = 0, cr = 0) => [0, b, 0, w, 0, cr, 0, 0];   // costo: ladrillos, armas, cristales
const s = ({ b = 0, w = 0, cr = 0, bu = 0, so = 0, ma = 0, wall = 0, castle = 0 } = {}) => [bu, b, so, w, ma, cr, wall, castle];
const o = ({ b = 0, w = 0, cr = 0, bu = 0, so = 0, ma = 0, dmg = 0, direct = 0 } = {}) => [bu, b, so, w, ma, cr, dmg, direct];
// [nombre, texto, costo, propio, rival, efecto especial (opcional)]
export const RACE_CARDS = {
  // Humanos: adaptación y economía
  62: ['Diezmo', 'Armas +3, cristales +3', c(4), s({ w: 3, cr: 3 }), Z],
  63: ['Cosecha', 'Ladrillos +6, armas +3', c(0, 0, 6), s({ b: 6, w: 3 }), Z],
  64: ['Milicia', 'Soldados +1, muro +2', c(0, 7), s({ so: 1, wall: 2 }), Z],
  65: ['Gremio', 'Constructores +1, armas +2', c(10), s({ bu: 1, w: 2 }), Z],
  66: ['Feria', 'Cristales +8', c(3, 3), s({ cr: 8 }), Z],
  67: ['Reclutas', 'Soldados +2', c(0, 14), s({ so: 2 }), Z],
  68: ['Catedral', 'Castillo +16, muro +4', c(14, 0, 6), s({ castle: 16, wall: 4 }), Z],
  69: ['Diplomacia', 'Rival −5 armas, vos +5 armas', c(0, 0, 10), s({ w: 5 }), o({ w: 5 })],
  70: ['Rey justo', 'Castillo +12, muro +12 y +1 de cada unidad', c(12, 0, 12), s({ castle: 12, wall: 12, bu: 1, so: 1, ma: 1 }), Z],
  71: ['Edicto real', 'Castillo y muro de los dos quedan en el promedio; vos +1 de cada unidad', c(15, 15, 15), s({ bu: 1, so: 1, ma: 1 }), Z, { k: 'edicto' }],
  // Enanos: defensa y obra
  72: ['Mina', 'Ladrillos +9', c(0, 0, 5), s({ b: 9 }), Z],
  73: ['Portón', 'Muro +12', c(5), s({ wall: 12 }), Z],
  74: ['Bastión', 'Muro +14, castillo +8', c(16), s({ wall: 14, castle: 8 }), Z],
  75: ['Yunque', 'Muro +13', c(4, 3), s({ wall: 13 }), Z],
  76: ['Túnel enano', '8 directo al castillo rival', c(11), Z, o({ direct: 8 })],
  77: ['Cerveza', 'Todos producen ladrillos el próximo turno; castillo +4', c(0, 0, 6), s({ castle: 4 }), Z, { k: 'allBrick' }],
  78: ['Muralla ancestral', 'Muro +30', c(14), s({ wall: 30 }), Z],
  79: ['Ingenieros', 'Castillo +7, muro +7', c(9), s({ castle: 7, wall: 7 }), Z],
  80: ['Corazón de la montaña', 'Castillo +22, muro +10, constructores +1', c(18, 0, 8), s({ castle: 22, wall: 10, bu: 1 }), Z],
  81: ['Puerta de la montaña', 'La mitad de tu muro pasa al castillo', c(20), Z, Z, { k: 'wallToCastle' }],
  // Elfos: tempo y precisión
  82: ['Visión', 'Cambiás las 2 cartas más caras que no podés pagar', c(0, 0, 4), Z, Z, { k: 'cycle2' }],
  83: ['Flecha élfica', 'Daño 10', c(0, 5), Z, o({ dmg: 10 })],
  84: ['Lluvia de flechas', 'Daño 15 y rival −3 armas', c(0, 13), Z, o({ dmg: 15, w: 3 })],
  85: ['Bosque sagrado', 'Muro +11, cristales +3', c(0, 0, 10), s({ wall: 11, cr: 3 }), Z],
  86: ['Canción', 'Magos +1', c(0, 0, 5), s({ ma: 1 }), Z],
  87: ['Arquería', 'Soldados +1, armas +5', c(0, 9), s({ so: 1, w: 5 }), Z],
  88: ['Destello', 'Daño 10 y escudo', c(0, 0, 16), Z, o({ dmg: 10 }), { k: 'shield' }],
  89: ['Trance', 'El próximo turno producís el doble de cristales', c(0, 0, 10), Z, Z, { k: 'doubleCrystal' }],
  90: ['Arco de luna', '20 directo al castillo rival', c(0, 10, 10), Z, o({ direct: 20 })],
  91: ['Reloj de arena', 'Jugás 2 cartas más este turno', c(0, 0, 18), Z, Z, { k: 'extraTurn' }],
  // Elfos oscuros: sabotaje y maldiciones
  92: ['Veneno', 'Rival −6 ladrillos y −6 armas', c(0, 0, 5), Z, o({ b: 6, w: 6 })],
  93: ['Asesino', 'Rival −1 soldado y daño 6', c(0, 9), Z, o({ so: 1, dmg: 6 })],
  94: ['Sombras', 'Escudo y rival −5 cristales', c(0, 0, 7), Z, o({ cr: 5 }), { k: 'shield' }],
  95: ['Espía oscuro', 'Mirás la mano rival', c(0, 2), Z, Z, { k: 'spy' }],
  96: ['Saboteador', 'Descartás 1 carta de la mano rival (sale del juego)', c(0, 6), Z, Z, { k: 'sabotage' }],
  97: ['Pacto', 'Castillo +16, muro −4', c(0, 0, 12), s({ castle: 16, wall: -4 }), Z],
  98: ['Maldición', 'Rival −1 de cada unidad', c(0, 0, 17), Z, o({ bu: 1, so: 1, ma: 1 })],
  99: ['Incursión', 'Daño 13 y armas +4', c(0, 11), s({ w: 4 }), o({ dmg: 13 })],
  100: ['Reina araña', 'Rival −8 de cada recurso y daño 12', c(0, 0, 18), Z, o({ b: 8, w: 8, cr: 8, dmg: 12 })],
  188: ['Golpe de sombra', '10 directo al castillo rival; 22 si al rival le quedan menos de 15 recursos (ladrillos + armas + cristales)', [0, 0, 0, 14, 0, 0, 0, 0, 2], Z, Z, { k: 'cond' }], // Juan 28/10: el remate del drow (rara, 1 copia)
  101: ['Traición real', 'Rival −12 de cada recurso, −1 de cada unidad y no produce el próximo turno', c(0, 0, 22), Z, o({ b: 12, w: 12, cr: 12, bu: 1, so: 1, ma: 1 }), { k: 'block' }],
  // Gnomos: máquinas e inventos
  102: ['Engranaje', 'Muro +5, armas +2', c(0, 4), s({ wall: 5, w: 2 }), Z],
  103: ['Ballesta de repetición', 'Daño 11', c(0, 8), Z, o({ dmg: 11 })],
  104: ['Taller gnomo', 'Constructores +1, armas +3', c(7), s({ bu: 1, w: 3 }), Z],
  105: ['Autómata', 'Soldados +2, muro +4', c(0, 14), s({ so: 2, wall: 4 }), Z],
  106: ['Invento', 'Moneda: +10 de cada recurso o −3 de cada', c(0, 0, 6), Z, Z, { k: 'coin', heads: { self: s({ b: 10, w: 10, cr: 10 }) }, tails: { selfCost: s({ b: 3, w: 3, cr: 3 }) } }],
  107: ['Catapulta gnoma', 'Daño 14; moneda: +6 de daño', c(0, 12), Z, o({ dmg: 14 }), { k: 'coin', heads: { opp: o({ dmg: 6 }) } }],
  108: ['Globo', '6 directo al castillo rival', c(0, 0, 9), Z, o({ direct: 6 })],
  109: ['Reparación', 'Muro +6, castillo +2', c(6), s({ wall: 6, castle: 2 }), Z],
  110: ['Gran máquina', 'Daño 24, muro +6', c(0, 20), s({ wall: 6 }), o({ dmg: 24 })],
  111: ['Máquina del fin del mundo', 'Moneda (60%): 40 de daño al rival; si falla, 20 de daño a vos', c(0, 25), Z, Z, { k: 'coin', p: 0.6, heads: { opp: o({ dmg: 40 }) }, tails: { selfDmg: o({ dmg: 20 }) } }],
  // Orcos: agresión y hordas
  112: ['Grito', 'Daño 5', c(0, 3), Z, o({ dmg: 5 })],
  113: ['Horda menor', 'Soldados +2', c(0, 10), s({ so: 2 }), Z],
  114: ['Berserker', 'Daño 12, tu muro −3', c(0, 8), s({ wall: -3 }), o({ dmg: 12 })],
  115: ['Saqueadores', 'Daño 6; rival −4 ladrillos, vos +4 ladrillos', c(0, 9), s({ b: 4 }), o({ dmg: 6, b: 4 })],
  116: ['Trofeos', 'Armas +6', c(0, 0, 5), s({ w: 6 }), Z],
  117: ['Jabalíes', 'Daño 7 y rival −2 cristales', c(0, 6), Z, o({ dmg: 7, cr: 2 })],
  118: ['Chamán', 'Daño 8, cristales +2', c(0, 0, 8), s({ cr: 2 }), o({ dmg: 8 })],
  119: ['Empalizada orca', 'Muro +6', c(5), s({ wall: 6 }), Z],
  120: ['Jefe de guerra', 'Daño 18, soldados +1 y tu próximo ataque normal hace el doble (no el directo)', c(0, 16), s({ so: 1 }), o({ dmg: 18 }), { k: 'double' }],
  121: ['Horda', 'Todos tus soldados atacan: daño igual a las armas que te quedan después de pagarla, más 3 por soldado, +1; perdés todas las armas', c(0, 12), Z, Z, { k: 'horde' }],
};
// Reyes: cada raza tiene un rey en el balcón del castillo. Carga 1 por turno propio y al completar el período actúa.
export const KINGS = {
  humano: { name: 'Rey Aldric', period: 5, text: '+4 ladrillos, +4 armas y +4 cristales' },
  enano:  { name: 'Rey Thorgrim', period: 4, text: 'Muro +12 y castillo +3; si tu muro ya tiene 30 o más, castillo +5 en su lugar. El castillo lo cura solo hasta 70' },
  elfo:   { name: 'Rey Aelwyn', period: 5, text: 'Cristales +6 y levantás 1 carta extra que no se repone al jugarla (los elfos pueden juntar hasta 8)' },
  drow:   { name: 'Reina Vaelith', period: 5, text: 'Rival: −6 ladrillos, −6 armas, −10 cristales y −3 de su recurso de raza' },
  gnomo:  { name: 'Rey Fizzwick', period: 5, text: 'El Inventor: crea una máquina gnoma al azar y la juega gratis en el acto' },
  orco:   { name: 'Rey Gorrak', period: 5, text: 'Daño 13 (12 +1 orco)' },
};
// Cartas neutrales que apuntan al rey (122-129)
export const KING_CARDS = {
  122: ['Flecha envenenada', 'El rey rival queda desmayado 2 turnos', c(0, 9), Z, Z, { k: 'stunKing', turns: 2 }],
  123: ['Asesino real', 'El rey rival queda desmayado 3 turnos y pierde 2 de carga', c(0, 14), Z, Z, { k: 'stunKing', turns: 3, drain: 2 }],
  124: ['Sabotaje a la corte', 'El rey rival pierde toda su carga', c(0, 0, 10), Z, Z, { k: 'drainKing', all: true }],
  125: ['Guardia real', 'La próxima carta contra tu rey (desmayo, carga, Luto, Usurpación) falla; no frena el Ataque del rey', c(6), Z, Z, { k: 'guardKing' }],
  126: ['Médico de la corte', 'Despierta a tu rey y le da +1 de carga', c(0, 0, 5), Z, Z, { k: 'wakeKing', charge: 1 }],
  127: ['Asalto al balcón', 'Daño 12 y el rey rival desmayado 2 turnos', c(0, 16), Z, o({ dmg: 12 }), { k: 'stunKing', turns: 2 }],
  128: ['Rayo cortesano', 'Daño 14 y el rey rival pierde 3 de carga', c(0, 0, 18), Z, o({ dmg: 14 }), { k: 'drainKing', drain: 3 }],
  129: ['Carga real', 'Tu rey gana 2 de carga', c(8), Z, Z, { k: 'chargeKing', charge: 2 }],
};
// Recurso de raza ("favor"): se gana 1 por turno propio (tope 10). Costo en el índice 8 del vector de costo.
const cf = (f, b = 0, w = 0, cr = 0) => [0, b, 0, w, 0, cr, 0, 0, f];
export const FAVOR_CARDS = {
  130: ['Mercenarios de oro', 'Soldados +1 y constructores +1', cf(3), s({ so: 1, bu: 1 }), Z],
  131: ['Tesoro real', 'Castillo +14', cf(5, 6), s({ castle: 14 }), Z],
  132: ['Soborno', 'Rival −1 soldado, vos +1 soldado', cf(4, 0, 0, 6), s({ so: 1 }), o({ so: 1 })],
  133: ['Runa de piedra', 'Muro +12', cf(3), s({ wall: 12 }), Z],
  134: ['Martillo rúnico', 'Daño 14 y muro +4', cf(4, 0, 8), s({ wall: 4 }), o({ dmg: 14 })],
  135: ['Forja rúnica', 'Castillo +10 y constructores +1', cf(5, 6), s({ castle: 10, bu: 1 }), Z],
  136: ['Savia vital', 'Castillo +5', cf(3), s({ castle: 5 }), Z],
  137: ['Flecha de savia', 'Daño 12 y rival −2 armas', cf(4, 0, 6), Z, o({ dmg: 12, w: 2 })],
  138: ['Despertar', 'Magos +1 y cristales +6', cf(5, 0, 0, 6), s({ ma: 1, cr: 6 }), Z],
  139: ['Velo de sombras', 'Escudo y cristales +4', cf(5), s({ cr: 4 }), Z, { k: 'shield' }],
  140: ['Puñal sombrío', 'Rival −1 constructor y daño 10', cf(4, 0, 7), Z, o({ bu: 1, dmg: 10 })],
  141: ['Ritual oscuro', 'Rival −8 de cada recurso y daño 8', cf(5, 0, 0, 8), Z, o({ b: 8, w: 8, cr: 8, dmg: 8 })],
  142: ['Ajuste fino', 'Armas +8', cf(3), s({ w: 8 }), Z],
  143: ['Bombarda', 'Daño 16', cf(4, 0, 9), Z, o({ dmg: 16 })],
  144: ['Autómata mayor', 'Soldados +1, constructores +1 y muro +4', cf(5, 8), s({ so: 1, bu: 1, wall: 4 }), Z],
  145: ['Rabia', 'Daño 8', cf(3), Z, o({ dmg: 8 })],
  146: ['Sacrificio', 'Soldados +2, tu muro −3', cf(4, 0, 5), s({ so: 2, wall: -3 }), Z],
  147: ['Ira del clan', 'Daño 18', cf(5, 0, 8), Z, o({ dmg: 18 })],
};
// Trampas (saltan en el turno rival), efectos duraderos (actúan al inicio de tus turnos), condicionales y cartas de rey (148-179)
export const TACTIC_CARDS = {
  148: ['Foso', 'Trampa: la próxima carta Cuerpo a cuerpo del rival (Ariete, Túnel, Asalto…) hace la mitad de daño', c(8), Z, Z, { k: 'trap', t: 'moat' }],
  149: ['Contrahechizo', 'Trampa: anula la próxima carta Hechizo del rival que te afecte (daño, quitarte algo o tu rey) y te da 5 cristales', c(0, 0, 10), Z, Z, { k: 'trap', t: 'counterspell' }],
  150: ['Emboscada en el camino', 'Trampa: si el rival juega una carta que cuesta armas, recibe daño 6', c(0, 9), Z, Z, { k: 'trap', t: 'ambush' }],
  151: ['Red de espías', 'Trampa: cuando el rival juegue una carta que cueste 10 o más, ganás 8 cristales y ves su mano al empezar tu turno', c(0, 0, 6), Z, Z, { k: 'trap', t: 'spynet' }],
  152: ['Lluvia de piedras', '3 turnos: daño 5 al rival por turno', c(0, 14), Z, Z, { k: 'effect', e: 'rain', turns: 3 }],
  153: ['Cantera activa', '3 turnos: +6 ladrillos por turno', c(10), Z, Z, { k: 'effect', e: 'quarry', turns: 3 }],
  154: ['Muro vivo', '3 turnos: muro +5 por turno', c(0, 0, 12), Z, Z, { k: 'effect', e: 'livingwall', turns: 3 }],
  155: ['Asedio prolongado', '3 turnos: las cartas del rival no le suben el muro', c(0, 13), Z, Z, { k: 'effect', e: 'siegelock', turns: 3, onOpp: true }],
  156: ['Diezmo real', '3 turnos: tu rey gana +1 de carga por turno', c(8), Z, Z, { k: 'effect', e: 'tithe', turns: 3 }],
  157: ['Golpe de gracia', 'Daño 10; 20 si el castillo rival tiene menos de 30', c(0, 14), Z, Z, { k: 'cond' }],
  158: ['Última defensa', 'Muro +6; +18 más si tu castillo tiene menos de 25', c(6), Z, Z, { k: 'cond' }],
  159: ['Superioridad', 'Daño 8; el doble si tenés más soldados que el rival', c(0, 10), Z, Z, { k: 'cond' }],
  160: ['Erudición', 'Cristales +6; magos +1 si tenés 5 o más magos', c(0, 0, 8), Z, Z, { k: 'cond' }],
  161: ['Reconstrucción', 'Castillo +8; +8 más si tu muro está en 0', c(9), Z, Z, { k: 'cond' }],
  162: ['Venganza', 'Daño igual al que recibiste en el último turno rival (hasta 20)', c(0, 9), Z, Z, { k: 'cond' }],
  163: ['Usurpación', 'Robás 2 de carga al rey rival y se la das al tuyo', c(0, 0, 15), Z, Z, { k: 'usurp' }],
  164: ['Ahora, mi rey', 'Tu rey actúa de inmediato y vuelve a cero', c(12, 0, 6), Z, Z, { k: 'kingNow' }],
  165: ['Doble corona', 'La próxima vez que actúe tu rey, lo hace dos veces', c(0, 0, 20), Z, Z, { k: 'kingDouble' }],
  166: ['Consejo de guerra', 'Tu rey +1 de carga y daño 6', c(0, 10), Z, o({ dmg: 6 }), { k: 'chargeKing', charge: 1 }],
  167: ['Luto', 'Mientras el rey rival esté desmayado, sus cartas cuestan 2 más', c(0, 0, 8), Z, Z, { k: 'luto' }],
  168: ['Milicia de reserva', 'Trampa: si te atacan, +1 soldado', c(5), Z, Z, { k: 'trap', t: 'militia' }],
  169: ['Edicto de obras', '4 turnos: +1 constructor cada 2 turnos', cf(3, 3), Z, Z, { k: 'effect', e: 'edict', turns: 4 }],
  170: ['Puerta de hierro', 'Trampa: anula el próximo daño directo al castillo', c(7), Z, Z, { k: 'trap', t: 'irongate' }],
  171: ['Minas profundas', '3 turnos: +3 ladrillos y muro +1 por turno', cf(3, 4), Z, Z, { k: 'effect', e: 'mines', turns: 3 }],
  172: ['Espejismo', 'Trampa: la próxima carta Flecha del rival (Flechazo, Ballesta, Arqueros…) vuelve contra él', c(0, 0, 8), Z, Z, { k: 'trap', t: 'mirage' }],
  173: ['Canto antiguo', 'Cristales +5; +12 en vez de +5 si cambiaste una carta este turno', c(0, 0, 5), Z, Z, { k: 'cond' }],
  174: ['Pacto de sangre', 'Daño 8; 16 si el rey rival está desmayado', cf(2, 0, 6), Z, Z, { k: 'cond' }],
  175: ['Susurros', '3 turnos: el rival pierde 5 cristales (3 ×1,5 drow) y vos ganás 1 por turno', c(0, 0, 8), Z, Z, { k: 'effect', e: 'whispers', turns: 3 }],
  176: ['Mina terrestre', 'Trampa: si el rival juega una carta Cuerpo a cuerpo, recibe daño 10', cf(2, 0, 6), Z, Z, { k: 'trap', t: 'landmine' }],
  177: ['Taller nocturno', '3 turnos: +3 armas por turno', c(6), Z, Z, { k: 'effect', e: 'nightshop', turns: 3 }],
  178: ['Frenesí', 'Daño 12; 18 si tu muro está por debajo de 10', c(0, 9), Z, Z, { k: 'cond' }],
  179: ['Tambores de guerra', '3 turnos: tus ataques hacen +4', cf(3, 5), Z, Z, { k: 'effect', e: 'drums', turns: 3 }],
  // Trampas ocultas (Juan 24/10): la única forma neutral de ver la trampa rival. Nombre provisorio (S06 lo puede cambiar)
  // Trueque (Juan 28/10, consenso de los críticos): Rápida, máximo 2 copias. Cambia hasta 6 entre los recursos comunes; cuesta 2 del que entregás
  187: ['Trueque', 'Cambiás 1 a 1 hasta 6 entre ladrillos, armas y cristales; cuesta 2 del recurso que entregás. Ese turno no podés jugar tu As', c(0, 0, 0), Z, Z, { k: 'trade' }],
  186: ['Ojo del vigía', 'Ves la trampa del rival (queda a la vista hasta que salte) y cristales +2', c(0, 0, 3), s({ cr: 2 }), Z, { k: 'revealTrap' }],
};
// Míticas (180-185): "Ataque del rey", 1 por raza, máximo 1 copia. El rey baja a pelear: 30 de daño (primero al muro); si el golpe llega al
// castillo (rompe el muro), el rival pierde además 1 de cada unidad; si el muro aguanta, solo el daño (Juan 14/10). Con 30 rompe el muro ~59 %.
const cm = (b, w, cr) => [0, b, 0, w, 0, cr, 0, 0, 5];
const KA = { k: 'kingAttack', stun: 2, minCharge: 0 }; // Juan 26/10: ya no pide 2 de carga (antes minCharge 2)
const KA_END = 'Solo con tu rey despierto y no el turno en que actuó solo; después queda desmayado 2 turnos';
const KO = [0, 0, 0, 0, 0, 0, 30, 0];
/* (S03 18/11, Juan + S00) Nuevas míticas: el "mata 1 trabajador" se reemplaza por un efecto propio de cada rey (engine: mythEffect).
   El efecto va con la carta (el rey que baja), no con la raza del que la juega (rey invitado de la Grieta = el efecto de ese rey).
   Efectos de varios turnos: viven en p.effects (como los tácticos de 3 turnos) y el motor emite 'effectStart:<e>' al jugarla y
   'effectEnd:<e>' en el evento del turno en que se terminan. Números para balance en MYTH. */
export const MYTH = {
  humano: { e: 'blessing', turns: 3, per: 1 },
  principe: { atk: 3, purga: 1 }, // (S10 21/12, Juan) Juramento del heredero (carta 208, solo campaña, manga con Maestría humana 5): lo que queda de la pelea tus ataques +3 y saca 1 maldición // Bendición de la luz: cada trabajador produce +1 (Juan: el doble por 5 turnos)
  enano: { wall: 10 }, // Lluvia de escombros: +10 de muro (Juan 18/11; con +20 el enano 53 %, con +15 52,3 %, con +10 50,6 %) (va en el vector propio de la carta 181; el enano suma su +2 de muro)
  orco: { e: 'presence', turns: 5, add: 3 }, // Presencia del rey: tus cartas que hacen daño pegan +3 (bal: +2 por 3 turnos dejaba al orco en 47 %)
  elfo: { steal: true, n: 1 }, // Robo del balcón: elegís una carta de la mano rival y te la quedás (se juega una vez); bicho sin mano: le cancelás la próxima acción
  gnomo: { e: 'factory', turns: 5, workerMax: 2, w: { worker: [25, 10], res: 35, cannon: 30, drone: 10 }, res: [1, 2], cannon: 8, sleep: 2 }, // Fábrica industrial
  drow: { e: 'shadow', turns: 3, pct: 0.35, max: 4, flat: 4 }, // Sombra de Vaelith: 35 % de los recursos del rival (tope 4); bicho sin recursos: 4 (bal: 5 turnos con tope 6 dejaba al drow en 57 %)
};
export const MYTHIC_CARDS = {
  180: ['Carga de Aldric', `Ataque del rey: daño 30. Bendición de la luz: ${MYTH.humano.turns} turnos, cada trabajador tuyo produce +${MYTH.humano.per}. ${KA_END}`, cm(10, 10, 0), Z, KO, { ...KA, myth: 'humano' }],
  181: ['Martillo de Thorgrim', `Ataque del rey: daño 30. Lluvia de escombros: muro +${MYTH.enano.wall}. ${KA_END}`, cm(12, 0, 0), [0, 0, 0, 0, 0, 0, MYTH.enano.wall, 0], KO, { ...KA, myth: 'enano' }], // solo ladrillos: con 15+5 el enano la usaba 22 %, así 46 %
  182: ['Furia de Aelwyn', `Ataque del rey: daño 30. Robo del balcón: elegís una carta de la mano rival y te la quedás (se juega una vez); contra un bicho sin mano, le cancelás su próxima acción. ${KA_END}`, cm(0, 8, 8), Z, KO, { ...KA, myth: 'elfo' }], // 8+8 (Juan 18/11): elfo 10+10 45,7 % · 9+9 46,6 % · 8+8 48,6 % · 7+7 49,6 %,
  183: ['Sombra de Vaelith', `Ataque del rey: daño 30. Sombra de Vaelith: ${MYTH.drow.turns} turnos, al empezar tu turno el rival recibe daño igual al ${Math.round(MYTH.drow.pct * 100)} % de sus recursos (máximo ${MYTH.drow.max}; contra un bicho sin recursos, ${MYTH.drow.flat}). ${KA_END}`, cm(10, 0, 10), Z, KO, { ...KA, myth: 'drow' }],
  184: ['Ingenio de Fizzwick', `Ataque del rey: daño 30. Fábrica industrial: ${MYTH.gnomo.turns} turnos, al empezar tu turno sale al azar: +1 trabajador (máximo ${MYTH.gnomo.workerMax} en total), +${MYTH.gnomo.res[0]} o +${MYTH.gnomo.res[1]} de cada recurso, un cañonazo de ${MYTH.gnomo.cannon} o un globo dron que duerme al rey rival ${MYTH.gnomo.sleep} turnos (sin pasiva de raza ni manga). ${KA_END}`, cm(0, 10, 10), Z, KO, { ...KA, myth: 'gnomo' }], // 10+10 (S03 18/11, con la Fábrica; con 12+12 quedaba en 47 %)
  185: ['Embestida de Gorrak', `Ataque del rey: daño 30. Presencia del rey: ${MYTH.orco.turns} turnos, tus cartas que hacen daño pegan +${MYTH.orco.add}. ${KA_END}`, cm(4, 11, 0), Z, KO, { ...KA, myth: 'orco' }], // 4+11 (S03 18/11): con 5+15 el orco la jugaba 23 % y quedaba en 47 %,
};
export const MYTHIC = new Set([180, 181, 182, 183, 184, 185]);
/* (S03 24/12, Juan; docs/principes-pvp.md) PRÍNCIPES del PvP: se elige rey O príncipe por raza (newGame({ princes }) / seats[i].principe).
   Con príncipe: su balcón actúa cada PRINCES[raza].period con SU buff (engine: princeAct) y la mítica de la raza (180-185) se cambia por
   la del príncipe (580-585): menos daño (16-20), más efecto, más barata (4 de favor). Lo deja desmayado 2 turnos igual que al rey.
   Los números son el punto de partida medido con tools/balance/bal.mjs (PRINCE=1). */
const cmP = (b, w, cr) => [0, b, 0, w, 0, cr, 0, 0, 4];
const PKA_END = 'Solo con tu príncipe despierto y no el turno en que actuó solo; después queda desmayado 2 turnos';
Object.assign(MYTH, {
  p_humano: { e: 'blessing', turns: 5, per: 1, castle: 6 },             // Juramento del heredero
  p_enano: { e: 'cimientos', turns: 4, wall: 3, now: 6 },               // Puño de la montaña: muro +6 ya y 4 turnos +3
  p_elfo: { steal: true, n: 1, e: 'moonArrows', turns: 4, add: 3 },     // Flecha de luna: ves la mano, te quedás 1 y 3 turnos flechas +2
  p_drow: { e: 'shadow', turns: 5, pct: 0.35, max: 4, flat: 4, web: 1 }, // Danza de sombras: 5 turnos de Sombra y el rival no cambia cartas su próximo turno
  p_gnomo: { e: 'factory', turns: 7, first: true },                     // Sobrecarga: 7 turnos de Fábrica, el primer resultado lo elegís vos
  p_orco: { e: 'presence', turns: 6, add: 3, recruit: 1 },              // Tromba del cachorro: 6 turnos cartas de daño +3 y soldados +1
});
// (S03 24/12) números medidos con tools/balance/bal.mjs PRINCE=mix (rey y príncipe mezclados, 14.000 partidas en Normal): cada príncipe a ±1,6 de su rey
// (Juan 28/12) Edric: el castillo de su Arenga solo sube hasta 70, como Thorgrim
// (Juan 28/12) Bolto +5 (antes +9) cada 3 turnos; Zaeryn cada 4; Grukk +6; Brannor muro 11 (bal.mjs PRINCE=mix, docs/principes-pvp.md)
const PB = {
  humano: { k: 'arenga', castle: 2 }, enano: { k: 'runa', wall: 11 }, elfo: { k: 'carcaj', weapon: 8, arrow: 6 },
  drow: { k: 'arana', turns: 3, dmg: 3, direct: true }, gnomo: { k: 'punto', res: 5 }, orco: { k: 'aullido', weapon: 7, turns: 3, add: 6 },
};
export const PRINCES = {
  humano: { n: 'edric', name: 'Edric', card: 580, period: 5, buff: PB.humano, get text() { return `Arenga del heredero: castillo +${PB.humano.castle} (hasta 70) y tu próxima carta cuesta la mitad`; } },
  enano: { n: 'brannor', name: 'Brannor', card: 581, period: 4, buff: PB.enano, get text() { return `Runa de guardia: muro +${PB.enano.wall} y el próximo ataque a tu muro pega la mitad`; } },
  elfo: { n: 'lyriel', name: 'Lyriel', card: 582, period: 5, buff: PB.elfo, get text() { return `Carcaj de luna: armas +${PB.elfo.weapon} y tu próxima flecha pega +${PB.elfo.arrow}`; } },
  drow: { n: 'zaeryn', name: 'Zaeryn', card: 583, period: 4, buff: PB.drow, get text() { return `Veneno de araña: ${PB.drow.turns} turnos, el rival recibe ${PB.drow.dmg} de daño directo al castillo al empezar su turno`; } },
  gnomo: { n: 'bolto', name: 'Bolto', card: 584, period: 3, buff: PB.gnomo, get text() { return `Puesta a punto: +${PB.gnomo.res} de cada recurso y tu próxima máquina cuesta la mitad`; } },
  orco: { n: 'grukk', name: 'Grukk', card: 585, period: 5, buff: PB.orco, get text() { return `Aullido: armas +${PB.orco.weapon} y ${PB.orco.turns} turnos tus cartas de daño pegan +${PB.orco.add}`; } },
};
const M_ = MYTH;
export const PRINCE_CARDS = {
  580: ['Juramento del heredero', `Ataque del príncipe: daño 18. Juramento: ${M_.p_humano.turns} turnos, cada trabajador tuyo produce +${M_.p_humano.per}; castillo +${M_.p_humano.castle}. ${PKA_END}`, cmP(8, 8, 0), [0, 0, 0, 0, 0, 0, 0, M_.p_humano.castle], [0, 0, 0, 0, 0, 0, 18, 0], { ...KA, myth: 'p_humano', principe: 'humano' }],
  581: ['Puño de la montaña', `Ataque del príncipe: daño 20. Cimientos: muro +${M_.p_enano.now} y ${M_.p_enano.turns} turnos muro +${M_.p_enano.wall} al empezar tu turno. ${PKA_END}`, cmP(9, 0, 0), [0, 0, 0, 0, 0, 0, M_.p_enano.now, 0], [0, 0, 0, 0, 0, 0, 20, 0], { ...KA, myth: 'p_enano', principe: 'enano' }],
  582: ['Flecha de luna', `Ataque del príncipe: daño 20. Ojo de la luna: ves la mano rival y te quedás 1 carta (se juega una vez); ${M_.p_elfo.turns} turnos tus flechas pegan +${M_.p_elfo.add}. ${PKA_END}`, cmP(0, 6, 6), Z, [0, 0, 0, 0, 0, 0, 20, 0], { ...KA, myth: 'p_elfo', principe: 'elfo' }],
  583: ['Danza de sombras', `Ataque del príncipe: daño 20. Telaraña: ${M_.p_drow.turns} turnos de Sombra (al empezar tu turno, daño igual al ${Math.round(M_.p_drow.pct * 100)} % de los recursos del rival, máximo ${M_.p_drow.max}) y el rival no puede cambiar cartas en su próximo turno. ${PKA_END}`, cmP(8, 0, 8), Z, [0, 0, 0, 0, 0, 0, 20, 0], { ...KA, myth: 'p_drow', principe: 'drow' }],
  584: ['Sobrecarga', `Ataque del príncipe: daño 20. Taller del aprendiz: ${M_.p_gnomo.turns} turnos de Fábrica (al empezar tu turno sale al azar un trabajador, recursos, un cañonazo o un dron); el primero lo elegís vos. ${PKA_END}`, cmP(0, 8, 8), Z, [0, 0, 0, 0, 0, 0, 20, 0], { ...KA, myth: 'p_gnomo', principe: 'gnomo' }],
  585: ['Tromba del cachorro', `Ataque del príncipe: daño 20. Grito de la manada: ${M_.p_orco.turns} turnos tus cartas que hacen daño pegan +${M_.p_orco.add}; soldados +${M_.p_orco.recruit}. ${PKA_END}`, cmP(3, 9, 0), [0, 0, M_.p_orco.recruit, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 20, 0], { ...KA, myth: 'p_orco', principe: 'orco' }],
};
export const PRINCE_MYTHIC = new Set(Object.keys(PRINCE_CARDS).map(Number));
export const princeOfCard = (id) => PRINCE_CARDS[id]?.[5]?.principe || null;

// grupos usados por reglas (trampas) y por las animaciones
export const ARROW_IDS = new Set([2, 6, 8, 83, 84, 90, 137]);
export const MELEE_IDS = new Set([1, 4, 7, 39, 47, 112, 114, 115, 117, 99, 93, 76, 53, 121, 178, 180, 181, 182, 183, 184, 185]); // las míticas son cargas del rey
