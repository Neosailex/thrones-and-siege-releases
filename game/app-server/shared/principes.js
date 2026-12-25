// Príncipes del PVP (Juan 24/12; docs/principes-pvp.md). Dato ÚNICO para cliente, servidor y motor:
//   - PRINCIPE_RAZA: raza → nombre del príncipe que puede ir al balcón en lugar del rey.
//   - PRINCIPE_META: victorias con esa raza para desbloquearlo (las cuenta el servidor: tabla victorias_raza, las mismas del retrato 4).
//   - principeValido(race, pedido, victorias): lo que vale para un asiento. null = juega con el rey.
// La sala (server/AsedioRoom.mjs) lo valida al entrar y lo manda a los dos en 'start' como principes[asiento]; el motor puede
// recibir ese mismo array (S03) para la mítica y el buff propios del príncipe.
export const PRINCIPE_RAZA = { humano: 'edric', enano: 'brannor', elfo: 'lyriel', drow: 'zaeryn', gnomo: 'bolto', orco: 'grukk' };
export const PRINCIPE_META = 50;
export const principeValido = (race, pedido, victorias) =>
  (pedido && PRINCIPE_RAZA[race] && (pedido === true || pedido === PRINCIPE_RAZA[race]) && (Number(victorias) || 0) >= PRINCIPE_META ? PRINCIPE_RAZA[race] : null);
