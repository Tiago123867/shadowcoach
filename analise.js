// Análise de técnica a partir de 17 pontos do corpo (MoveNet). Medidas em "troncos" (ombros-ancas), para não depender da distância à câmara.
// frames: [{t: segundos, k: [[x, y, confiança] x 17]}]
const Analise = (() => {
  const med = a => { const b = a.filter(v => v != null && isFinite(v)).sort((x, y) => x - y); return b.length ? b[b.length >> 1] : null };
  const dist = (a, b) => a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : null;
  const mid = (a, b) => a && b ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : a || b || null;
  const ang = (a, b, c) => { if (!a || !b || !c) return null; const u = [a[0] - b[0], a[1] - b[1]], v = [c[0] - b[0], c[1] - b[1]], m = Math.hypot(...u) * Math.hypot(...v); return m ? Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / m))) * 180 / Math.PI : null };
  const nota = (v, bom, meio) => v == null ? null : v <= bom ? 2 : v <= meio ? 1 : 0;

  const TXT = {
    guarda: ['Mão de guarda', 'A outra mão fica alta enquanto bates.', 'A outra mão baixa quando bates. Cola-a ao queixo ou à maçã do rosto antes de sair o golpe.'],
    ext: ['Extensão do braço', 'Esticas o braço quase todo sem bloquear o cotovelo.', 'O golpe fica curto. Estica até quase bloquear o cotovelo e roda o punho no fim.'],
    cotovelo: ['Ângulo do cotovelo', 'O cotovelo mantém-se dobrado perto dos 90°.', 'O cotovelo abre ou fecha demais. Tranca-o perto dos 90° e roda com a anca, não com o braço.'],
    volta: ['Regresso à guarda', 'A mão volta depressa.', 'A mão demora a voltar. Pensa em puxar o golpe tão depressa como o lanças.'],
    alto: ['Altura no regresso', 'A mão volta ao nível da cara.', 'A mão volta por baixo. Traz-a pelo mesmo caminho, direta à cara.'],
    base: ['Largura da base', 'Os pés estão a uma boa distância.', 'A base está demasiado estreita ou larga. Põe os pés um pouco além da largura dos ombros.'],
    tronco: ['Postura do tronco', 'Manténs o tronco equilibrado.', 'O tronco inclina demais. Mantém a cabeça entre os pés e deixa a anca dar a força.'],
    perna: ['Extensão da perna', 'A perna abre bem no impacto.', 'A perna fica dobrada no impacto. Roda o pé de apoio e abre a anca para bater com a canela.'],
    voltap: ['Regresso do pontapé', 'A perna volta depressa à base.', 'A perna demora a voltar. Recolhe-a logo a seguir ao impacto para não ficares num só pé.'],
    maos: ['Mãos na cara', 'As duas mãos estão altas.', 'As mãos estão baixas. Sobe os punhos até às maçãs do rosto e fecha os cotovelos.'],
  };

  function limpar(frames) {
    const F = frames.map(f => ({ t: f.t, k: f.k.map(p => p && p[2] >= .3 ? [p[0], p[1]] : null) })), n = F.length;
    const T = med(F.map(f => dist(mid(f.k[5], f.k[6]), mid(f.k[11], f.k[12]))));
    if (!T) return { F, T };
    for (let j = 0; j < 17; j++) for (let i = 1; i < n - 1; i++) {
      const a = F[i - 1].k[j], b = F[i].k[j], c = F[i + 1].k[j];
      if (a && c && dist(a, c) < .3 * T && (!b || (dist(a, b) > .7 * T && dist(c, b) > .7 * T))) F[i].k[j] = mid(a, c);
    }
    return { F, T };
  }

  // sinal: valor por frame; devolve picos {i, v} separados por pelo menos `sep` segundos
  function picos(F, sinal, min, sep, vel) {
    const r = [];
    for (let i = 1; i < F.length - 1; i++) {
      const v = sinal[i]; if (v == null || v < min) continue;
      let topo = true, base = v;
      for (let j = i - 1; j >= 0 && F[i].t - F[j].t <= sep; j--) if (sinal[j] != null) { if (sinal[j] >= v) topo = false; if (F[i].t - F[j].t <= .4) base = Math.min(base, sinal[j]) }
      for (let j = i + 1; j < F.length && F[j].t - F[i].t <= sep; j++) if (sinal[j] > v) topo = false;
      if (topo && v - base >= vel) r.push({ i, v });
    }
    return r;
  }

  function analisar(frames, { tec, base = 'orto', soEventos = false }) {
    const { F, T } = limpar(frames), n = F.length;
    const vis = F.filter(f => f.k[5] && f.k[6] && (f.k[11] || f.k[12])).length / (n || 1);
    if (!T || vis < .5) return { erro: 'Não consegui ver o corpo com clareza em grande parte do vídeo. Grava com boa luz, corpo inteiro e só uma pessoa na imagem.' };
    const S = f => mid(f.k[5], f.k[6]), H = f => mid(f.k[11], f.k[12]);
    const larg = f => { const d = dist(f.k[15], f.k[16]); return d == null ? null : nota(Math.abs(d / T - 1.05), .5, .8) };
    const incl = (f, a, b) => { const s = S(f), h = H(f); return s && h ? nota(Math.abs(Math.atan2(s[0] - h[0], h[1] - s[1])) * 180 / Math.PI, a, b) : null };
    const baixo = (f, w) => { const s = S(f), p = f.k[w]; return s && p ? (p[1] - s[1]) / T : null };
    const ev = []; let tempos = [];

    if (tec === 'guarda') {
      let ult = -1;
      F.forEach((f, i) => { if (f.t - ult < .5) return; ult = f.t; const a = baixo(f, 9), b = baixo(f, 10); ev.push({ i, c: { maos: a == null || b == null ? null : nota(Math.max(a, b), .05, .25), base: larg(f), tronco: incl(f, 15, 25) } }) });
    } else if (tec === 'pontape') {
      for (const [an, kn, hi, gu] of [[15, 13, 11, 10], [16, 14, 12, 9]]) {
        const chao = med(F.map(f => f.k[an]?.[1])); if (chao == null) continue;
        const s = F.map(f => f.k[an] ? (chao - f.k[an][1]) / T : null);
        for (const p of picos(F, s, .5, .6, .35)) {
          const f = F[p.i]; let v = p.i; while (v < n && (s[v] == null || s[v] > p.v * .25)) v++;
          const dt = v < n ? F[v].t - f.t : F[n - 1].t - f.t > 1.1 ? 1.2 : null; if (dt != null) tempos.push(dt);
          const a = ang(f.k[hi], f.k[kn], f.k[an]);
          ev.push({ i: p.i, l: an, c: { perna: a == null ? null : nota(180 - a, 40, 65), guarda: nota(baixo(f, gu), .1, .35), voltap: nota(dt, .7, 1.1), tronco: incl(f, 35, 50), base: v < n ? larg(F[Math.min(n - 1, v + 2)]) : null } });
        }
      }
    } else {
      const frente = base === 'orto' ? 0 : 1, lados = tec === 'jab' ? [frente] : tec === 'direto' ? [1 - frente] : [0, 1];
      for (const l of lados) {
        const om = 5 + l, co = 7 + l, pu = 9 + l, ou = 10 - l;
        const rel = F.map(f => { const s = S(f), p = f.k[pu]; return s && p ? [(p[0] - s[0]) / T, (p[1] - s[1]) / T] : null });
        const g = [med(rel.map(r => r?.[0])), med(rel.map(r => r?.[1]))];
        const s = rel.map(r => r ? Math.hypot(r[0] - g[0], r[1] - g[1]) : null);
        for (const p of picos(F, s, .4, .3, .28)) {
          const f = F[p.i]; if (rel[p.i][1] > .45) continue; // mão a cair, não é golpe
          let v = p.i; while (v < n && (s[v] == null || s[v] > p.v * .35)) v++;
          const dt = v < n ? F[v].t - f.t : F[n - 1].t - f.t > .8 ? 1 : null; if (dt != null) tempos.push(dt);
          const a = ang(f.k[om], f.k[co], f.k[pu]), c = { guarda: nota(baixo(f, ou), .1, .3) };
          if (tec === 'jab' || tec === 'direto') c.ext = a == null ? null : nota(180 - a, 30, 50);
          if (tec === 'gancho') c.cotovelo = a == null ? null : nota(Math.abs(a - 95), 30, 45);
          c.volta = nota(dt, .35, .55); c.alto = v < n ? nota(baixo(F[v], pu), .15, .35) : null; c.base = larg(f); c.tronco = incl(f, 20, 32);
          ev.push({ i: p.i, l, c });
        }
      }
    }
    for (const e of ev) e.t = F[e.i].t;
    if (soEventos) return { ev };
    if (!ev.length) return { erro: 'Não encontrei nenhum golpe desse tipo. Confirma a técnica e a base escolhidas e grava o corpo inteiro, em diagonal para a câmara.' };
    ev.sort((a, b) => a.i - b.i);
    return resumo(ev, tec, med(tempos));
  }

  function resumo(ev, tec, volta) {
    const crit = [];
    for (const id of Object.keys(TXT)) {
      const c = ev.filter(e => id in e.c); if (!c.length) continue;
      const v = c.filter(e => e.c[id] != null), m = v.length ? v.reduce((s, e) => s + e.c[id], 0) / v.length : 0;
      const nv = v.length < Math.max(1, c.length / 2) ? null : m >= 1.5 ? 2 : m >= .8 ? 1 : 0;
      const pior = v.reduce((p, e) => !p || e.c[id] < p.c[id] ? e : p, null);
      crit.push({ id, nome: TXT[id][0], nivel: nv, media: m, bons: v.filter(e => e.c[id] === 2).length, vistos: v.length, txt: nv == null ? 'Não se via bem no vídeo.' : nv === 2 ? TXT[id][1] : TXT[id][2], frame: nv != null && nv < 2 ? pior.i : null });
    }
    const ok = crit.filter(c => c.nivel != null);
    if (!ok.length) return { erro: 'Vi movimento, mas não o suficiente do corpo para avaliar. Afasta a câmara e grava dos pés à cabeça.' };
    const chave = tec === 'guarda' ? 'maos' : 'guarda'; // sem ver as mãos não há veredito
    if (!ok.some(c => c.id === chave)) return { erro: 'As mãos não se viram bem em grande parte do vídeo, por isso não te dou uma nota. Grava em diagonal, com boa luz e sem objetos à frente.' };
    const pontos = Math.round(ok.reduce((s, c) => s + c.media, 0) / ok.length * 50), graves = ok.filter(c => c.nivel === 0).length;
    return { n: ev.length, pontos, veredito: pontos >= 80 && !graves ? 'Está bom' : pontos >= 50 ? 'Quase lá' : 'Precisa de correção', crit, volta: tec === 'guarda' ? null : volta };
  }
  // Em direto: junta frames numa janela de 6 s e devolve cada golpe uma só vez, cerca de 0,9 s depois de acontecer.
  const DICA = { guarda: 'Sobe a outra mão', ext: 'Estica mais o braço', cotovelo: 'Tranca o cotovelo', volta: 'Volta mais depressa', alto: 'Volta à cara', base: 'Acerta a base', tronco: 'Endireita o tronco', perna: 'Abre mais a perna', voltap: 'Recolhe a perna', maos: 'Mãos à cara' };
  function vivo(op) {
    // op.tecs: uma técnica, ou ['livre', 'pontape'] quando os combos juntam mãos e pernas
    const buf = [], ev = [], ORD = ['maos', 'guarda', 'alto', 'ext', 'cotovelo', 'perna', 'volta', 'voltap', 'base', 'tronco'];
    const sep = op.tecs[0] === 'guarda' ? .48 : .28, pe = e => e.l >= 15;
    return {
      ev,
      junta(f) {
        buf.push(f); while (buf[0].t < f.t - 6) buf.shift();
        if (f.t - buf[0].t < 2) return [];
        let c = []; for (const tec of op.tecs) { const r = analisar(buf, { tec, base: op.base, soEventos: true }); if (!r.erro) c.push(...r.ev) }
        const ps = [...c, ...ev].filter(pe); c = c.filter(e => pe(e) || !ps.some(p => Math.abs(p.t - e.t) < .45)); // o braço balança no pontapé
        const nv = c.sort((a, b) => a.t - b.t).filter(e => f.t - e.t >= .9 && f.t - e.t < 2 && !ev.some(x => x.l === e.l && Math.abs(x.t - e.t) < sep) && ev.push(e));
        return nv.map(e => { const mau = ORD.filter(k => e.c[k] === 0)[0] || ORD.filter(k => e.c[k] === 1)[0]; return { t: e.t, dica: mau ? DICA[mau] : 'Bom', bom: !mau, visto: Object.values(e.c).some(v => v != null) } });
      },
      fim: () => ev.length ? resumo(ev, op.tecs[0], null) : { erro: 'Não detetei golpes. Afasta-te até se ver o corpo inteiro e fica em diagonal para a câmara.' },
    };
  }
  return { analisar, limpar, vivo };
})();
if (typeof module !== 'undefined') module.exports = Analise;
