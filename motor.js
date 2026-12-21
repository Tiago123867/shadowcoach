// Deteção do corpo num processo à parte, para a imagem da câmara nunca parar enquanto o modelo se prepara.
let modelo;
const passo = d => { const t = tf.tidy(() => modelo.execute(tf.cast(tf.expandDims(tf.browser.fromPixels(d)), 'int32'))); return t.data().then(r => (t.dispose(), r)) };
onmessage = async e => {
  try {
    if (e.data.libs) {
      let ok = false; for (const u of e.data.libs) try { importScripts(u); ok = true; break } catch (x) {}
      if (!ok) throw Error('rede');
      if (!await tf.setBackend('webgl').catch(() => false)) throw Error('gpu');
      await tf.ready();
      const r = await fetch('modelo.json'); if (!r.ok) throw Error('rede');
      const rd = r.body.getReader(), ps = []; let n = 0;
      for (;;) { const { done, value } = await rd.read(); if (done) break; ps.push(value); n += value.length; postMessage({ p: Math.min(1, n / 6357799) }) }
      const j = JSON.parse(await new Blob(ps).text()), b = atob(j.b64), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
      modelo = await tf.loadGraphModel(tf.io.fromMemory({ modelTopology: j.modelTopology, weightSpecs: j.weightSpecs, weightData: u.buffer }));
      await passo(new ImageData(192, 192)); postMessage({ pronto: 1 });
    } else { const r = await passo(e.data.img); postMessage({ id: e.data.id, r }) }
  } catch (x) { postMessage({ id: e.data.id, erro: x.message || 'erro' }) }
};
