'use strict';
/* ---------- Pantheon: o que está colocado, o que buscar e onde ---------- */
/* O site oficial só mostra o total de cada deus. Tirando o que vem das peças e das Arcanas, e os pontos que todo personagem tem do Monolith (6 de cada deus, 5 de Wisdom e Illusion), sobra o Pantheon.
   Conferido em 24/12/2026 com 15 personagens das duas facções: os três deuses do Colossus deram exatamente 45 ou 55, e as somas das estátuas bateram com 4 estátuas que existem. Wisdom e Illusion conferidos em 27/12/2026 com um personagem de quem se sabia cada quadro */
let PANTHEON = {pecas: [], temporada: [], deuses: {}, links: []}, panTipo = 'colosso', panVer = 'agora', panPeca = '';
const BASE_DEUS = g => g == 'Wisdom' || g == 'Illusion' ? 5 : 6, TIPOS_PAN = {colosso: ['Colossus', 1, 'a peça grande do centro', 'Colossus'], estatua: ['Estátuas', 4, 'Statues, no jogo', 'Estátua'], obra: ['Quadros', 12, 'Artworks, no jogo', 'Quadro']};
/* quanto rende cada ponto, em % de dano: medido no simulador com dois Assassins. Nas outras classes sai da estimativa geral, com a ficha da pessoa: cada ponto dá 0,1% do atributo do deus */
const PESO_DEUS = {Illusion: .11, Wisdom: .085, Destruction: .066, Time: .058, Justice: .009, Death: .004, Space: .004, Freedom: .003, Life: .002, Destiny: .001}; // Death dá crítico, que para em 50%
const CAMPO_DEUS = {Destruction: 'atk', Time: 'vel', Wisdom: 'dobro', Illusion: 'recarga', Justice: 'perf', Death: 'critP'};
/* o quanto cada caminho é fácil (0 a 100); serve só para ordenar. Um quadro de masmorra no Normal cai em 0,75% das vezes, e o de um chefe de campo em 25%, ou sai certo pelos scraps. Abaixo de META_FACIL a peça não entra na montagem que dá para alcançar */
const FACIL_PAN = [[/20\.000 scraps/, 15], [/^(História|Quest regional|Ascension)|ou Ascension/, 90], [/^Conquista/, 65], [/\(Normal\)/, 45], [/Shugo/, 55], [/por 1\.000 scraps/, 60], [/por 5\.000 scraps/, 55], [/: 5\.000 P/, 50], [/: 8\.000 P/, 50], [/: 1[03]\.000 P/, 35], [/: 14\.000 P/, 35], [/: 19\.000 P/, 30], [/Hard/, 20], [/Substance|profissão/, 40], [/./, 12]], META_FACIL = 25;
const facilPan = x => FACIL_PAN.find(([re]) => re.test(x.f))[1];
const pesoDeus = () => { const W = danoGeral(); return !W ? PESO_DEUS : W.deus ||= Object.fromEntries(Object.keys(PESO_DEUS).map(g => [g, CAMPO_DEUS[g] ? Math.max(0, W.campo[CAMPO_DEUS[g]]) / 10 : PESO_DEUS[g]])) }, valorPan = d => soma(Object.entries(d).map(([g, v]) => v * pesoDeus()[g]));
const pontosPeca = x => Object.fromEntries(x.d.map(g => [g, x.v])), valorPeca = x => valorPan(pontosPeca(x)), idPeca = x => x.t + ':' + x.n;
/* no Combat Power todo ponto de deus vale igual: o que uma peça dá é a soma dos pontos dela vezes o peso de um ponto (cp.js) */
const ptsPan = d => soma(Object.values(d)), ptsPeca = x => x ? x.v * x.d.length : 0, cpPeca = x => cpDeus(ptsPeca(x));
const somaPecas = l => l.reduce((t, x) => { x.d.forEach(g => t[g] = (t[g] || 0) + x.v); return t }, {});
const faccao = () => D.perfil.faccao || (String(perfil.s)[0] == '1' ? 'Elyos' : 'Asmodians');
const pecasPan = (tipo, f = faccao()) => PANTHEON.pecas.filter(x => (!tipo || x.t == tipo) && (!x.fac || x.fac == f));

/* o que o Pantheon de um personagem dá de cada deus, separado por tipo de peça; null quando a leitura não tem os atributos */
function lerPantheon(quem, f) {
  if (!quem || !quem.atributos || !PANTHEON.pecas.length) return null;
  const deus = n => (/^(\w+) \[/.exec(n) || [])[1], p = {}, n = v => parseFloat(String(v).replace(/[^\d.]/g, '')) || 0;
  for (const g in PANTHEON.deuses) p[g] = 0;
  for (const [nome, v] of quem.atributos) if (deus(nome) in p) p[deus(nome)] += v;
  if (!Object.values(p).some(Boolean)) return null;
  for (const i of quem.itens) { for (const [nome, a, b] of i.base || []) if (deus(nome) in p) p[deus(nome)] -= n(a) + n(b); for (const [nome, v] of [...(i.sub || []), ...(i.mg || [])]) if (deus(nome) in p) p[deus(nome)] -= n(v) }
  for (const g in p) p[g] = Math.max(0, Math.round(p[g] - BASE_DEUS(g)));
  const vale = (x, g) => x.d.includes(g) ? x.v : 0, colosso = pecasPan('colosso', f).find(x => ['Destruction', 'Justice', 'Time'].every(g => vale(x, g) == p[g])) || null;
  const pega = l => Object.fromEntries(l.map(g => [g, p[g]])), por = {colosso: pega(['Destruction', 'Time', 'Justice']), estatua: pega(['Death', 'Space', 'Freedom']), obra: pega(['Wisdom', 'Illusion', 'Destiny', 'Life'])};
  if (colosso && colosso.d.includes('Wisdom')) { por.colosso.Wisdom = colosso.v; por.obra.Wisdom = Math.max(0, p.Wisdom - colosso.v) }
  return {por, colosso, estatuas: acharEstatuas(por.estatua, f), total: soma(Object.values(p))};
}
/* que estátuas dão exatamente essas somas: devolve os 4 moldes (deuses e pontos) com as peças possíveis em cada um, ou null se há mais de uma resposta */
const achadas = {};
function acharEstatuas(alvoP, f) {
  const k = JSON.stringify([alvoP, f]); if (k in achadas) return achadas[k];
  const M = {}; for (const x of pecasPan('estatua', f)) (M[x.d.join() + x.v] ||= []).push(x);
  const moldes = Object.values(M), g3 = Object.keys(alvoP), r = [];
  for (let q = 4; q > 0 && !r.length; q--) (function monta(i, falta, resta, l) {
    if (!falta) { if (resta.every(v => !v)) r.push(l); return } if (i >= moldes.length || r.length > 1) return;
    const x = moldes[i][0]; for (let u = 0; u <= Math.min(falta, moldes[i].length); u++) { const novo = resta.map((v, j) => v - (x.d.includes(g3[j]) ? x.v * u : 0)); if (novo.some(v => v < 0)) break; monta(i + 1, falta - u, novo, [...l, ...Array(u).fill(moldes[i])]) }
  })(0, q, g3.map(g => alvoP[g]), []);
  return achadas[k] = r.length == 1 ? r[0].sort((a, b) => valorPeca(b[0]) - valorPeca(a[0])) : null;
}

/* ---------- o que buscar ---------- */
/* o foco do personagem decide o que faz uma peça ser melhor que outra. "dano": a % do simulador. "cp": os pontos somados, e no empate o dano. "danocp": o dano, sem nenhuma troca que tire pontos */
const focoPan = () => focoCp();
function reguaPan() {
  const foco = focoPan(), W = pesoDeus(), guarda = new Map(), somada = d => { const dano = soma(Object.entries(d).map(([g, v]) => v * W[g])); return foco == 'cp' ? ptsPan(d) + dano / 100 : dano };
  return {foco, folga: foco == 'cp' ? .5 : .012, somada, nota: x => { if (!guarda.has(x)) guarda.set(x, somada(pontosPeca(x))); return guarda.get(x) }, cabe: (entra, sai) => foco != 'danocp' || entra >= sai - .01}; // cabe: em pontos
}
/* a melhor montagem de um tipo com as peças de uma lista: troca uma por vez, sempre a que mais ganha, e cada nova fica na vaga da que saiu */
function montarPan(postas, lista, livres, R) {
  const l = postas.slice(0, livres);
  for (;;) {
    let m = null;
    for (const x of lista) if (!l.includes(x)) {
      const n = R.nota(x); if (l.length < livres) { if (!m || n > m.g) m = {x, i: l.length, g: n}; continue }
      l.forEach((y, i) => { const g = n - R.nota(y); if (g > R.folga && R.cabe(ptsPeca(x), ptsPeca(y)) && (!m || g > m.g)) m = {x, i, g} });
    }
    if (!m) return l; l[m.i] = m.x;
  }
}
const marcadas = () => ler('pantheon', []);
/* tem: a pessoa marcou, ou a leitura prova que está colocada */
function temPeca(x, P) { const J = panDoJogo(); if (J) return x.num.some(i => J.tem.includes(i)); return marcadas().includes(idPeca(x)) || !!P && (x.t == 'colosso' ? !!P.colosso && P.colosso.n == x.n : x.t == 'estatua' && !!P.estatuas && P.estatuas.some(l => l.includes(x) && l.length == P.estatuas.filter(y => y == l).length)) }
/* a melhor montagem que dá para alcançar, a partir da que a pessoa já pode ter hoje. "media" são os pontos de cada vaga quando não se sabe quais são as peças */
function metaPan(tipo, P, E, livres, media) {
  const lista = pecasPan(tipo).filter(x => (facilPan(x) >= META_FACIL || temPeca(x, P)) && E.regua.cabe(ptsPeca(x), media)).sort((a, b) => temPeca(b, P) - temPeca(a, P) || facilPan(b) - facilPan(a));
  return montarPan(E.melhor[tipo], lista, livres, E.regua);
}
/* de onde a pessoa está até a montagem ideal, uma peça por vez: cada nova entra no lugar da pior colocada, já contando as trocas que ela pode fazer hoje. Os ganhos somam.
   Sem saber qual é cada peça colocada, cada vaga vale a média do tipo */
function caminhoPan(E, P) {
  const R = E.regua, vagas = {}, faltam = [], passos = [];
  for (const t in TIPOS_PAN) {
    const livres = TIPOS_PAN[t][1] - E.fora[t].length, l = E.melhor[t].map(x => ({x, v: R.nota(x), dano: valorPeca(x), pts: ptsPeca(x)})), sabe = E.J || l.length, d = P.por[t];
    vagas[t] = sabe ? [...l, ...Array(Math.max(0, livres - l.length)).fill(0).map(() => ({x: null, v: 0, dano: 0, pts: 0}))] : Array(livres).fill(0).map(() => ({x: null, v: R.somada(d) / livres, dano: valorPan(d) / livres, pts: ptsPan(d) / livres, media: true}));
    const meta = metaPan(t, P, E, livres, sabe ? 0 : ptsPan(d) / livres); for (const v of vagas[t]) v.fica = meta.includes(v.x);
    faltam.push(...meta.filter(x => !E.melhor[t].includes(x) && !temPeca(x, P)));
  }
  const pior = x => vagas[x.t].filter(v => !v.fica && R.cabe(ptsPeca(x), v.pts)).sort((a, b) => a.v - b.v)[0], ganho = x => { const v = pior(x); return v ? R.nota(x) - v.v : 0 };
  for (let dano = 0, pts = 0; faltam.length;) {
    const [x] = faltam.sort((a, b) => ganho(b) * facilPan(b) - ganho(a) * facilPan(a) || facilPan(b) - facilPan(a)), g = ganho(x), v = pior(x); faltam.shift(); if (g <= R.folga) continue;
    const y = {x, sai: v.x, media: v.media, dano: valorPeca(x) - v.dano, pts: ptsPeca(x) - v.pts}; passos.push({...y, facil: facilPan(x), total: {dano: dano += y.dano, pts: pts += y.pts}}); Object.assign(v, {x, v: R.nota(x), dano: valorPeca(x), pts: ptsPeca(x), fica: true, media: false});
  }
  return {passos, ideal: Object.fromEntries(Object.entries(vagas).map(([t, l]) => [t, l.map(v => v.x).filter(Boolean)])), restam: Object.fromEntries(Object.entries(vagas).map(([t, l]) => [t, l.filter(v => v.media).length / (l.length || 1)]))}; // restam: a parte das vagas que continua com peças da pessoa que não se sabe quais são
}
const ganhoMissao = dano => PESO_SKILL * Math.max(.01, dano); // no foco em CP uma troca pode render menos dano
/* missões: uma por tipo de peça, com as próximas a conseguir */
function missoesPan(add) {
  const P = lerPantheon(D, faccao()); if (!P) return;
  const E = estadoPan(P), C = caminhoPan(E, P);
  for (const {x, sai, dano, pts} of E.trocas.filter(t => t.x).slice(0, 3)) add('pan:troca:' + idPeca(x), {k: 'pan:' + x.t, pan: x.t, nome: TIPOS_PAN[x.t][0], sub: 'Pantheon', img: imgPan(x), grau: x.g}, 'Colocar', sai ? [[sai.n]] : [], [[x.n]], {info: 'você já tem: é só trocar no menu Pantheon', ganho: ganhoMissao(dano), facil: 100, cp: cpDeus(pts)});
  for (const [tipo, q] of [['colosso', 1], ['estatua', 2], ['obra', 3]]) {
    const busca = C.passos.filter(y => y.x.t == tipo).slice(0, q); if (!busca.length) continue;
    const onde = {k: 'pan:' + tipo, pan: tipo, nome: TIPOS_PAN[tipo][0], sub: 'Pantheon', img: imgPan(busca[0].x), grau: busca[0].x.g}, 
      tira = y => y.sai ? [[y.sai.n]] : [];
    for (const {x, dano, pts, facil, sai} of busca) add('pan:' + idPeca(x), onde, 'Conseguir', tira({sai}), [[x.n]], {info: x.f, ganho: ganhoMissao(dano), facil, cp: cpDeus(pts)});
  }
}

/* ---------- tela ---------- */
const COR_DEUS = {Destruction: '#ff7a5c', Time: '#ffc45c', Wisdom: '#6fb4ff', Illusion: '#b78bff', Death: '#c99ad6', Justice: '#ecc987', Life: '#5fd79a', Freedom: '#6fe0e0', Destiny: '#ff9ec4', Space: '#8fa4ff'};
const imgPan = x => `pantheon/${x.img}.webp`;
/* desenho neutro de cada tipo: para a peça que ninguém identificou ainda, ou se a imagem não abrir */
const RISCO_PAN = {obra: 'M5.5 3.5h13v17h-13zM8.5 6.5h7v11h-7z', estatua: 'M12 3.2a2.4 2.4 0 1 1 0 4.8 2.4 2.4 0 0 1 0-4.8zM8.7 17.4l1.1-7.8h4.4l1.1 7.8M6 20.8h12l-1.2-3.4H7.2z', colosso: 'M12 2.4a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4zM9.4 17l.6-8.2h4l.6 8.2M9.8 9.6L3.4 6.4l1.6 7.2 4.6-1M14.2 9.6l6.4-3.2-1.6 7.2-4.6-1M5.4 21h13.2l-1.4-4H6.8z'};
const semDesenho = t => `<svg class="sem-desenho" viewBox="0 0 24 24" aria-hidden="true"><path d="${RISCO_PAN[t]}"/></svg>`;
const semImagem = (img, t) => { if (img.dataset.outra) img.outerHTML = semDesenho(t); else { img.dataset.outra = 1; setTimeout(() => { img.src = img.src }, 800) } }; // pede de novo uma vez antes de desistir
const figPan = (x, ja) => `<span class="fig-pan g-${x.g} ${x.t}"><img src="${imgPan(x)}" alt="" loading="${ja ? 'eager' : 'lazy'}" onerror="semImagem(this, '${x.t}')"></span>`;
const pontosPan = x => `+${x.v} ${x.d.join(', ')}`;
const botaoTenho = (x, P) => { const tem = temPeca(x, P); if (visita() || panDoJogo()) return tem ? `<span class="tag manter">${visita() ? 'colocada' : 'você tem'}</span>` : '<span></span>'; const marca = marcadas().includes(idPeca(x)); return !marca && tem ? '<span class="tag manter">colocada</span>' : bt('panTenho', idPeca(x), marca ? '✔ tenho' : 'já tenho', 'mini ' + (marca ? 'sel-ok' : 'fraco'), `aria-pressed="${marca}"`) };
/* o que uma peça soma sozinha (sem sinal) e o que uma troca muda (com sinal) */
const cpDa = x => { const c = cpPeca(x); return c ? `<span class="cp-da" title="O que ela soma ao Combat Power enquanto está colocada: ${ptsPeca(x)} pontos de deus">≈ ${num(arredonda(c.v))} CP</span>` : '' };
const cpMuda = pts => { const c = cpDeus(pts); return !c ? '' : Math.abs(pts) < .5 ? '<span class="cp" title="As duas somam os mesmos pontos">mesmo CP</span>' : seloCp(c) };
const danoPan = v => { if (!temDano()) return v > .012 ? barrasGanho(v * PESO_SKILL * 3) : ''; const a = Math.abs(v); return `<span class="${a < .012 ? '' : v > 0 ? 'bom' : 'falta'}" title="Estimativa de dano para ${esc(classe())}">${a < .012 ? 'mesmo dano' : a < .05 ? `menos de 0,1% de dano${v < 0 ? ' a menos' : ''}` : `≈ ${pct(v)} de dano`}</span>` };
const efeitoPan = ({dano, pts}, extra = '') => { const d = danoPan(dano), c = cpMuda(pts), cp = focoPan() == 'cp' || !d; return `<span class="efeito-pan"><b>${cp ? c : d}</b><small>${cp ? d : c}</small>${extra}</span>` };
const mudaTexto = ({dano, pts}) => { const l = [danoPan(dano), cpMuda(pts)]; return (focoPan() == 'cp' ? l.reverse() : l).filter(Boolean).map(x => `<span class="inteiro">${x}</span>`).join(' · ') };
/* os deuses que mudam numa troca: o que a peça nova dá menos o que a antiga dava */
const mudaDeus = (x, sai) => { const m = pontosPeca(x); if (sai) sai.d.forEach(g => m[g] = (m[g] || 0) - sai.v); return Object.entries(m).filter(([, v]) => v).sort((a, b) => b[1] - a[1]) };
const comSinal = v => (v > 0 ? '+' : '−') + num(Math.abs(v));
const chipMuda = ([g, v]) => { const [nome, a, b] = PANTHEON.deuses[g]; return `<span class="deus ${v < 0 ? 'cai' : ''}" style="--c:${COR_DEUS[g]}" title="${esc(`${g} [${nome}] ${comSinal(v)}: ${a} ${comSinal(v / 10)}% e ${b} ${comSinal(v / 10)}%`)}">${g} <b>${comSinal(v)}</b></span>` };
/* o que o medidor leu do jogo: as peças que a pessoa tem e as que estão colocadas, pelo número que o jogo dá a cada uma ("num"). O mesmo quadro tem dois: o negociável e o preso ao personagem */
const panDoJogo = () => !visita() && medidor.r && medidor.r.pantheon || null;
const porNumero = l => l.map(i => PANTHEON.pecas.find(x => x.num.includes(i))).filter(Boolean);
/* as que o Illume não sabe quanto valem: prêmio de temporada, que as fontes listam sem os pontos, ou peça nova, de que só se sabe o tipo, pelo começo do número */
const foraDaLista = (l, tipo) => l.filter(i => ({31: 'obra', 32: 'estatua', 33: 'colosso'})[Math.floor(i / 1e4)] == tipo && !porNumero([i]).length).map(i => ({i, t: tipo, x: PANTHEON.temporada.find(x => x.num.includes(i)) || null}));
/* que quadros, entre os marcados como "tenho", dão exatamente a soma do personagem. Devolve uma combinação e se ela é a única; null se nenhuma fecha. Com quadros demais, para de abrir caminhos novos: aí a combinação é uma entre muitas */
let obrasVistas = {k: '', r: null};
function acharObras(P) {
  const g4 = Object.keys(P.por.obra), quer = g4.map(g => P.por.obra[g]), l = pecasPan('obra').filter(x => marcadas().includes(idPeca(x))), k = JSON.stringify([quer, l.map(idPeca)]);
  if (obrasVistas.k == k) return obrasVistas.r; obrasVistas = {k, r: null}; if (!soma(quer)) return null;
  let cheio = false; const resta = quer.map((_, i) => soma(l.map(x => x.d.includes(g4[i]) ? x.v : 0))), vistos = new Map([['0,0,0,0,0', {n: [0, 0, 0, 0, 0], modos: 1}]]); // pontos de cada deus e quantas peças: um jeito de chegar lá e quantos jeitos existem
  for (const x of l) { quer.forEach((_, i) => { if (x.d.includes(g4[i])) resta[i] -= x.v }); for (const no of [...vistos.values()].map(v => ({...v, de: v}))) {
    if (no.n[4] > 11) continue; const n = no.n.map((v, i) => i > 3 ? v + 1 : v + (x.d.includes(g4[i]) ? x.v : 0)); if (n.some((v, i) => i < 4 && (v > quer[i] || v + resta[i] < quer[i]))) continue; // passou dos pontos, ou não chega mais neles
    const c = n.join(), ja = vistos.get(c); if (ja) ja.modos += no.modos; else if (vistos.size < 20000) vistos.set(c, {n, x, volta: no.de, modos: no.modos}); else cheio = true;
  } }
  const fecham = [...vistos.values()].filter(v => quer.every((q, i) => q == v.n[i])).sort((a, b) => b.n[4] - a.n[4]); if (!fecham.length) return obrasVistas.r = cheio ? {pecas: [], unica: false} : null;
  const pecas = []; for (let no = fecham[0]; no.x; no = no.volta) pecas.push(no.x);
  return obrasVistas.r = {pecas, unica: !cheio && fecham.length == 1 && fecham[0].modos == 1};
}
/* colocadas e guardadas de cada tipo, e a melhor montagem só com o que a pessoa já tem */
function estadoPan(P) {
  const J = panDoJogo(), marca = marcadas(), postas = {colosso: P.colosso ? [P.colosso] : [], estatua: [], obra: []}, duvida = new Map(), quadros = J ? null : acharObras(P);
  if (J) for (const t in postas) postas[t] = porNumero(J.postas).filter(x => x.t == t);
  else {
    for (const l of P.estatuas || []) { const livres = l.filter(x => !postas.estatua.includes(x)), x = livres.find(x => marca.includes(idPeca(x))) || livres[0]; if (!x) continue; postas.estatua.push(x); if (livres.length > 1 && !marca.includes(idPeca(x))) duvida.set(x, livres.filter(y => y != x)) }
    postas.obra = quadros ? quadros.pecas : [];
  }
  const R = reguaPan(), ordem = l => l.sort((a, b) => valorPeca(b) - valorPeca(a)), tem = pecasPan().filter(x => postas[x.t].includes(x) || temPeca(x, P)), melhor = {}, trocas = [], fora = Object.fromEntries(Object.keys(postas).map(t => [t, J ? foraDaLista(J.postas, t) : []])); // fora da lista: ficam onde estão
  for (const t in postas) {
    ordem(postas[t]); const minhas = postas[t], d = P.por[t], l = montarPan(minhas, tem.filter(x => x.t == t), TIPOS_PAN[t][1] - fora[t].length, R), sabe = J || minhas.length, novas = l.filter(x => !minhas.includes(x));
    const sobe = sabe ? novas.length > 0 : l.length > 0 && R.somada(somaPecas(l)) > R.somada(d) + R.folga && R.cabe(ptsPan(somaPecas(l)), ptsPan(d));
    melhor[t] = sobe ? l : minhas; if (!sobe) continue;
    if ((sabe || !ptsPan(d)) && !(t == 'obra' && quadros && !quadros.unica)) for (const x of novas) { let sai = minhas[l.indexOf(x)]; while (sai && l.includes(sai)) sai = minhas[l.indexOf(sai)]; trocas.push({x, sai: sai || null, dano: valorPeca(x) - (sai ? valorPeca(sai) : 0), pts: ptsPeca(x) - ptsPeca(sai)}) } // a que saiu desta vaga pode ter ido para outra: quem fica de fora é a última
    else { const s = somaPecas(l), a = sabe ? somaPecas(minhas) : d; trocas.push({todas: l, dano: valorPan(s) - valorPan(a), pts: ptsPan(s) - ptsPan(a)}) }
  }
  trocas.sort((a, b) => R.foco == 'cp' ? b.pts - a.pts || b.dano - a.dano : b.dano - a.dano);
  const abertos = !J && !(quadros && quadros.pecas.length) && soma(Object.values(P.por.obra)) > 0; // há quadros colocados, mas não se sabe quais: um marcado pode ser um deles
  return {regua: R, postas, melhor, trocas, duvida, tem, quadros, abertos, foraGuardadas: J ? Object.keys(postas).flatMap(t => foraDaLista(J.tem.filter(i => !J.postas.includes(i)), t)) : [], guardadas: ordem(tem.filter(x => !postas[x.t].includes(x) && !(abertos && x.t == 'obra'))), sabe: !!J || marca.length > 0, J, fora};
}

/* a disposição do menu Pantheon: Colossus no centro, 4 estátuas em volta e 12 quadros no círculo de fora, 6 de cada lado. Em pixels a partir do centro */
const ALTURAS = [-214, -132, -44, 44, 132, 214], VAGAS_PAN = {colosso: [[0, 0]], estatua: [[118, -84], [118, 84], [-118, 84], [-118, -84]], obra: [...ALTURAS.map(y => [Math.sqrt(236 ** 2 - y * y), y]), ...ALTURAS.map(y => [-Math.sqrt(236 ** 2 - y * y), -y])]};
const MOLDURA_PAN = `<svg class="pan-aro" viewBox="-270 -270 540 540" aria-hidden="true"><circle r="236"/><circle r="150"/><path d="M0-262V-160M0 262V160M-262 0H-160M262 0H160"/><path class="runa" d="M0-100V-88M0 100V88M-100 0H-88M100 0H88M-71-71l8 8M71 71l-8-8M71-71l-8 8M-71 71l8-8"/><circle class="runa" r="100"/><circle class="runa pontilhado" r="94"/><circle class="runa" r="88"/></svg>`;
const montagemPan = E => panVer == 'melhor' ? E.melhor : panVer == 'ideal' ? E.ideal : E.postas;
function palcoPan(E, P) {
  const mostra = montagemPan(E), ideal = panVer == 'ideal', h = [MOLDURA_PAN];
  for (const t in VAGAS_PAN) VAGAS_PAN[t].forEach(([x, y], i) => {
    const p = mostra[t][i], antes = E.postas[t][i], lado = t == 'obra' ? x > 0 ? 'dir' : 'esq' : y < 0 ? 'cima' : 'baixo', onde = `style="--x:${Math.round(x)};--y:${Math.round(y)}"`, nova = p && !E.postas[t].includes(p) && (ideal || panVer == 'melhor' && E.trocas.length), falta = nova && !temPeca(p, P);
    const f = !p && E.fora[t][i - mostra[t].length], semSaber = !p && !f && !E.J && ptsPan(P.por[t]) > 0 && !E.postas[t].length, tinha = antes ? ptsPeca(antes) : E.J || E.postas[t].length ? 0 : ptsPan(P.por[t]) / TIPOS_PAN[t][1];
    h.push(p ? bt('panPeca', idPeca(p), `${figPan(p, true)}<span class="rot"><b>${esc(p.n.replace(' (quadro)', ''))}</b><small class="da">${falta ? '<em class="meio">falta</em> ' : nova ? '<em>nova</em> ' : ''}${esc(t == 'obra' ? pontosPan(p) : nova ? '' : `+${p.v}`)}${E.duvida.has(p) && !nova ? ' <i title="Outra estátua dá os mesmos pontos">ou igual</i>' : ''}</small><small class="vale-cp">${nova ? cpMuda(ptsPeca(p) - tinha) : cpDa(p)}</small></span>`, `pan-vaga ${t} ${lado} ${falta ? 'vaga-falta' : nova ? 'vaga-nova' : ''} ${panPeca == idPeca(p) ? 'sel' : ''}`, `${onde} aria-pressed="${panPeca == idPeca(p)}" aria-label="${esc(`${p.n}, ${pontosPan(p)}`)}"`)
      : `<span class="pan-vaga ${t} ${lado} vazia" ${onde}>${f && f.x ? figPan(f.x, true) : `<span class="fig-pan ${t}">${f || semSaber ? semDesenho(t) : '<i>+</i>'}</span>`}${f ? `<span class="rot"><b>${f.x ? esc(f.x.n) : 'Peça sem nome'}</b><small>${f.x ? 'prêmio de temporada, pontos não publicados' : 'nova no jogo, o Illume ainda não conhece'}</small></span>` : semSaber ? '' : '<span class="rot"><small>vaga livre</small></span>'}</span>`);
  });
  return `<div class="palco-pan">${h.join('')}</div>`;
}
/* os pontos de cada deus, como no lado direito do menu do jogo */
function totaisPan(E, P, dele) {
  const junta = q => Object.values(q.por).reduce((t, p) => { for (const g in p) t[g] = (t[g] || 0) + p[g]; return t }, {}), agora = junta(P), d = dele && junta(dele), novo = {...agora};
  const M = montagemPan(E); for (const t in M) if (M[t] != E.postas[t]) { for (const [g, v] of Object.entries(E.J ? somaPecas(E.postas[t]) : P.por[t])) novo[g] -= v; for (const [g, v] of Object.entries(somaPecas(M[t]))) novo[g] = (novo[g] || 0) + v; if (panVer == 'ideal') for (const [g, v] of Object.entries(P.por[t])) novo[g] += v * E.restam[t] }
  const pts = ptsPan(novo), cp = cpDeus(pts), muda = pts - ptsPan(agora);
  return `<div class="cp-pan"><small>${visita() ? 'Este Pantheon dá' : panVer == 'agora' ? 'O seu Pantheon dá' : 'Esta montagem dá'}</small>${cp ? `<b class="cp">≈ ${num(arredonda(cp.v))} CP</b>` : ''}<small>${num(pts)} pontos de deus${muda ? ` · ${cpMuda(muda)}` : ''}</small></div><div class="deuses">${Object.keys(PANTHEON.deuses).sort((a, b) => pesoDeus()[b] - pesoDeus()[a]).map(g => { const v = Math.round(novo[g] || 0), dif = v - (agora[g] || 0); return `<div style="--c:${COR_DEUS[g]}"><b>${g}</b><span class="n">${dif ? `<em class="${dif > 0 ? 'bom' : 'falta'}">${comSinal(dif)}</em> ` : ''}<b>${v}</b></span><small>${PANTHEON.deuses[g][0]} · ${PANTHEON.deuses[g][1]} +${num(v / 10)}%</small>${cp ? `<small class="n">${num(arredonda(cpDeus(v).v))} CP</small>` : ''}${d ? `<small class="dele-pan">${esc(alvo.nome)}: ${d[g] || 0}</small>` : ''}</div>` }).join('')}</div>`;
}
/* a peça no lugar da mais fraca colocada, que é a que o foco tiraria primeiro. null: já está colocada */
function noLugar(x, E, P) {
  const l = E.postas[x.t], R = E.regua, livres = TIPOS_PAN[x.t][1] - E.fora[x.t].length, d = P.por[x.t]; if (l.includes(x) || !livres) return null;
  if (!E.J && !l.length) return {media: ptsPan(d) > 0, dano: valorPeca(x) - valorPan(d) / livres, pts: ptsPeca(x) - ptsPan(d) / livres};
  const sai = l.length < livres ? null : [...l].sort((a, b) => R.cabe(ptsPeca(x), ptsPeca(b)) - R.cabe(ptsPeca(x), ptsPeca(a)) || R.nota(a) - R.nota(b))[0];
  return {sai, dano: valorPeca(x) - (sai ? valorPeca(sai) : 0), pts: ptsPeca(x) - ptsPeca(sai)};
}
const textoLugar = ({sai, media}) => sai ? `no lugar de ${esc(sai.n)}` : media ? 'no lugar de uma peça média sua' : 'numa vaga livre';
const linhaLugar = n => n ? `<small class="no-lugar">${textoLugar(n)}: <span>${mudaTexto(n)}</span></small>` : '';
function fichaPan(E, P) {
  const x = PANTHEON.pecas.find(x => idPeca(x) == panPeca); if (!x) return '<p class="nota pan-aviso">Clique numa peça para ver o que ela dá, quanto muda o Combat Power e de onde vem.</p>';
  const posta = E.postas[x.t].includes(x), outras = E.duvida.get(x);
  return `<div class="ficha-pan"><div class="cab">${figPan(x, true)}<div><b>${esc(x.n)}</b><small>${TIPOS_PAN[x.t][3]}${posta ? ' · colocada' : temPeca(x, P) ? ' · guardada' : ''}</small>${cpDa(x)} <small>${ptsPeca(x)} pontos de deus</small></div></div><ul class="deus-lista">${x.d.map(g => `<li style="--c:${COR_DEUS[g]}"><b>${g} +${x.v}</b> ${esc(PANTHEON.deuses[g].slice(1).map(a => `${a} +${num(x.v / 10)}%`).join(', '))}</li>`).join('')}</ul><div class="de-onde">${linhaLugar(noLugar(x, E, P))}<small>${chancePan(x)} ${esc(x.f)}</small>${outras ? `<small class="nota">Pode ser também ${esc(outras.map(y => y.n).join(' ou '))}: dão os mesmos pontos, e o site oficial não diz qual é. Marque a que você tem para acertar.</small>` : ''}${botaoTenho(x, P)}</div></div>`;
}
/* a chance pública de cada peça, e o que ela vira repetindo; sem número é compra, quest ou conquista */
const chancePan = x => { if (!x.p) return facilPan(x) >= META_FACIL ? '<span class="chance certa" title="Compra, quest, conquista ou crafting: não depende de sorte">garantida</span>' : ''; const em = n => num(100 * (1 - (1 - x.p / 100) ** n)) + '%'; return `<span class="chance ${x.p < 1 ? 'rara' : ''}" title="Chance de já ter caído depois de 10 vezes: ${em(10)}. De 30: ${em(30)}. De 50: ${em(50)}">${String(x.p).replace('.', ',')}% por ${/Chefe de campo/.test(x.f) ? 'chefe' : 'masmorra'}</span>` };
const talvezPosta = (x, P) => x.t == 'estatua' && !panDoJogo() && !temPeca(x, P) && !!P.estatuas && P.estatuas.some(l => l.includes(x));
const linhaPan = (x, P, extra = '', nota = '', muda = null) => `<div class="peca-pan">${figPan(x)}<div class="quem"><span class="nome-pan"><b>${esc(x.n)}</b>${cpDa(x)}${chancePan(x)}</span><small>${esc(x.f)}</small>${nota ? `<small>${nota}</small>` : ''}${talvezPosta(x, P) ? '<small class="meio">pode ser a que você já usa: veja no jogo</small>' : ''}</div><div class="chips">${(muda || Object.entries(pontosPeca(x))).map(chipMuda).join('')}</div><span class="extra">${extra}</span>${botaoTenho(x, P)}</div>`;
const cartaPan = (x, P, nota = '', classe = '', lugar = '', guardada = false) => `<div class="carta-pan ${classe}">${figPan(x)}<div><b>${esc(x.n)}</b><small class="pts">${esc(pontosPan(x))} ${cpDa(x)}</small>${nota ? `<small>${nota}</small>` : ''}${lugar}${nota ? '' : `<small>${chancePan(x)} ${esc(x.f)}</small>`}</div>${guardada && panDoJogo() ? '' : botaoTenho(x, P)}</div>`; // entre as guardadas, todas são da pessoa: a etiqueta só repetiria
/* peça que o Illume não sabe quanto vale */
const cartaFora = ({t, x}, tag = '') => `<div class="carta-pan">${x ? figPan(x) : `<span class="fig-pan ${t}">${semDesenho(t)}</span>`}<div><b>${x ? esc(x.n) : 'Peça sem nome'}</b><small class="pts">${TIPOS_PAN[t][3]} · pontos não publicados</small><small>${x ? esc(x.f) : 'Nova no jogo: nenhuma fonte diz ainda qual é'}</small></div>${tag}</div>`;
/* o que trocar usando só o que já é seu */
function trocasPan(E) {
  if (!E.trocas.length) return E.sabe && !visita() ? `<p class="dica-pan bom">✔ Das peças que você ${E.J ? 'tem' : 'marcou'}, as melhores ${{cp: 'para o CP', danocp: 'para o dano sem perder CP', dano: 'para o dano'}[focoPan()]} já estão colocadas.</p>` : '';
  const vaga = x => TIPOS_PAN[x.t][3].toLowerCase(), lado = (x, faz) => `<span class="par">${figPan(x)}<span><small>${faz}</small><b>${esc(x.n)}</b>${cpDa(x)}</span></span>`;
  return `<div class="trocas-pan"><h3>Você já tem melhor</h3>${E.trocas.slice(0, 6).map(y => y.todas ? `<div class="toda"><span>Coloque ${y.todas.length > 1 ? `as ${y.todas.length} peças` : 'a peça'} de <b>Melhor com o que tem</b> em ${TIPOS_PAN[y.todas[0].t][0]}</span>${efeitoPan(y)}</div>` : `<div>${y.sai ? lado(y.sai, `tire o que está na vaga de ${vaga(y.sai)}${E.duvida.has(y.sai) ? ' (ou a igual que você usa)' : ''}`) : `<span class="par"><span class="fig-pan ${y.x.t}"><i>+</i></span><small>vaga de ${vaga(y.x)} livre</small></span>`}${SETA}${lado(y.x, 'coloque')}<span class="chips">${mudaDeus(y.x, y.sai).map(chipMuda).join('')}</span>${efeitoPan(y)}</div>`).join('')}<p class="nota">No jogo: Menu principal → Pantheon.</p></div>`;
}
/* as colocadas que o Illume não sabe quanto valem: quantas são e o que dão juntas, que é o que falta para o total do site oficial */
function avisoFora(E, P) {
  const n = soma(Object.values(E.fora).map(l => l.length)); if (!n) return '';
  const falta = {}; for (const t in E.fora) if (E.fora[t].length) { const s = somaPecas(E.postas[t]); for (const g in P.por[t]) falta[g] = P.por[t][g] - (s[g] || 0) }
  const l = Object.entries(falta).filter(([, v]) => v).sort((a, b) => b[1] - a[1]);
  return `<p class="nota pan-aviso">${n > 1 ? `De ${n} peças colocadas, o Illume ainda não sabe os pontos` : 'De uma peça colocada, o Illume ainda não sabe os pontos'}.${l.length && l.every(([, v]) => v > 0) ? ` Pelo total do site oficial, ${n > 1 ? 'juntas elas dão' : 'ela dá'} ${l.map(([g, v]) => `${g} +${v}`).join(', ')}.` : ''} As sugestões não mexem ${n > 1 ? 'nelas' : 'nela'}.</p>`;
}
function contaPan() {
  const um = cpDeus(1), melhores = Object.keys(PANTHEON.deuses).sort((a, b) => pesoDeus()[b] - pesoDeus()[a]).slice(0, 3); if (!um) return '';
  return `<details><summary>Como o CP e o dano de cada peça são contados</summary><ul><li><b>Combat Power:</b> cada ponto de deus soma perto de ${num(um.v)} de CP, seja qual for o deus. O jogo não publica a conta: esse peso foi medido em fichas de jogadores.</li><li><b>Por peça:</b> some os pontos dela. Um quadro de +4 em três deuses dá 12 pontos, ≈ ${num(arredonda(cpDeus(12).v))} CP.</li><li><b>Dano:</b> aqui os deuses não valem igual. Para ${classe()}, os que mais rendem são ${melhores.join(', ')}. Por isso uma troca pode subir o dano e baixar o CP.</li><li><b>No lugar de:</b> cada peça é comparada com a mais fraca do mesmo tipo que está colocada, porque é essa que sairia.</li></ul></details>`;
}
function telaPantheon() {
  const f = faccao(), P = lerPantheon(D, f), dele = alvo && alvo.r != 'kr' ? lerPantheon(alvo, String(alvo.s)[0] == '1' ? 'Elyos' : 'Asmodians') : null;
  if (!P) return painel('Pantheon', `<p>Esta leitura ainda não tem os atributos do personagem. ${bt('atualizar', '', 'Ler agora', 'mini')}</p>`);
  const E = estadoPan(P), C = caminhoPan(E, P), meu = !visita(); E.ideal = C.ideal; E.restam = C.restam; if (panVer == 'melhor' && !E.trocas.length || !meu && panVer == 'ideal') panVer = 'agora';
  const R = E.regua, cp = R.foco == 'cp', lista = pecasPan(panTipo).sort((a, b) => R.nota(b) - R.nota(a) || facilPan(b) - facilPan(a)), somando = s => cp || !temDano() ? cpDeus(1) ? `somando ${comSinal(arredonda(cpDeus(s.pts).v))} CP` : '' : `somando ${pct(s.dano)}`, jaDa = {dano: soma(E.trocas.map(y => y.dano)), pts: soma(E.trocas.map(y => y.pts))}, falta = C.passos.length, total = falta ? C.passos[falta - 1].total : {dano: 0, pts: 0};
  const botoes = [['agora', 'Como está'], ...(E.trocas.length ? [['melhor', 'Melhor com o que tem']] : []), ...(meu && falta ? [['ideal', 'Ideal']] : [])];
  const raras = pecasPan().filter(x => facilPan(x) < META_FACIL && !x.semFonte && !temPeca(x, P) && E.ideal[x.t].some(y => R.nota(x) > R.nota(y) + R.folga && R.cabe(ptsPeca(x), ptsPeca(y)))).sort((a, b) => R.nota(b) - R.nota(a)), premios = PANTHEON.temporada.filter(x => x.t == panTipo && (!x.fac || x.fac == f));
  const marcados = marcadas().filter(k => k[0] == 'o').length, pontos = soma(Object.values(P.por.obra)), kais = P.colosso && P.colosso.n == "Zikel's Apparition" && classe() == 'Assassin', sugere = new Map(E.trocas.filter(t => t.x).map(t => [t.x, t]));
  return `<section class="painel pan-menu"><div class="titulo"><div><h2>${meu ? 'Seu Pantheon' : 'Pantheon de ' + esc(D.perfil.nome)}</h2><small>Cada ponto de deus dá 0,1% em dois atributos${cpDeus(1) ? ` e perto de ${num(cpDeus(1).v)} de Combat Power` : ''}. Só conta o que está colocado.</small></div>${botoes.length > 1 ? `<div class="troca" role="group" aria-label="Montagem">${botoes.map(([k, n]) => bt('panVer', k, n, panVer == k ? 'sel' : '', `aria-pressed="${panVer == k}"`)).join('')}</div>` : ''}</div>
    ${meu && falta && panVer == 'ideal' ? `<p class="pan-ideal">${falta > 1 ? `Faltam <b>${falta} peças</b>` : 'Falta <b>1 peça</b>'} para o ideal${E.trocas.length ? ', fora as trocas que você já pode fazer' : ''}: ${mudaTexto({dano: total.dano + jaDa.dano, pts: total.pts + jaDa.pts})} em relação a hoje. O caminho está em <b>O que buscar agora</b>.${E.restam.obra ? ' Os quadros sem desenho são os que você já tem e pode manter.' : ''}</p>` : ''}
    <div class="pan-corpo"><div>${palcoPan(E, P)}${fichaPan(E, P)}${avisoFora(E, P)}${E.abertos ? `<p class="nota pan-aviso">${!meu ? 'O site oficial não diz quais quadros estão colocados.' : `${marcados ? E.quadros ? 'Há combinações demais entre os seus quadros para saber quais estão colocados.' : `Com ${marcados > 1 ? `os ${marcados} quadros marcados` : 'o quadro marcado'} ainda não dá para fechar os ${pontos} pontos dos colocados: falta marcar algum.` : `Os quadros somam ${pontos} pontos, mas o site oficial não diz quais são.`} ${E.quadros ? '' : bt('panMarcar', 'obra', marcados ? 'Marcar mais quadros' : 'Marcar os quadros que eu tenho', 'mini')}`}</p>` : meu && E.quadros && E.quadros.pecas.length && !E.quadros.unica && panVer == 'agora' ? '<p class="nota pan-aviso">Mais de uma combinação dos seus quadros dá esses mesmos pontos. O desenho mostra uma delas.</p>' : ''}</div><aside>${totaisPan(E, P, dele)}</aside></div>${trocasPan(E)}</section>
    ${meu ? `<div class="painel"><div class="titulo"><h2>Guardadas</h2><small>${E.guardadas.length + E.foraGuardadas.length ? `${E.guardadas.length + E.foraGuardadas.length} fora do Pantheon` : 'as que você tem e não estão colocadas'}</small></div>${E.guardadas.length + E.foraGuardadas.length ? `<div class="cartas-pan">${E.guardadas.sort((a, b) => R.nota(b) - R.nota(a)).map(x => { const t = sugere.get(x); const entra = t || E.trocas.length && E.melhor[x.t].includes(x); return cartaPan(x, P, t ? `<b class="bom">Coloque${t.sai ? ` no lugar de ${esc(t.sai.n)}` : ' na vaga livre'}</b>` : entra ? '<b class="bom">Entra na melhor montagem</b>' : '', entra ? 'vale' : '', t ? `<small class="no-lugar">${mudaTexto(t)}</small>` : linhaLugar(noLugar(x, E, P)), true) }).join('')}${E.foraGuardadas.map(y => cartaFora(y, '')).join('')}</div>` : `<p class="nota">${E.J ? 'Nenhuma: tudo o que você tem está colocado.' : `Ainda não sei o que você tem guardado. ${bt('panMarcar', 'estatua', 'Marcar as que eu tenho', 'mini')}`}</p>`}</div>` : ''}
    <div class="painel"><div class="titulo"><h2>O que buscar agora</h2><small>o caminho até a montagem ideal, começando pelo que mais ${cp ? 'sobe o CP' : 'rende'} pelo esforço</small></div>
      ${C.passos.map((y, i) => linhaPan(y.x, P, `<em class="ordem-n">${i + 1}</em>${efeitoPan(y, i ? `<small class="somando">${somando(y.total)}</small>` : '')}`, textoLugar(y), y.sai && mudaDeus(y.x, y.sai))).join('') || `<p class="bom">Nada que dê para alcançar ${cp ? 'sobe o CP do' : 'melhora o'} seu Pantheon hoje.</p>`}
      ${raras.length ? `<details><summary>Melhores ainda, mas dependem de muita sorte (${raras.length})</summary><div class="cartas-pan">${raras.map(x => cartaPan(x, P, '', '', linhaLugar(noLugar(x, E, P)))).join('')}</div></details>` : ''}
      ${kais ? cp ? '<p class="nota">Sobre o Colossus: o do Kaisinel e o do Zikel somam os mesmos pontos, então dão o mesmo CP. A diferença é só no dano, a favor do Kaisinel.</p>' : '<p class="nota">Sobre o Colossus: o do Kaisinel troca Defesa por Double Chance. Na conta do simulador ele rende perto de 3% mais dano que o do Zikel, mas custa 19.000 fragmentos. Dos 8 Assassins de maior CP da América Latina em 24/12/2026, os dois primeiros usam o do Nahma e os outros 6 o do Kaisinel. Nenhum usa o do Zikel.</p>' : ''}
      <p class="nota">As chances são as que estão nos arquivos do jogo, lidas pelo Aion 2 Hub em 16/12/2026. Passe o mouse em uma para ver quanto ela vira depois de 10, 30 e 50 vezes.</p>
      <p class="nota">Nas masmorras Conquest, cuidado com o contador <b>Unobtained Cube Count</b>: são 10 por semana para todos os personagens do servidor, e com 0 você não entra mais até virar a semana.</p>${contaPan()}</div>
    <div class="painel" id="panTodas"><div class="titulo"><h2>Todas as peças</h2><small>${meu ? `você tem ${E.tem.length} de ` : ''}${pecasPan().length}${meu ? '' : ' peças'} · ${f}</small></div><div class="fila">${Object.entries(TIPOS_PAN).map(([t, [n]]) => bt('panTipo', t, `${n} <small>${pecasPan(t).length}</small>`, 'mini op ' + (t == panTipo ? 'sel' : ''), `aria-pressed="${t == panTipo}"`)).join('')}</div>
      ${meu && !E.J ? '<p class="nota">Clique em <b>já tenho</b> nas que você tem, colocadas ou guardadas. O Illume descobre quais estão colocadas e mostra se há uma melhor parada. Fica salvo neste navegador.</p>' : ''}<div class="cartas-pan">${lista.map(x => cartaPan(x, P, '', meu && temPeca(x, P) ? 'tem' : '', meu ? linhaLugar(noLugar(x, E, P)) : '')).join('')}</div>${premios.length ? `<details><summary>Prêmios da Season 1 (${premios.length})</summary><p class="nota">Vão para quem ficou bem colocado e valem até o fim da Season 2. Nenhuma fonte diz ainda quantos pontos dão, então ficam fora das contas.</p><div class="cartas-pan">${premios.map(x => cartaFora({t: x.t, x})).join('')}</div></details>` : ''}</div>
    <p class="nota">${esc(PANTHEON.fonte)} ${PANTHEON.links.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join(' · ')}</p>`;
}
const ACOES_PAN = {panTenho: v => { const l = marcadas(); gravar('pantheon', l.includes(v) ? l.filter(x => x != v) : [...l, v]) }, panTipo: v => { panTipo = v }, panVer: v => { panVer = v }, panPeca: v => { panPeca = panPeca == v ? '' : v }, panMarcar: v => { panTipo = v; setTimeout(() => $('panTodas').scrollIntoView({behavior: 'smooth'})) }};
