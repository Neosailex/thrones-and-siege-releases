// Dominio propio (S08, Juan 11/12): la gente entra solo por https://thronesandsiege.com.
// Con DOMINIO (fly.toml [env]) el servidor manda las PÁGINAS pedidas por la dirección de Fly (*.fly.dev) y por www al
// dominio. Solo cuando el dominio ya anda: cada 10 min se fija que https://DOMINIO/version conteste con este mismo motor
// (si el DNS o el certificado todavía no están, no redirige nada y todo sigue como antes). La API, las salas (WebSocket),
// /health, /version y /descargar NO se redirigen: la app de escritorio sigue hablando con la dirección de Fly.
// DOMINIO_CHEQUEO: solo pruebas (otra dirección para el chequeo; tools/tests/dominio.mjs).
// Redirección 302 (no queda guardada en los navegadores: si un día el dominio falla, se apaga sola).
const PAGINAS = /^\/(jugar(\/.*)?|ranking|diario|privacidad|cuenta|sitio\/.*|partida\/.*)?$/;
export function dominio(app, ENG) {
  const D = String(process.env.DOMINIO || '').toLowerCase().trim(); if (!D) return { activo: () => false };
  let listo = false;
  const probar = async () => { try { const r = await fetch(`${process.env.DOMINIO_CHEQUEO || 'https://' + D}/version`, { signal: AbortSignal.timeout(8000) }); listo = r.ok && (await r.json())?.eng === ENG; } catch { listo = false; } };
  setTimeout(probar, 5000).unref?.(); setInterval(probar, 10 * 60e3).unref?.();
  app.use((q, r, next) => {
    if (q.method !== 'GET' && q.method !== 'HEAD') return next();
    const h = String(q.hostname || '').toLowerCase();
    if (h === D || !listo || !PAGINAS.test(q.path) || q.query.server) return next();
    if (h === 'www.' + D || h.endsWith('.fly.dev')) return r.redirect(302, `https://${D}${q.originalUrl}`);
    next();
  });
  return { activo: () => listo, probar };
}
