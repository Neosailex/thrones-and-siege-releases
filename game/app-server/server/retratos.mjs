// Retratos desbloqueables (Juan 27/11). 4 personajes por raza ('<raza>_<n>'), cada uno con su retrato y su portada del versus.
//   1 (el rey o la reina): libre desde el principio.
//   2 (campaña): al liberar por primera vez la región de esa raza (vencer a su rey).
//   3 (campaña): al ganar la campaña (vencer al Demonio) con esa raza.
//   4 (PvP):     al ganar VICT_META partidas online con esa raza que den puntos de ranked (también contra fantasmas o bots si
//                suman); jugar con un amigo y contra la CPU no cuentan. Este lo calcula el SERVIDOR con su propio contador.
// Lo desbloqueado se guarda acá (perfil del servidor): no se pierde al cambiar de equipo. Los de campaña los avisa el juego
// (la campaña se juega en el dispositivo, igual que los fondos); el 4 no se puede pedir: solo lo da el contador.
// En la partida, el servidor acepta el retrato que manda el cliente solo si es de la raza con la que juega y lo tiene; si no, el 1.
import * as DB from './db.mjs';

export const RAZAS = ['humano', 'enano', 'elfo', 'drow', 'gnomo', 'orco'], POR_RAZA = 4, VICT_META = 15;
export const parse = (id) => { const m = /^([a-z]+)_([1-4])$/.exec(String(id || '')); return m && RAZAS.includes(m[1]) ? { r: m[1], n: +m[2], id: `${m[1]}_${m[2]}` } : null; };
let S = null;
const st = () => {
  if (S) return S; const db = DB.rawDb(); if (!db) return null;
  return (S = {
    list: db.prepare('SELECT id FROM retratos_desbloq WHERE player = ?'),
    has: db.prepare('SELECT 1 FROM retratos_desbloq WHERE player = ? AND id = ?'),
    add: db.prepare('INSERT OR IGNORE INTO retratos_desbloq (player, id, ts) VALUES (?, ?, ?)'),
    vic: db.prepare('SELECT race, n FROM victorias_raza WHERE player = ?'),
    vicUno: db.prepare('SELECT n FROM victorias_raza WHERE player = ? AND race = ?'),
    vicMas: db.prepare('INSERT INTO victorias_raza (player, race, n) VALUES (?, ?, 1) ON CONFLICT(player, race) DO UPDATE SET n = n + 1'),
  });
};
export function tiene(pid, id) {
  const x = parse(id); if (!x) return false; if (x.n === 1) return true;
  return !!(pid && st()?.has.get(pid, x.id));
}
// El retrato con el que juega: el pedido si es de su raza y lo tiene; si no, el rey de la raza
export function validar(pid, id, race) {
  const r = RAZAS.includes(race) ? race : 'humano', x = parse(id);
  return x && x.r === r && tiene(pid, x.id) ? x.id : `${r}_1`;
}
// (S08 24/12) victorias con una raza (también desbloquean el príncipe: server/principes.mjs)
export const victoriasDe = (pid, race) => (pid && RAZAS.includes(race) ? st()?.vicUno.get(pid, race)?.n || 0 : 0);
export function estado(pid) {
  const des = new Set(RAZAS.map((r) => `${r}_1`));
  for (const x of st()?.list.all(pid) || []) if (parse(x.id)) des.add(x.id);
  const victorias = Object.fromEntries(RAZAS.map((r) => [r, 0]));
  for (const x of st()?.vic.all(pid) || []) if (x.race in victorias) victorias[x.race] = x.n;
  return { desbloqueados: [...des].sort(), victorias, meta: VICT_META };
}
// Campaña: el juego avisa los 2 y 3 (el 4 solo lo da el contador). Devuelve el estado y cuáles son nuevos.
export function desbloquearCampana(pid, ids) {
  const nuevos = [];
  for (const id of (Array.isArray(ids) ? ids : []).slice(0, 24)) {
    const x = parse(id); if (!x || (x.n !== 2 && x.n !== 3) || tiene(pid, x.id)) continue;
    st()?.add.run(pid, x.id, Date.now()); nuevos.push(x.id);
  }
  return { ...estado(pid), nuevos };
}
// Al terminar una partida online que dio puntos de ranked y la ganó: suma 1 a esa raza; a las VICT_META, el retrato 4.
export function victoria(pid, race) {
  if (!pid || !RAZAS.includes(race) || !st()) return null;
  st().vicMas.run(pid, race);
  const n = st().vicUno.get(pid, race)?.n || 0, id = `${race}_4`;
  if (n >= VICT_META && !tiene(pid, id)) { st().add.run(pid, id, Date.now()); return { n, nuevo: id }; }
  return { n, nuevo: null };
}
