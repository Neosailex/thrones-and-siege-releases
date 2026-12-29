// Cartas de PRÍNCIPE y de MAESTRÍA del PvP (S03 27/12, Juan; docs/pvp-progreso.md §2 y §6, diseño y números en docs/cartas/principe-edric.md).
// Rangos fijos (no chocan con la campaña, que usa 190-637 y 1000+):
//   700-819  cartas de príncipe: 20 por príncipe, en el orden humano, enano, elfo, drow, gnomo, orco
//            (humano/Edric 700-719: 700-709 de raza "la hazaña", 710-719 normales para cualquier raza "el legado del reino humano")
//   820-867  cartas de maestría: 8 por raza, 2 en los niveles 5, 10 y 15 y 20 (humano 820-827)
// Se desbloquean: las de príncipe JUNTAS al ganar PRINCIPE_META (50) partidas con esa raza; las de maestría con el nivel de la raza.
// Los mazos siguen siendo arrays de cantidades (índice id-1): NCARDS llega hasta 867 y isPvpCard dice qué ids valen en el PvP.
// [nombre, texto, costo, propio, rival, efecto]  · efecto { k: 'pr', pr: '<mecánica>', ... } (la maneja engine.js: prVectors/prPost/prTurn)
const Z = [0, 0, 0, 0, 0, 0, 0, 0];
const c = (b = 0, w = 0, cr = 0) => [0, b, 0, w, 0, cr, 0, 0];
const s = ({ b = 0, w = 0, cr = 0, bu = 0, so = 0, ma = 0, wall = 0, castle = 0 } = {}) => [bu, b, so, w, ma, cr, wall, castle];
const o = ({ dmg = 0, direct = 0 } = {}) => [0, 0, 0, 0, 0, 0, dmg, direct];

export const PR_CARDS = {
  // ── Edric, de raza (solo humanos): LA HAZAÑA — todo o nada, apuestas y heroísmo cuando vas perdiendo (lo que Aldric nunca hizo)
  700: ['Carga del heredero', 'Daño 24. Si el muro rival tiene 20 o más, la carga choca y perdés 6 de tu muro', c(0, 17), Z, o({ dmg: 24 }), { k: 'pr', pr: 'carga', wall: 20, back: 6 }],
  701: ['Doble o nada', 'Apuesta: tu próximo turno, tu primera carta de daño pega el doble; si no jugás ninguna, perdés 8 armas', c(0, 0, 6), Z, Z, { k: 'pr', pr: 'doble', lose: 8 }],
  702: ['Desafío', 'Daño 6. Si el rival no te hace daño en su próximo turno, al empezar el tuyo daño 8 más', c(0, 10), Z, o({ dmg: 6 }), { k: 'pr', pr: 'desafio', dmg: 8 }],
  703: ['Último bastión', 'Castillo +7 y muro +3; el doble si tu castillo está debajo de 20', c(14), s({ castle: 7, wall: 3 }), Z, { k: 'pr', pr: 'bastion', under: 20 }],
  704: ['Juramento de sangre', 'Pagás 10 de castillo: soldados +1 y constructores +1', [0, 0, 0, 4, 0, 0, 0, 10], s({ so: 1, bu: 1 }), Z, { k: 'pr', pr: 'juramento' }],
  705: ['Contra viento y marea', 'Daño 9, +1 por cada 4 de castillo que el rival te lleva (hasta +12)', c(0, 12), Z, o({ dmg: 9 }), { k: 'pr', pr: 'marea', per: 4, max: 12 }],
  706: ['A todo o nada', 'Gastás TODOS tus cristales: daño igual a los cristales gastados (hasta 26). Hacen falta 8 o más', c(), Z, Z, { k: 'pr', pr: 'allin', min: 8, max: 26 }],
  707: ['Escudero valiente', 'Soldados +1; si vas perdiendo (el rival te lleva 10 o más de castillo), además constructores +1', c(0, 9), s({ so: 1 }), Z, { k: 'pr', pr: 'escudero', gap: 10 }],
  708: ['Estandarte de Edric', '3 turnos, al empezar tu turno: si tu castillo es menor que el del rival, castillo +5 y daño 5; si no, muro +4', c(7, 0, 7), Z, Z, { k: 'pr', pr: 'estandarte', turns: 3, castle: 5, dmg: 5, wall: 4 }],
  709: ['La gran hazaña', 'Daño 25. Si deja el muro rival en 0, además 12 directo al castillo; si no, tu muro queda en 0', c(0, 14, 14), Z, o({ dmg: 25 }), { k: 'pr', pr: 'hazana', direct: 12 }],
  // ── Edric, normales (cualquier raza): EL LEGADO DEL REINO HUMANO — economía y estabilidad, con mecánicas que no existían
  710: ['Banca del reino', 'Depositás 10 de tu recurso que más tenés; al empezar tu próximo turno te vuelven 15', c(), Z, Z, { k: 'pr', pr: 'banca', put: 10, back: 15, turns: 1 }],
  711: ['Seguro de obra', 'Trampa: la próxima vez que una carta rival te baje el castillo, te devuelven lo perdido en ladrillos y armas (hasta 20)', c(4), Z, Z, { k: 'trap', t: 'insurance', pr: 'seguro', max: 20 }],
  712: ['Mercado de canje', 'Tus ladrillos, armas y cristales quedan parejos (su promedio) y +2 de cada', c(0, 0, 3), s({ b: 2, w: 2, cr: 2 }), Z, { k: 'pr', pr: 'canje' }],
  713: ['Ruta comercial', '3 turnos: +2 de ladrillos, armas y cristales al empezar tu turno', c(4, 4, 4), Z, Z, { k: 'pr', pr: 'ruta', turns: 3, n: 2 }],
  714: ['Tesorería real', 'Castillo +1 por cada 5 recursos que te queden (hasta +12)', c(0, 0, 4), Z, Z, { k: 'pr', pr: 'tesoreria', per: 5, max: 12 }],
  715: ['Caja fuerte', 'Muro +3. 3 turnos: el rival no te puede quitar recursos ni trabajadores', c(9), s({ wall: 3 }), Z, { k: 'pr', pr: 'caja', turns: 3 }],
  716: ['Pacto de no agresión', 'Hasta el final del próximo turno del rival, nadie puede jugar cartas de daño', c(0, 0, 7), Z, Z, { k: 'pr', pr: 'pacto' }],
  717: ['Interés compuesto', '+1 de ladrillos, armas y cristales por cada 5 que tengas de ese recurso (hasta +5 cada uno)', c(0, 0, 2), Z, Z, { k: 'pr', pr: 'interes', per: 5, max: 5 }],
  718: ['Obras públicas', 'Castillo +5 y muro +5; el doble si tenés más constructores que el rival', c(11), s({ castle: 5, wall: 5 }), Z, { k: 'pr', pr: 'obras' }],
  719: ['Paz del reino', 'Muro +10. Hasta tu próximo turno, ningún golpe te deja el castillo debajo de 10 (si tenés menos, no baja más)', c(6, 0, 2), s({ wall: 10 }), Z, { k: 'pr', pr: 'paz', floor: 10 }],
  // ── Maestría humana (solo humanos): el estilo de la raza (economía, adaptación); niveles 5, 10, 15, 20
  820: ['Jornada doble', 'Tus trabajadores producen otra vez ahora', c(0, 0, 4), Z, Z, { k: 'pr', pr: 'jornada' }],
  821: ['Aprendices', '+1 del trabajador que menos tenés (si empatan, constructor)', c(3, 3, 3), Z, Z, { k: 'pr', pr: 'aprendices' }],
  822: ['Plaza mayor', 'Castillo +6, muro +6 y +2 de ladrillos, armas y cristales', c(10, 0, 10), s({ castle: 6, wall: 6, b: 2, w: 2, cr: 2 }), Z],
  823: ['Leva del pueblo', 'Soldados +1; +1 más si tu castillo tiene 50 o más', c(0, 10), s({ so: 1 }), Z, { k: 'pr', pr: 'leva', castle: 50 }],
  824: ['Graneros', 'Muro +2 por cada constructor que tengas (hasta +14)', c(7), Z, Z, { k: 'pr', pr: 'graneros', per: 2, max: 14 }],
  825: ['Mercenarios del gremio', 'Daño 6, +3 por cada recurso tuyo (ladrillos, armas, cristales) que tenga 20 o más', c(0, 9), Z, o({ dmg: 6 }), { k: 'pr', pr: 'gremio', per: 3, at: 20 }],
  826: ['Cosecha del reino', '3 turnos: al empezar tu turno, +3 del recurso que menos tenés y muro +2', c(5, 0, 5), Z, Z, { k: 'pr', pr: 'cosecha', turns: 3, n: 3, wall: 2 }],
  827: ['Consejo del reino', 'Tu recurso más bajo y el del medio suben hasta el más alto (hasta +10 cada uno)', c(0, 0, 6), Z, Z, { k: 'pr', pr: 'consejo', max: 10 }],
  // ════════ Brannor (enano), de raza: LA FORJA DE GUERRA — daño que sale de tu muro, runas que explotan, martillo que rebota
  720: ['Muralla ariete', 'Daño igual a la mitad de tu muro (hasta 25); tu muro −5', c(4, 6), s({ wall: -5 }), Z, { k: 'pr', pr: 'gen', scale: [{ f: 'wall', per: 2, max: 25, to: 'o6' }] }],
  721: ['Runa explosiva', 'Trampa: cuando el rival te ataque, la runa explota: daño 12 al rival', c(6, 0, 4), Z, Z, { k: 'trap', t: 'prBomb', pr: 'trampa', dmg: 12 }],
  722: ['Martillo que rebota', 'Daño 10; si deja el muro rival en 0, rebota: 6 directo al castillo', c(0, 11), Z, o({ dmg: 10 }), { k: 'pr', pr: 'gen', bounce: 6 }],
  723: ['Fragua de guerra', 'Soldados +1 y armas +2 por cada 10 de tu muro (hasta +10)', c(9), s({ so: 1 }), Z, { k: 'pr', pr: 'gen', scale: [{ f: 'wall', per: 10, k: 2, max: 10, to: 's3' }] }],
  724: ['Bastión que avanza', 'Muro +6 y daño 6', c(9, 4), s({ wall: 6 }), o({ dmg: 6 })],
  725: ['Escudo de picas', '2 turnos: cada vez que el rival te pega, recibe 4 de daño', c(6, 6), Z, Z, { k: 'pr', pr: 'gen', effect: { e: 'picas', turns: 2, n: 4 } }],
  726: ['Avalancha de piedra', 'Daño 12; 18 si tu muro es mayor que el del rival', c(10, 4), Z, o({ dmg: 12 }), { k: 'pr', pr: 'gen', cond: [{ c: 'myWallGtO', add: { o6: 6 } }] }],
  727: ['Runas de guerra', '3 turnos: al empezar tu turno, daño 4 al rival', c(5, 0, 6), Z, Z, { k: 'pr', pr: 'gen', effect: { e: 'tick', id: 'runasGuerra', turns: 3, o: [0, 0, 0, 0, 0, 0, 4, 0] } }],
  728: ['Martillo de Brannor', 'Daño 14; si tenés 30 o más de muro, daño 24 y tu muro −6', c(0, 14), Z, o({ dmg: 14 }), { k: 'pr', pr: 'gen', cond: [{ c: 'myWallGe', n: 30, add: { o6: 10, s6: -6 } }] }],
  729: ['Ariete de la montaña', 'Daño igual a tu muro (hasta 28); tu muro queda en la mitad', c(5, 10, 5), Z, Z, { k: 'pr', pr: 'gen', scale: [{ f: 'wall', per: 1, max: 28, to: 'o6' }], wallHalf: true }], // (Juan 28/12) tope 28 (antes 40): el dragón, el gólem y los reyes siempre pegan más
  // ── Brannor, normales: el legado enano (muralla y torre para los que siempre reciben)
  730: ['Torre de vigía', 'Castillo +4 y muro +4; el próximo ataque rival pega 3 menos', c(9), s({ castle: 4, wall: 4 }), Z, { k: 'pr', pr: 'gen', guard: 3 }],
  731: ['Muro de contención', 'Muro +10; hasta tu próximo turno, tu muro no baja de 6', c(10), s({ wall: 10 }), Z, { k: 'pr', pr: 'gen', wallFloor: 6 }],
  732: ['Contrafuertes', 'Muro +2 por cada 10 de tu castillo (hasta +12)', c(7), Z, Z, { k: 'pr', pr: 'gen', scale: [{ f: 'castle', per: 10, k: 2, max: 12, to: 's6' }] }],
  733: ['Torre doble', 'Castillo +7; +7 más si tu muro tiene 15 o más', c(11), s({ castle: 7 }), Z, { k: 'pr', pr: 'gen', cond: [{ c: 'myWallGe', n: 15, add: { s7: 7 } }] }],
  734: ['Albañiles de la montaña', 'Constructores +1 y muro +4', c(12), s({ bu: 1, wall: 4 }), Z],
  735: ['Piedra viva', '3 turnos: muro +3 al empezar tu turno', c(7), Z, Z, { k: 'pr', pr: 'gen', effect: { e: 'tick', id: 'piedraViva', turns: 3, s: [0, 0, 0, 0, 0, 0, 3, 0] } }],
  736: ['Reparación de urgencia', 'Muro +1 por cada 1 de daño que recibiste en el último turno rival (hasta +15)', c(6), Z, Z, { k: 'pr', pr: 'gen', scale: [{ f: 'lastDmg', per: 1, max: 15, to: 's6' }] }],
  737: ['Almenas', 'Muro +6. 2 turnos: los ataques del rival pegan 2 menos', c(9), s({ wall: 6 }), Z, { k: 'pr', pr: 'gen', effect: { e: 'almenas', turns: 2, n: 2 } }],
  738: ['Foso profundo', 'Trampa: el próximo ataque rival pega la mitad', c(6), Z, Z, { k: 'trap', t: 'prHalf', pr: 'trampa' }],
  739: ['Fortaleza de Kazdur', 'Muro +10 y castillo +8', c(17), s({ wall: 10, castle: 8 }), Z],
  // ════════ Lyriel (elfo), de raza: LA RAÍZ — muros vivos que crecen solos, castillo que se regenera, escudos de corteza
  740: ['Muro de raíces', 'Muro +4 y 3 turnos: muro +2 al empezar tu turno', c(4, 0, 4), s({ wall: 4 }), Z, { k: 'pr', pr: 'gen', effect: { e: 'tick', id: 'raices', turns: 3, s: [0, 0, 0, 0, 0, 0, 2, 0] } }],
  741: ['Escudo de corteza', 'Muro +4; el próximo ataque rival no te baja el castillo: solo el muro', c(0, 0, 4), s({ wall: 4 }), Z, { k: 'pr', pr: 'gen', bark: true }],
  742: ['Savia', '4 turnos: castillo +2 al empezar tu turno', c(0, 0, 5), Z, Z, { k: 'pr', pr: 'gen', effect: { e: 'tick', id: 'savia', turns: 4, s: [0, 0, 0, 0, 0, 0, 0, 2] } }],
  743: ['Raíz profunda', 'Castillo +6 y muro +6', c(6, 0, 6), s({ castle: 6, wall: 6 }), Z],
  744: ['Árbol madre', 'Castillo +3 por cada mago (hasta +15)', c(0, 0, 10), Z, Z, { k: 'pr', pr: 'gen', scale: [{ f: 'mage', per: 1, k: 3, max: 15, to: 's7' }] }],
  745: ['Enredadera', 'Trampa: cuando el rival te ataque, pierde 1 soldado y 4 armas', c(0, 0, 3), Z, Z, { k: 'trap', t: 'prVines', pr: 'trampa' }],
  746: ['Bosque que sana', 'Castillo +1 por cada 1 de daño que recibiste en el último turno rival (hasta +12)', c(0, 0, 4), Z, Z, { k: 'pr', pr: 'gen', scale: [{ f: 'lastDmg', per: 1, max: 12, to: 's7' }] }],
  747: ['Guardianes del bosque', 'Muro +8; si tu castillo es menor que el del rival, castillo +4 también', c(4, 0, 8), s({ wall: 8 }), Z, { k: 'pr', pr: 'gen', cond: [{ c: 'behind', add: { s7: 4 } }] }],
  748: ['Corazón del bosque', '3 turnos: castillo +3 y muro +3 al empezar tu turno', c(5, 0, 10), Z, Z, { k: 'pr', pr: 'gen', effect: { e: 'tick', id: 'corazon', turns: 3, s: [0, 0, 0, 0, 0, 0, 3, 3] } }],
  749: ['Raíz eterna', 'Castillo +12 y muro +12; 3 turnos: castillo +2 al empezar tu turno', c(8, 0, 16), s({ castle: 12, wall: 12 }), Z, { k: 'pr', pr: 'gen', effect: { e: 'tick', id: 'eterna', turns: 3, s: [0, 0, 0, 0, 0, 0, 0, 2] } }],
  // ── Lyriel, normales: el legado élfico (puntería, flechas y magia del bosque)
  750: ['Flecha certera', 'Daño 7 directo al castillo', c(0, 6, 4), Z, o({ direct: 7 })],
  751: ['Lluvia de flechas', 'Daño 3 por cada soldado (hasta 15)', c(0, 10), Z, Z, { k: 'pr', pr: 'gen', scale: [{ f: 'recruit', per: 1, k: 3, max: 15, to: 'o6' }] }],
  752: ['Ojo del halcón', 'Tu próxima carta de daño pega +5', c(0, 0, 4), Z, Z, { k: 'pr', pr: 'gen', nextDmg: 5 }],
  753: ['Danza de las hojas', 'Este turno podés cambiar 2 cartas más', c(0, 0, 2), s({ cr: 1 }), Z, { k: 'pr', pr: 'gen', cycle: 2 }],
  754: ['Magia del bosque', 'Magos +1 y cristales +3', c(0, 0, 13), s({ ma: 1, cr: 3 }), Z],
  755: ['Puntería', '3 turnos: tus cartas de daño pegan +2', c(0, 4, 4), Z, Z, { k: 'pr', pr: 'gen', effect: { e: 'howl', turns: 3, add: 2 } }],
  756: ['Flecha de plata', 'Daño 6 y 5 directo al castillo', c(0, 9, 3), Z, o({ dmg: 6, direct: 5 })],
  757: ['Brisa ladrona', 'El rival pierde 5 de su recurso que más tiene y vos ganás 4 cristales', c(0, 0, 5), s({ cr: 4 }), Z, { k: 'pr', pr: 'gen', oLoseTop: 5 }],
  758: ['Arquero élfico', 'Soldados +1 y daño 4', c(0, 11), s({ so: 1 }), o({ dmg: 4 })],
  759: ['Luna llena', '2 turnos: al empezar tu turno, daño 6 al rival', c(0, 0, 9), Z, Z, { k: 'pr', pr: 'gen', effect: { e: 'tick', id: 'luna', turns: 2, o: [0, 0, 0, 0, 0, 0, 6, 0] } }],
  // ════════ Zaeryn (drow), de raza: EL ATAQUE DE FRENTE — golpes directos sin truco, la fortaleza de sombras, el duelo de honor
  760: ['Golpe de frente', 'Daño 12', c(0, 10), Z, o({ dmg: 12 })],
  761: ['Estocada', 'Daño 8 directo al castillo', c(0, 11), Z, o({ direct: 8 })],
  762: ['Fortaleza de sombras', 'Castillo +8 y muro +6', c(14), s({ castle: 8, wall: 6 }), Z],
  763: ['Duelo de honor', 'Daño 10; si el rival tiene una trampa puesta, se la rompés y daño 16', c(0, 11), Z, o({ dmg: 10 }), { k: 'pr', pr: 'gen', cond: [{ c: 'oTrap', add: { o6: 6 } }], breakTrap: true }],
  764: ['Muralla negra', 'Muro +8 y castillo +4', c(11), s({ wall: 8, castle: 4 }), Z],
  765: ['Carga drow', 'Daño 6 y soldados +1', c(0, 13), s({ so: 1 }), o({ dmg: 6 })],
  766: ['Torre de obsidiana', 'Castillo +12; +4 más si el rival tiene más soldados que vos', c(14), s({ castle: 12 }), Z, { k: 'pr', pr: 'gen', cond: [{ c: 'oMoreSoldiers', add: { s7: 4 } }] }],
  767: ['Filo honesto', 'Daño 3 por cada soldado (hasta 18)', c(0, 8), Z, Z, { k: 'pr', pr: 'gen', scale: [{ f: 'recruit', per: 1, k: 3, max: 18, to: 'o6' }] }],
  768: ['Desafío de Zaeryn', 'Daño 8. 2 turnos: el rival no puede poner trampas ni jugar cartas que te quitan recursos', c(0, 8, 4), Z, o({ dmg: 8 }), { k: 'pr', pr: 'gen', honor: 2 }],
  769: ['Hoja de la casa Vaelith', 'Daño 11 y 11 directo al castillo', c(0, 14, 8), Z, o({ dmg: 11, direct: 11 })],
  // ── Zaeryn, normales: el legado drow (veneno, robo y sabotaje para los que juegan limpio)
  770: ['Veneno lento', '3 turnos: el rival pierde 3 de castillo al empezar su turno', c(0, 0, 8), Z, Z, { k: 'pr', pr: 'gen', effect: { e: 'tick', id: 'veneno', on: 'rival', turns: 3, o: [0, 0, 0, 0, 0, 0, 0, 3] } }],
  771: ['Robo nocturno', 'Le sacás hasta 5 armas al rival y te las quedás', c(0, 0, 4), Z, Z, { k: 'pr', pr: 'gen', steal: { weapon: 5 } }],
  772: ['Telaraña pegajosa', 'El rival no puede cambiar cartas en su próximo turno y pierde 3 cristales', c(0, 0, 4), Z, [0, 0, 0, 0, 0, 3, 0, 0], { k: 'pr', pr: 'gen', web: true }],
  773: ['Daga envenenada', 'Daño 5 y el rival pierde 2 de ladrillos, armas y cristales', c(0, 6, 4), Z, [0, 2, 0, 2, 0, 2, 5, 0]],
  774: ['Sabotaje del muro', 'El muro rival −9 (no pasa al castillo)', c(0, 0, 7), Z, Z, { k: 'pr', pr: 'gen', wallOnly: 9 }],
  775: ['Soborno', 'El rival pierde 8 de su recurso que más tiene', c(0, 0, 6), Z, Z, { k: 'pr', pr: 'gen', oLoseTop: 8 }],
  776: ['Celada de sombras', 'Trampa: la próxima carta de daño del rival no pega y vos ganás 4 armas', c(0, 6, 4), Z, Z, { k: 'trap', t: 'prBlock', pr: 'trampa' }],
  777: ['Ladrón de magos', 'El rival pierde 1 mago', c(0, 0, 13), Z, [0, 0, 0, 0, 1, 0, 0, 0]],
  778: ['Sombra que acecha', 'Daño 4 y tu próxima carta de daño pega +4', c(0, 5, 3), Z, o({ dmg: 4 }), { k: 'pr', pr: 'gen', nextDmg: 4 }],
  779: ['Noche sin luna', 'El rival no produce recursos en su próximo turno', c(0, 0, 10), Z, Z, { k: 'pr', pr: 'gen', effect: { e: 'noprod', on: 'rival', turns: 1 } }],
  // ════════ Bolto (gnomo), de raza: LO SEGURO — cartas sin azar, reparar, planos que abaratan la próxima carta
  780: ['Planos', 'Tu próxima carta cuesta 3 menos de cada recurso', c(0, 0, 2), Z, Z, { k: 'pr', pr: 'gen', planos: 3, n: 1 }],
  781: ['Reparación', 'Castillo +4; +1 más por cada máquina que jugaste en la partida (hasta +10)', c(6, 0, 4), s({ castle: 4 }), Z, { k: 'pr', pr: 'gen', scale: [{ f: 'machines', per: 1, max: 10, to: 's7' }] }],
  782: ['Torno', 'Convertís 8 armas en 6 ladrillos y 6 cristales', c(0, 8), s({ b: 6, cr: 6 }), Z],
  783: ['Calibrar', 'Tu próxima máquina pega +6', c(0, 0, 3), Z, Z, { k: 'pr', pr: 'gen', nextMachine: 6 }],
  784: ['Cañón de precisión', 'Daño 13', c(0, 8, 6), Z, o({ dmg: 13 })],
  785: ['Mantenimiento', '3 turnos: castillo +2 y muro +2 al empezar tu turno', c(4, 0, 6), Z, Z, { k: 'pr', pr: 'gen', effect: { e: 'tick', id: 'mantenimiento', turns: 3, s: [0, 0, 0, 0, 0, 0, 2, 2] } }],
  786: ['Planos maestros', 'Tus próximas 2 cartas cuestan 2 menos de cada recurso', c(0, 0, 3), Z, Z, { k: 'pr', pr: 'gen', planos: 2, n: 2 }],
  787: ['Prototipo seguro', 'Daño 8 y muro +4', c(4, 8), s({ wall: 4 }), o({ dmg: 8 })],
  788: ['Fábrica en orden', '3 turnos: armas +3 y cristales +3 al empezar tu turno', c(4, 0, 8), Z, Z, { k: 'pr', pr: 'gen', effect: { e: 'tick', id: 'fabrica', turns: 3, s: [0, 0, 0, 3, 0, 3, 0, 0] } }],
  789: ['Gran autómata de Bolto', 'Daño 20 y castillo +10', c(8, 10, 10), s({ castle: 10 }), o({ dmg: 20 })],
  // ── Bolto, normales: el legado gnomo (inventos y máquinas para los demás)
  790: ['Ballesta automática', '3 turnos: al empezar tu turno, daño 3 al rival', c(0, 4, 4), Z, Z, { k: 'pr', pr: 'gen', effect: { e: 'tick', id: 'ballesta', turns: 3, o: [0, 0, 0, 0, 0, 0, 3, 0] } }],
  791: ['Generador de cristal', '3 turnos: cristales +3 al empezar tu turno', c(4, 0, 4), Z, Z, { k: 'pr', pr: 'gen', effect: { e: 'tick', id: 'generador', turns: 3, s: [0, 0, 0, 0, 0, 3, 0, 0] } }],
  792: ['Lente de aumento', 'Tu próxima carta de daño pega +4 y cuesta 2 menos de cada recurso', c(0, 0, 3), Z, Z, { k: 'pr', pr: 'gen', nextDmg: 4, planos: 2, n: 1 }],
  793: ['Mina de gnomo', 'Trampa: cuando el rival te ataque, recibe 8 de daño', c(4, 0, 4), Z, Z, { k: 'trap', t: 'prBomb', pr: 'trampa', dmg: 8 }],
  794: ['Resorte', 'Ladrillos +4', c(0, 2), s({ b: 4 }), Z],
  795: ['Invento útil', 'Si tenés menos constructores que el rival, constructores +1; si no, ladrillos +8', c(10), Z, Z, { k: 'pr', pr: 'gen', cond: [{ c: 'fewerBuilders', add: { s0: 1 }, else: { s1: 8 } }] }],
  796: ['Engranajes', 'Magos +1 y cristales +2', c(0, 0, 14), s({ ma: 1, cr: 2 }), Z],
  797: ['Escudo mecánico', 'El próximo ataque rival pega 6 menos', c(5, 0, 3), Z, Z, { k: 'pr', pr: 'gen', guard: 6 }],
  798: ['Taladro', 'Daño 6 y 6 directo al castillo', c(0, 8, 4), Z, o({ dmg: 6, direct: 6 })],
  799: ['Reloj de engranajes', 'Tu próximo turno producís el doble', c(0, 0, 6), Z, Z, { k: 'pr', pr: 'gen', prodNext: 2 }],
  // ════════ Grukk (orco), de raza: EL AGUANTE — empalizadas de hueso, furia que cura, contraataque
  800: ['Empalizada de hueso', 'Muro +8. 2 turnos: el que te pega recibe 2', c(8), s({ wall: 8 }), Z, { k: 'pr', pr: 'gen', effect: { e: 'picas', turns: 2, n: 2 } }],
  801: ['Furia que cura', 'Castillo +4; +6 más si en el último turno rival te pegaron 8 o más', c(0, 7), s({ castle: 4 }), Z, { k: 'pr', pr: 'gen', cond: [{ c: 'lastDmgGe', n: 8, add: { s7: 6 } }] }],
  802: ['Contraataque', 'Trampa: cuando el rival te ataque, le devolvés la mitad del daño', c(0, 8), Z, Z, { k: 'trap', t: 'prCounter', pr: 'trampa' }],
  803: ['Piel dura', '2 turnos: los ataques del rival pegan 3 menos', c(4, 6), Z, Z, { k: 'pr', pr: 'gen', effect: { e: 'almenas', turns: 2, n: 3 } }],
  804: ['Guardia del clan', 'Soldados +1 y muro +5', c(4, 10), s({ so: 1, wall: 5 }), Z],
  805: ['Rugido de aguante', 'Castillo +8', c(0, 10), s({ castle: 8 }), Z],
  806: ['Sangre fría', 'Si tu castillo es menor que el del rival, castillo +10; si no, armas +6', c(0, 6), Z, Z, { k: 'pr', pr: 'gen', cond: [{ c: 'behind', add: { s7: 10 }, else: { s3: 6 } }] }],
  807: ['Muro de escudos', 'Muro +10', c(0, 12), s({ wall: 10 }), Z],
  808: ['Tótem del aguante', '3 turnos: al empezar tu turno, castillo +3 y el rival pierde 2 armas', c(4, 8), Z, Z, { k: 'pr', pr: 'gen', effect: { e: 'tick', id: 'totem', turns: 3, s: [0, 0, 0, 0, 0, 0, 0, 3], o: [0, 0, 0, 2, 0, 0, 0, 0] } }],
  809: ['Grukk resiste', 'Castillo +12 y muro +12; hasta tu próximo turno los ataques te pegan la mitad', c(10, 10), s({ castle: 12, wall: 12 }), Z, { k: 'pr', pr: 'gen', halfHits: true }],
  // ── Grukk, normales: el legado orco (daño rápido y sostenido para los que construyen)
  810: ['Golpe rápido', 'Daño 5', c(0, 6), Z, o({ dmg: 5 })],
  811: ['Horda pequeña', 'Daño 2 por cada soldado (hasta 12)', c(0, 7), Z, Z, { k: 'pr', pr: 'gen', scale: [{ f: 'recruit', per: 1, k: 2, max: 12, to: 'o6' }] }],
  812: ['Saqueo', 'Daño 6 y armas +4', c(0, 9), s({ w: 4 }), o({ dmg: 6 })],
  813: ['Tambores lejanos', '3 turnos: al empezar tu turno, daño 3 al rival', c(0, 8), Z, Z, { k: 'pr', pr: 'gen', effect: { e: 'tick', id: 'tambores', turns: 3, o: [0, 0, 0, 0, 0, 0, 3, 0] } }],
  814: ['Hacha arrojadiza', 'Daño 8; 12 si el muro rival tiene menos de 10', c(0, 9), Z, o({ dmg: 8 }), { k: 'pr', pr: 'gen', cond: [{ c: 'oWallLt', n: 10, add: { o6: 4 } }] }],
  815: ['Embestida', 'Daño 10 y tu muro −3', c(0, 8), s({ wall: -3 }), o({ dmg: 10 })],
  816: ['Grito de guerra', 'Tus próximas 2 cartas de daño pegan +3', c(0, 4), Z, Z, { k: 'pr', pr: 'gen', nextDmg: 3, n: 2 }],
  817: ['Carga del jabalí', 'Daño 8; 16 si el rival no tiene muro', c(0, 9), Z, o({ dmg: 8 }), { k: 'pr', pr: 'gen', cond: [{ c: 'oWallLt', n: 1, add: { o6: 8 } }] }], // (Juan 28/12) antes daño 12 = Arqueros
  818: ['Sed de sangre', 'Daño 7; 12 si el rival tiene menos castillo que vos', c(0, 9), Z, o({ dmg: 7 }), { k: 'pr', pr: 'gen', cond: [{ c: 'ahead', add: { o6: 5 } }] }],
  819: ['Asedio sin fin', '4 turnos: al empezar tu turno, daño 4 al rival', c(0, 10, 6), Z, Z, { k: 'pr', pr: 'gen', effect: { e: 'tick', id: 'asedio', turns: 4, o: [0, 0, 0, 0, 0, 0, 4, 0] } }],
  // ════════ Maestría de las otras razas (niveles 5, 5, 10, 10, 15, 15, 20, 20), con el estilo de cada una
  828: ['Vena de mineral', 'Ladrillos +2 por cada constructor (hasta +12)', c(0, 0, 3), Z, Z, { k: 'pr', pr: 'gen', scale: [{ f: 'builder', per: 1, k: 2, max: 12, to: 's1' }] }],
  829: ['Argamasa enana', 'Muro +7', c(6), s({ wall: 7 }), Z],
  830: ['Guardia de piedra', 'Muro +6 y el próximo ataque rival pega 2 menos', c(8), s({ wall: 6 }), Z, { k: 'pr', pr: 'gen', guard: 2 }],
  831: ['Cantero mayor', 'Constructores +1 y ladrillos +3', c(11), s({ bu: 1, b: 3 }), Z],
  832: ['Torre de runas', 'Castillo +8 y muro +4', c(13), s({ castle: 8, wall: 4 }), Z],
  833: ['Martillo de la forja', 'Daño 8; +4 si tu muro tiene 25 o más', c(4, 7), Z, o({ dmg: 8 }), { k: 'pr', pr: 'gen', cond: [{ c: 'myWallGe', n: 25, add: { o6: 4 } }] }],
  834: ['Salón de Kazdur', 'Castillo +6 y 3 turnos: muro +2 al empezar tu turno', c(12), s({ castle: 6 }), Z, { k: 'pr', pr: 'gen', effect: { e: 'tick', id: 'salon', turns: 3, s: [0, 0, 0, 0, 0, 0, 2, 0] } }],
  835: ['Muralla eterna', 'Muro +14; hasta tu próximo turno, tu muro no baja de 8', c(14), s({ wall: 14 }), Z, { k: 'pr', pr: 'gen', wallFloor: 8 }],
  836: ['Rocío', 'Cristales +5 y castillo +2', c(0, 0, 1), s({ cr: 5, castle: 2 }), Z],
  837: ['Flecha rápida', 'Daño 6', c(0, 3), Z, o({ dmg: 6 })],
  838: ['Hechizo de luz', 'Castillo +5 y cristales +3', c(0, 0, 5), s({ castle: 5, cr: 3 }), Z],
  839: ['Cazadora', 'Soldados +1 y armas +3', c(0, 12), s({ so: 1, w: 3 }), Z],
  840: ['Flecha encantada', 'Daño 9; 4 de eso directo al castillo', c(0, 6, 5), Z, o({ dmg: 5, direct: 4 })],
  841: ['Círculo de druidas', 'Magos +1 y castillo +3', c(0, 0, 9), s({ ma: 1, castle: 3 }), Z],
  842: ['Tormenta de hojas', '3 turnos: al empezar tu turno, daño 5 al rival', c(0, 4, 6), Z, Z, { k: 'pr', pr: 'gen', effect: { e: 'tick', id: 'hojas', turns: 3, o: [0, 0, 0, 0, 0, 0, 5, 0] } }],
  843: ['Arco de Aelwyn', 'Daño 14; 18 si tenés 3 o más soldados', c(0, 10, 4), Z, o({ dmg: 14 }), { k: 'pr', pr: 'gen', cond: [{ c: 'recruitGe', n: 3, add: { o6: 4 } }] }],
  844: ['Susurro', 'El rival pierde 4 cristales', c(0, 0, 3), Z, [0, 0, 0, 0, 0, 4, 0, 0]],
  845: ['Ganzúa', 'Le sacás hasta 4 ladrillos al rival y te los quedás', c(0, 0, 3), Z, Z, { k: 'pr', pr: 'gen', steal: { brick: 4 } }],
  846: ['Hoja de sombra', 'Daño 6 y el rival pierde 3 armas', c(0, 5, 4), Z, [0, 0, 0, 3, 0, 0, 6, 0]],
  847: ['Espía de la casa', 'Magos +1 y el rival pierde 2 cristales', c(0, 0, 14), s({ ma: 1 }), [0, 0, 0, 0, 0, 2, 0, 0]],
  848: ['Veneno de araña', '2 turnos: el rival pierde 4 de castillo al empezar su turno', c(0, 0, 9), Z, Z, { k: 'pr', pr: 'gen', effect: { e: 'tick', id: 'arana2', on: 'rival', turns: 2, o: [0, 0, 0, 0, 0, 0, 0, 4] } }],
  849: ['Saqueo silencioso', 'El rival pierde 6 de su recurso que más tiene y vos ganás 3 armas', c(0, 0, 7), s({ w: 3 }), Z, { k: 'pr', pr: 'gen', oLoseTop: 6 }],
  850: ['Trono de araña', 'Castillo +8; el rival pierde 3 de cada recurso', c(4, 0, 12), s({ castle: 8 }), [0, 3, 0, 3, 0, 3, 0, 0]],
  851: ['Corte de Vaelith', 'Daño 10 y el rival pierde 1 soldado', c(0, 10, 6), Z, [0, 0, 1, 0, 0, 0, 10, 0]],
  852: ['Tuerca', 'Ladrillos +3 y cristales +3', c(0, 4), s({ b: 3, cr: 3 }), Z],
  853: ['Bobina', 'Cristales +2 por cada mago (hasta +12)', c(0, 2), Z, Z, { k: 'pr', pr: 'gen', scale: [{ f: 'mage', per: 1, k: 2, max: 12, to: 's5' }] }],
  854: ['Ingeniero jefe', 'Constructores +1 y cristales +3', c(4, 0, 8), s({ bu: 1, cr: 3 }), Z],
  855: ['Cañoncito', 'Daño 9', c(0, 4, 4), Z, o({ dmg: 9 })],
  856: ['Escudo de chispas', 'Muro +6. Trampa: cuando el rival te ataque, recibe 5 de daño', c(6, 0, 4), s({ wall: 6 }), Z, { k: 'trap', t: 'prBomb', pr: 'trampa', dmg: 5 }],
  857: ['Taller grande', '3 turnos: ladrillos +2, armas +2 y cristales +2 al empezar tu turno', c(4, 4, 6), Z, Z, { k: 'pr', pr: 'gen', effect: { e: 'tick', id: 'taller', turns: 3, s: [0, 2, 0, 2, 0, 2, 0, 0] } }],
  858: ['Cañón de vapor', 'Daño 16', c(0, 8, 8), Z, o({ dmg: 16 })],
  859: ['Invento de Fizzwick', 'Castillo +8 y daño 8', c(6, 6, 6), s({ castle: 8 }), o({ dmg: 8 })],
  860: ['Grito', 'Armas +5', c(0, 0, 2), s({ w: 5 }), Z],
  861: ['Puño', 'Daño 6', c(0, 5), Z, o({ dmg: 6 })],
  862: ['Lobo de guerra', 'Soldados +1 y daño 3', c(0, 12), s({ so: 1 }), o({ dmg: 3 })],
  863: ['Hacha doble', 'Daño 10; +3 si tenés 3 o más soldados', c(0, 10), Z, o({ dmg: 10 }), { k: 'pr', pr: 'gen', cond: [{ c: 'recruitGe', n: 3, add: { o6: 3 } }] }],
  864: ['Estandarte del clan', '3 turnos: tus cartas de daño pegan +2', c(0, 7), Z, Z, { k: 'pr', pr: 'gen', effect: { e: 'howl', turns: 3, add: 2 } }],
  865: ['Ariete orco', 'Daño 12 al muro; lo que sobre no pasa al castillo', c(0, 8), Z, Z, { k: 'pr', pr: 'gen', wallOnly: 12 }],
  866: ['Furia de Gorrak', 'Daño 18', c(0, 15), Z, o({ dmg: 18 })],
  867: ['Marcha de la horda', 'Daño 3 por cada soldado (hasta 18) y soldados +1', c(0, 13), s({ so: 1 }), Z, { k: 'pr', pr: 'gen', scale: [{ f: 'recruit', per: 1, k: 3, max: 18, to: 'o6' }] }],
};
// por príncipe (raza): sus 10 de raza y sus 10 normales
const rango = (a, n = 10) => Array.from({ length: n }, (_, i) => a + i);
export const PR_RACE_CARDS = { humano: rango(700), enano: rango(720), elfo: rango(740), drow: rango(760), gnomo: rango(780), orco: rango(800) };
export const PR_NORMAL_CARDS = { humano: rango(710), enano: rango(730), elfo: rango(750), drow: rango(770), gnomo: rango(790), orco: rango(810) };
// maestría: raza → [{ id, nivel }]
const NIV = [5, 5, 10, 10, 15, 15, 20, 20];
export const PR_MASTERY = Object.fromEntries([['humano', 820], ['enano', 828], ['elfo', 836], ['drow', 844], ['gnomo', 852], ['orco', 860]].map(([r, a]) => [r, rango(a, 8).map((id, i) => ({ id, nivel: NIV[i] }))]));
export const PR_RARE = new Set([708, 716, 719, 728, 739, 748, 759, 768, 779, 788, 799, 808, 819]);
export const PR_LEGENDARY = new Set([709, 729, 749, 769, 789, 809]);
export const PR_RAPID = new Set([712, 753, 794, 810]);
export const PR_MAX_ID = 867;
// raza de una carta de príncipe/maestría que es SOLO de esa raza (las normales del príncipe no tienen raza: valen para todas)
const RACE_OF = {}; for (const [r, ids] of Object.entries(PR_RACE_CARDS)) for (const id of ids) RACE_OF[id] = r;
for (const [r, l] of Object.entries(PR_MASTERY)) for (const { id } of l) RACE_OF[id] = r;
export const prRaceOf = (id) => RACE_OF[id] || null;
// qué desbloquea una carta: { tipo: 'principe', raza } o { tipo: 'maestria', raza, nivel }; null = carta de siempre
const UNLOCK = {};
for (const [r, ids] of Object.entries(PR_RACE_CARDS)) for (const id of ids) UNLOCK[id] = { tipo: 'principe', raza: r };
for (const [r, ids] of Object.entries(PR_NORMAL_CARDS)) for (const id of ids) UNLOCK[id] = { tipo: 'principe', raza: r };
for (const [r, l] of Object.entries(PR_MASTERY)) for (const { id, nivel } of l) UNLOCK[id] = { tipo: 'maestria', raza: r, nivel };
export const prUnlock = (id) => UNLOCK[id] || null;
// ¿la carta está desbloqueada? prog = { victorias: { raza: n }, maestria: { raza: nivel } } (lo calcula el servidor); meta = PRINCIPE_META
export function prUnlocked(id, prog, meta = 50) {
  const u = UNLOCK[id]; if (!u) return true;
  return u.tipo === 'principe' ? (Number(prog?.victorias?.[u.raza]) || 0) >= meta : (Number(prog?.maestria?.[u.raza]) || 0) >= u.nivel;
}
