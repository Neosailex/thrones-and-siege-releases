// Transcodifica texturas .ktx2 (Basis UASTC) al formato de la placa de video, fuera del hilo principal (S01 16/12).
// Mensaje: { id, buf: ArrayBuffer, fmt: número de formato de Basis } → { id, w, h, niveles: [{ w, h, data }] } o { id, error }.
/* global BASIS */
importScripts('basis_transcoder.js');
let M = null;
const listo = BASIS().then((m) => { m.initializeBasis(); M = m; });
onmessage = async (e) => {
  const { id, buf, fmt } = e.data;
  try {
    await listo;
    const f = new M.KTX2File(new Uint8Array(buf));
    if (!f.isValid()) throw new Error('ktx2 inválido');
    const w = f.getWidth(), h = f.getHeight(), n = f.getLevels();
    if (!f.startTranscoding()) throw new Error('no arranca');
    const niveles = [], tr = [];
    for (let l = 0; l < n; l++) {
      const info = f.getImageLevelInfo(l, 0, 0), size = f.getImageTranscodedSizeInBytes(l, 0, 0, fmt), data = new Uint8Array(size);
      if (!f.transcodeImage(data, l, 0, 0, fmt, 0, -1, -1)) throw new Error('nivel ' + l);
      niveles.push({ w: info.origWidth, h: info.origHeight, data }); tr.push(data.buffer);
    }
    f.close(); f.delete();
    postMessage({ id, w, h, niveles }, tr);
  } catch (err) { postMessage({ id, error: String(err?.message || err) }); }
};
