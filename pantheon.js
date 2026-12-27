'use strict';
/* ---------- Pantheon: o que está colocado, o que buscar e onde ---------- */
/* O site oficial só mostra o total de cada deus. Tirando o que vem das peças e das Arcanas, e os pontos que todo personagem tem do Monolith (6 de cada deus, 5 de Wisdom e Illusion), sobra o Pantheon.
   Conferido em 24/12/2026 com 15 personagens das duas facções: os três deuses do Colossus deram exatamente 45 ou 55, e as somas das estátuas bateram com 4 estátuas que existem. Wisdom e Illusion conferidos em 27/12/2026 com um personagem de quem se sabia cada quadro */
let PANTHEON = {pecas: [], deuses: {}, links: []}, panTipo = 'colosso', panVer = 'agora', panPeca = '';
const BASE_DEUS = g => g == 'Wisdom' || g == 'Illusion' ? 5 : 6, TIPOS_PAN = {colosso: ['Colossus', 1, 'a peça grande do centro', 'Colossus'], estatua: ['Estátuas', 4, 'Statues, no jogo', 'Estátua'], obra: ['Quadros', 12, 'Artworks, no jogo', 'Quadro']};
/* quanto rende cada ponto, em % de dano: medido no simulador com dois Assassins. Para o Templar, defesa e HP vêm antes */
const PESO_DEUS = {Wisdom: .083, Illusion: .075, Destruction: .07, Time: .045, Death: .02, Justice: .009, Space: .004, Freedom: .003, Life: .002, Destiny: .001};
const PESO_TANQUE = {Justice: .08, Life: .07, Destruction: .05, Time: .045, Wisdom: .05, Illusion: .05, Death: .015, Space: .01, Freedom: .01, Destiny: .005};
/* o quanto cada caminho é fácil (0 a 100); serve só para ordenar. Um quadro de masmorra no Normal cai em 0,75% das vezes, e o de um chefe de campo em 25%, ou sai certo pelos scraps. Abaixo de META_FACIL a peça não entra na montagem que dá para alcançar */
const FACIL_PAN = [[/20\.000 scraps/, 15], [/^(História|Quest regional|Ascension)|ou Ascension/, 90], [/^Conquista/, 65], [/\(Normal\)/, 45], [/Shugo/, 55], [/por 1\.000 scraps/, 60], [/por 5\.000 scraps/, 55], [/: 5\.000 P/, 50], [/: 8\.000 P/, 50], [/: 1[03]\.000 P/, 35], [/: 14\.000 P/, 35], [/: 19\.000 P/, 30], [/Hard/, 20], [/Substance|profissão/, 40], [/./, 12]], META_FACIL = 25;
const facilPan = x => FACIL_PAN.find(([re]) => re.test(x.f))[1];
const pesoDeus = () => classe() == 'Templar' ? PESO_TANQUE : PESO_DEUS, valorPan = d => soma(Object.entries(d).map(([g, v]) => v * pesoDeus()[g]));
const pontosPeca = x => Object.fromEntries(x.d.map(g => [g, x.v])), valorPeca = x => valorPan(pontosPeca(x)), idPeca = x => x.t + ':' + x.n;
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
const marcadas = () => ler('pantheon', []);
/* tem: a pessoa marcou, ou a leitura prova que está colocada */
function temPeca(x, P) { const J = panDoJogo(); if (J) return (x.ids || []).some(i => J.tem.includes(i % 1e6)); return marcadas().includes(idPeca(x)) || !!P && (x.t == 'colosso' ? !!P.colosso && P.colosso.n == x.n : x.t == 'estatua' && !!P.estatuas && P.estatuas.some(l => l.includes(x) && l.length == P.estatuas.filter(y => y == l).length)) }
/* a melhor montagem que dá para alcançar, contando o que a pessoa já tem. "livres" são as vagas que se pode mexer */
function metaPan(tipo, P, livres = TIPOS_PAN[tipo][1]) {
  return pecasPan(tipo).filter(x => facilPan(x) >= META_FACIL || temPeca(x, P)).sort((a, b) => valorPeca(b) - valorPeca(a) || temPeca(b, P) - temPeca(a, P) || facilPan(b) - facilPan(a)).slice(0, livres);
}
/* de onde a pessoa está até a montagem ideal, uma peça por vez: cada nova entra no lugar da pior colocada, já contando as trocas que ela pode fazer hoje. Os ganhos somam.
   Sem saber qual é cada peça colocada, cada vaga vale a média do tipo */
function caminhoPan(E, P) {
  const vagas = {}, faltam = [], passos = [];
  for (const t in TIPOS_PAN) {
    const livres = TIPOS_PAN[t][1] - E.semLista[t], l = E.melhor[t].map(x => ({x, v: valorPeca(x)})), sabe = E.J || l.length;
    vagas[t] = sabe ? [...l, ...Array(Math.max(0, livres - l.length)).fill(0).map(() => ({x: null, v: 0}))] : Array(livres).fill(0).map(() => ({x: null, v: valorPan(P.por[t]) / livres, media: true}));
    const meta = metaPan(t, P, livres); for (const v of vagas[t]) v.fica = meta.includes(v.x);
    faltam.push(...meta.filter(x => !E.melhor[t].includes(x) && !temPeca(x, P)));
  }
  const pior = t => vagas[t].filter(v => !v.fica).sort((a, b) => a.v - b.v)[0], ganho = x => { const v = pior(x.t); return v ? valorPeca(x) - v.v : 0 };
  for (let total = 0; faltam.length;) {
    const [x] = faltam.sort((a, b) => ganho(b) * facilPan(b) - ganho(a) * facilPan(a) || facilPan(b) - facilPan(a)), g = ganho(x), v = pior(x.t); faltam.shift(); if (g <= .012) continue;
    passos.push({x, sai: v.x, vazia: !v.x && !v.media, ganho: g, facil: facilPan(x), total: total += g}); Object.assign(v, {x, v: valorPeca(x), fica: true, media: false});
  }
  return {passos, ideal: Object.fromEntries(Object.entries(vagas).map(([t, l]) => [t, l.map(v => v.x).filter(Boolean)]))};
}
/* missões: uma por tipo de peça, com as próximas a conseguir */
function missoesPan(add) {
  const P = lerPantheon(D, faccao()); if (!P) return;
  const E = estadoPan(P), C = caminhoPan(E, P);
  for (const {x, sai, ganho} of E.trocas.filter(t => t.x).slice(0, 3)) add('pan:troca:' + idPeca(x), {k: 'pan:' + x.t, pan: x.t, nome: TIPOS_PAN[x.t][0], sub: 'Pantheon', img: imgPan(x), grau: x.g}, 'Colocar', sai ? [[sai.n]] : [], [[x.n]], {info: 'você já tem: é só trocar no menu Pantheon', ganho: PESO_SKILL * ganho, facil: 100, cp: cpPan(x, x.t, P)});
  for (const [tipo, q] of [['colosso', 1], ['estatua', 2], ['obra', 3]]) {
    const busca = C.passos.filter(y => y.x.t == tipo).slice(0, q); if (!busca.length) continue;
    const onde = {k: 'pan:' + tipo, pan: tipo, nome: TIPOS_PAN[tipo][0], sub: 'Pantheon', img: imgPan(busca[0].x), grau: busca[0].x.g}, 
      tira = y => y.sai ? [[y.sai.n]] : [];
    for (const {x, ganho, facil, sai} of busca) add('pan:' + idPeca(x), onde, 'Conseguir', tira({sai}), [[x.n]], {info: x.f, ganho: PESO_SKILL * ganho, facil, cp: cpPan(x, tipo, P)});
  }
}

/* ---------- tela ---------- */
const COR_DEUS = {Destruction: '#ff7a5c', Time: '#ffc45c', Wisdom: '#6fb4ff', Illusion: '#b78bff', Death: '#c99ad6', Justice: '#ecc987', Life: '#5fd79a', Freedom: '#6fe0e0', Destiny: '#ff9ec4', Space: '#8fa4ff'};
const chipDeus = (g, v) => `<span class="deus" style="--c:${COR_DEUS[g]}" title="${esc(`${g} [${PANTHEON.deuses[g][0]}]: cada ponto dá 0,1% de ${PANTHEON.deuses[g][1]} e de ${PANTHEON.deuses[g][2]}`)}">${g}${v ? ` <b>+${v}</b>` : ''}</span>`;
const imgPan = x => `pantheon/${x.img}.webp`;
const figPan = x => `<span class="fig-pan g-${x.g} ${x.t}"><img src="${imgPan(x)}" alt="" loading="lazy"></span>`;
const pontosPan = x => `+${x.v} ${x.d.join(', ')}`;
const botaoTenho = (x, P) => { const tem = temPeca(x, P); if (visita() || panDoJogo()) return tem ? `<span class="tag manter">${visita() ? 'colocada' : 'você tem'}</span>` : '<span></span>'; const marca = marcadas().includes(idPeca(x)); return !marca && tem ? '<span class="tag manter">colocada</span>' : bt('panTenho', idPeca(x), marca ? '✔ tenho' : 'já tenho', 'mini ' + (marca ? 'sel-ok' : 'fraco'), `aria-pressed="${marca}"`) };
const ganhoPan = v => temDps() ? `<b class="bom" title="Estimativa do simulador do Assassin, no lugar da sua pior peça">${v < .05 ? 'menos de 0,1' : '≈ +' + num(v)}% de dano</b>` : barrasGanho(v * PESO_SKILL * 3);
/* o que o medidor leu do jogo: as peças que a pessoa tem e as que estão colocadas, pelos 6 últimos dígitos do item, que a negociável e a presa ao personagem dividem */
const panDoJogo = () => !visita() && medidor.r && medidor.r.pantheon || null;
const porNumero = l => l.map(i => PANTHEON.pecas.find(x => (x.ids || []).some(j => j % 1e6 == i))).filter(Boolean);
/* quantas dessas o Illume não tem na lista: aí só se sabe o tipo, pelo começo do número */
const semNome = (l, tipo) => l.filter(i => ({31: 'obra', 32: 'estatua', 33: 'colosso'})[Math.floor(i / 1e4)] == tipo && !porNumero([i]).length).length;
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
  const ordem = l => l.sort((a, b) => valorPeca(b) - valorPeca(a)), tem = pecasPan().filter(x => postas[x.t].includes(x) || temPeca(x, P)), melhor = {}, trocas = [], semLista = Object.fromEntries(Object.keys(postas).map(t => [t, J ? semNome(J.postas, t) : 0])); // colocadas que não estão na lista: ficam onde estão
  for (const t in postas) {
    ordem(postas[t]); const vale = J || postas[t].length ? soma(postas[t].map(valorPeca)) : valorPan(P.por[t]);
    const v = x => valorPeca(x) + (postas[t].includes(x) ? .012 : 0), l = tem.filter(x => x.t == t).sort((a, b) => v(b) - v(a)).slice(0, TIPOS_PAN[t][1] - semLista[t]), sobe = soma(l.map(valorPeca)) > vale + .01;
    melhor[t] = sobe ? l : postas[t]; if (!sobe) continue;
    const entra = l.filter(x => !postas[t].includes(x)), sai = postas[t].filter(x => !l.includes(x)).reverse();
    if (!vale || postas[t].length && !(t == 'obra' && quadros && !quadros.unica)) entra.forEach((x, i) => trocas.push({x, sai: sai[i] || null, ganho: valorPeca(x) - (sai[i] ? valorPeca(sai[i]) : 0)})); else trocas.push({todas: l, ganho: soma(l.map(valorPeca)) - vale});
  }
  const abertos = !J && !(quadros && quadros.pecas.length) && soma(Object.values(P.por.obra)) > 0; // há quadros colocados, mas não se sabe quais: um marcado pode ser um deles
  return {postas, melhor, trocas, duvida, tem, quadros, abertos, guardadas: ordem(tem.filter(x => !postas[x.t].includes(x) && !(abertos && x.t == 'obra'))), sabe: !!J || marca.length > 0, J, semLista};
}

/* a disposição do menu Pantheon: Colossus no centro, 4 estátuas em volta e 12 quadros no círculo de fora, 6 de cada lado. Em pixels a partir do centro */
const ALTURAS = [-214, -132, -44, 44, 132, 214], VAGAS_PAN = {colosso: [[0, 0]], estatua: [[118, -84], [118, 84], [-118, 84], [-118, -84]], obra: [...ALTURAS.map(y => [Math.sqrt(236 ** 2 - y * y), y]), ...ALTURAS.map(y => [-Math.sqrt(236 ** 2 - y * y), -y])]};
const MOLDURA_PAN = `<svg class="pan-aro" viewBox="-270 -270 540 540" aria-hidden="true"><circle r="236"/><circle r="150"/><circle r="92"/><path d="M0-262V-160M0 262V160M-262 0H-160M262 0H160"/></svg>`;
const montagemPan = E => panVer == 'melhor' ? E.melhor : panVer == 'ideal' ? E.ideal : E.postas;
function palcoPan(E, P) {
  const mostra = montagemPan(E), ideal = panVer == 'ideal', h = [MOLDURA_PAN];
  for (const t in VAGAS_PAN) VAGAS_PAN[t].forEach(([x, y], i) => {
    const p = mostra[t][i], lado = t == 'obra' ? x > 0 ? 'dir' : 'esq' : y < 0 ? 'cima' : 'baixo', onde = `style="--x:${Math.round(x)};--y:${Math.round(y)}"`, nova = p && !E.postas[t].includes(p) && (ideal || panVer == 'melhor' && E.trocas.length), falta = nova && !temPeca(p, P);
    const semLista = !p && i < mostra[t].length + E.semLista[t], semSaber = semLista || !p && !E.J && soma(Object.values(P.por[t])) > 0 && !E.postas[t].length;
    h.push(p ? bt('panPeca', idPeca(p), `${figPan(p)}<span class="rot"><b>${esc(p.n.replace(' (quadro)', ''))}</b><small>${falta ? '<em class="meio">falta</em> ' : nova ? '<em>nova</em> ' : ''}${esc(t == 'obra' ? pontosPan(p) : `+${p.v}`)}${E.duvida.has(p) && !nova ? ' <i title="Outra estátua dá os mesmos pontos">ou igual</i>' : ''}</small></span>`, `pan-vaga ${t} ${lado} ${falta ? 'vaga-falta' : nova ? 'vaga-nova' : ''} ${panPeca == idPeca(p) ? 'sel' : ''}`, `${onde} aria-pressed="${panPeca == idPeca(p)}"`)
      : `<span class="pan-vaga ${t} ${lado} vazia" ${onde}><span class="fig-pan ${t}"><i>${semSaber ? '?' : '+'}</i></span>${semLista ? '<span class="rot"><b>Ocupada</b><small>peça fora da lista</small></span>' : ''}</span>`);
  });
  return `<div class="palco-pan">${h.join('')}</div>`;
}
/* os pontos de cada deus, como no lado direito do menu do jogo */
function totaisPan(E, P, dele) {
  const junta = q => Object.values(q.por).reduce((t, p) => { for (const g in p) t[g] = (t[g] || 0) + p[g]; return t }, {}), agora = junta(P), d = dele && junta(dele), novo = {...agora};
  const M = montagemPan(E); for (const t in M) if (M[t] != E.postas[t]) { for (const [g, v] of Object.entries(E.J ? somaPecas(E.postas[t]) : P.por[t])) novo[g] -= v; for (const [g, v] of Object.entries(somaPecas(M[t]))) novo[g] = (novo[g] || 0) + v }
  return `<div class="deuses">${Object.keys(PANTHEON.deuses).sort((a, b) => pesoDeus()[b] - pesoDeus()[a]).map(g => { const v = novo[g] || 0, dif = v - (agora[g] || 0); return `<div style="--c:${COR_DEUS[g]}"><b>${g}</b><span class="n">${dif ? `<em class="${dif > 0 ? 'bom' : 'falta'}">${dif > 0 ? '+' : ''}${dif}</em> ` : ''}<b>${v}</b></span><small>${PANTHEON.deuses[g][0]} · ${PANTHEON.deuses[g][1]} +${num(v / 10)}%</small>${d ? `<small class="n">${esc(alvo.nome)} ${d[g] || 0}</small>` : ''}</div>` }).join('')}</div>`;
}
function fichaPan(E, P) {
  const x = PANTHEON.pecas.find(x => idPeca(x) == panPeca); if (!x) return '<p class="nota">Clique numa peça para ver o que ela dá e de onde vem.</p>';
  const posta = E.postas[x.t].includes(x), outras = E.duvida.get(x);
  return `<div class="ficha-pan"><div class="cab">${figPan(x)}<div><b>${esc(x.n)}</b><small>${TIPOS_PAN[x.t][3]}${posta ? ' · colocada' : temPeca(x, P) ? ' · guardada' : ''}</small></div></div><div class="chips">${x.d.map(g => chipDeus(g, x.v)).join('')}</div><small>${chancePan(x)} ${esc(x.f)}</small>${outras ? `<small class="nota">Pode ser também ${esc(outras.map(y => y.n).join(' ou '))}: dão os mesmos pontos, e o site oficial não diz qual é. Marque a que você tem para acertar.</small>` : ''}${botaoTenho(x, P)}</div>`;
}
/* a chance pública de cada peça, e o que ela vira repetindo; sem número é compra, quest ou conquista */
const chancePan = x => { if (!x.p) return facilPan(x) >= META_FACIL ? '<span class="chance certa" title="Compra, quest, conquista ou crafting: não depende de sorte">garantida</span>' : ''; const em = n => num(100 * (1 - (1 - x.p / 100) ** n)) + '%'; return `<span class="chance ${x.p < 1 ? 'rara' : ''}" title="Chance de já ter caído depois de 10 vezes: ${em(10)}. De 30: ${em(30)}. De 50: ${em(50)}">${String(x.p).replace('.', ',')}% por ${/Chefe de campo/.test(x.f) ? 'chefe' : 'masmorra'}</span>` };
const talvezPosta = (x, P) => x.t == 'estatua' && !panDoJogo() && !temPeca(x, P) && !!P.estatuas && P.estatuas.some(l => l.includes(x));
const linhaPan = (x, P, extra = '', nota = '') => `<div class="peca-pan">${figPan(x)}<div class="quem"><span class="nome-pan"><b>${esc(x.n)}</b>${chancePan(x)}</span><small>${esc(x.f)}</small>${nota ? `<small>${nota}</small>` : ''}${talvezPosta(x, P) ? '<small class="meio">pode ser a que você já usa: veja no jogo</small>' : ''}</div><div class="chips">${x.d.map(g => chipDeus(g, x.v)).join('')}</div><span class="extra">${extra}</span>${botaoTenho(x, P)}</div>`;
const cartaPan = (x, P, nota = '', classe = '') => `<div class="carta-pan ${classe}">${figPan(x)}<div><b>${esc(x.n)}</b><small class="pts">${esc(pontosPan(x))}</small><small>${nota || chancePan(x) + ' ' + esc(x.f)}</small></div>${botaoTenho(x, P)}</div>`;
/* o que trocar usando só o que já é seu */
function trocasPan(E) {
  if (!E.trocas.length) return E.sabe && !visita() ? `<p class="dica-pan bom">✔ Das peças que você ${E.J ? 'tem' : 'marcou'}, as melhores já estão colocadas.</p>` : '';
  return `<div class="trocas-pan"><h3>Você já tem melhor</h3>${E.trocas.slice(0, 6).map(({x, sai, todas, ganho}) => todas ? `<div><span>Coloque os ${todas.length} quadros da montagem sugerida</span>${ganhoPan(ganho)}</div>` : `<div>${sai ? `<span class="par">${figPan(sai)}<span><small>tire${E.duvida.has(sai) ? ' (ou a igual que você usa)' : ''}</small><b>${esc(sai.n)}</b></span></span>${SETA}` : '<span class="par"><small>vaga livre</small></span>'}<span class="par">${figPan(x)}<span><small>coloque</small><b>${esc(x.n)}</b></span></span>${ganhoPan(ganho)}</div>`).join('')}<p class="nota">No jogo: Menu principal → Pantheon.</p></div>`;
}
/* as colocadas que não estão na lista: quantas são e o que dão juntas, que é o que falta para o total do site oficial */
function avisoSemLista(E, P) {
  const n = soma(Object.values(E.semLista)); if (!n) return '';
  const falta = {}; for (const t in E.semLista) if (E.semLista[t]) { const s = somaPecas(E.postas[t]); for (const g in P.por[t]) falta[g] = P.por[t][g] - (s[g] || 0) }
  const l = Object.entries(falta).filter(([, v]) => v).sort((a, b) => b[1] - a[1]);
  return `<p class="nota pan-aviso">${n > 1 ? `${n} peças colocadas ainda não estão` : 'Uma peça colocada ainda não está'} na lista do Illume.${l.length && l.every(([, v]) => v > 0) ? ` ${n > 1 ? 'Juntas, elas dão' : 'Ela dá'} ${l.map(([g, v]) => `${g} +${v}`).join(', ')}.` : ''} As sugestões não mexem ${n > 1 ? 'nelas' : 'nela'}.</p>`;
}
function telaPantheon() {
  const f = faccao(), P = lerPantheon(D, f), dele = alvo && alvo.r != 'kr' ? lerPantheon(alvo, String(alvo.s)[0] == '1' ? 'Elyos' : 'Asmodians') : null;
  if (!P) return painel('Pantheon', `<p>Esta leitura ainda não tem os atributos do personagem. ${bt('atualizar', '', 'Ler agora', 'mini')}</p>`);
  const E = estadoPan(P), C = caminhoPan(E, P), meu = !visita(); E.ideal = C.ideal; if (panVer == 'melhor' && !E.trocas.length || !meu && panVer == 'ideal') panVer = 'agora';
  const lista = pecasPan(panTipo).sort((a, b) => valorPeca(b) - valorPeca(a) || facilPan(b) - facilPan(a)), jaDa = soma(E.trocas.map(y => y.ganho)), falta = C.passos.length, total = falta ? C.passos[falta - 1].total : 0;
  const botoes = [['agora', 'Como está'], ...(E.trocas.length ? [['melhor', 'Melhor com o que tem']] : []), ...(meu && falta ? [['ideal', 'Ideal']] : [])];
  const raras = pecasPan().filter(x => facilPan(x) < META_FACIL && !temPeca(x, P) && valorPeca(x) > Math.min(...E.ideal[x.t].map(valorPeca)) + .012).sort((a, b) => valorPeca(b) - valorPeca(a));
  const marcados = marcadas().filter(k => k[0] == 'o').length, pontos = soma(Object.values(P.por.obra)), kais = P.colosso && P.colosso.n == "Zikel's Apparition" && classe() == 'Assassin', sugere = new Map(E.trocas.filter(t => t.x).map(t => [t.x, t]));
  return `<section class="painel pan-menu"><div class="titulo"><div><h2>${meu ? 'Seu Pantheon' : 'Pantheon de ' + esc(D.perfil.nome)}</h2><small>Cada ponto dá 0,1% em dois atributos. Só conta o que está colocado.</small></div>${botoes.length > 1 ? `<div class="troca" role="group" aria-label="Montagem">${botoes.map(([k, n]) => bt('panVer', k, n, panVer == k ? 'sel' : '', `aria-pressed="${panVer == k}"`)).join('')}</div>` : ''}</div>
    ${meu && falta && panVer == 'ideal' ? `<p class="pan-ideal">${falta > 1 ? `Faltam <b>${falta} peças</b>` : 'Falta <b>1 peça</b>'} para o ideal${jaDa > .05 ? ', fora as trocas que você já pode fazer' : ''}: ${ganhoPan(total + jaDa)} em relação a hoje. O caminho está em <b>O que buscar agora</b>.</p>` : ''}
    <div class="pan-corpo"><div>${palcoPan(E, P)}${avisoSemLista(E, P)}${E.abertos ? `<p class="nota pan-aviso">${!meu ? 'O site oficial não diz quais quadros estão colocados.' : `${marcados ? E.quadros ? 'Há combinações demais entre os seus quadros para saber quais estão colocados.' : `Com ${marcados > 1 ? `os ${marcados} quadros marcados` : 'o quadro marcado'} ainda não dá para fechar os ${pontos} pontos dos colocados: falta marcar algum.` : `Os quadros somam ${pontos} pontos, mas o site oficial não diz quais são.`} ${E.quadros ? '' : bt('panMarcar', 'obra', marcados ? 'Marcar mais quadros' : 'Marcar os quadros que eu tenho', 'mini')}`}</p>` : meu && E.quadros && E.quadros.pecas.length && !E.quadros.unica && panVer == 'agora' ? '<p class="nota pan-aviso">Mais de uma combinação dos seus quadros dá esses mesmos pontos. O desenho mostra uma delas.</p>' : ''}</div><aside>${totaisPan(E, P, dele)}${fichaPan(E, P)}</aside></div>${trocasPan(E)}</section>
    ${meu ? `<div class="painel"><div class="titulo"><h2>Guardadas</h2><small>${E.guardadas.length ? `${E.guardadas.length} fora do Pantheon, da melhor para a pior` : 'as que você tem e não estão colocadas'}</small></div>${E.guardadas.length ? `<div class="cartas-pan">${E.guardadas.map(x => { const t = sugere.get(x); const entra = t || E.trocas.length && E.melhor[x.t].includes(x); return cartaPan(x, P, t ? `<b class="bom">Coloque${t.sai ? ` no lugar de ${esc(t.sai.n)}` : ' na vaga livre'}</b>` : entra ? '<b class="bom">Entra na melhor montagem</b>' : '', entra ? 'vale' : '') }).join('')}</div>` : `<p class="nota">${E.J ? 'Nenhuma: tudo o que você tem está colocado.' : `Ainda não sei o que você tem guardado. ${bt('panMarcar', 'estatua', 'Marcar as que eu tenho', 'mini')}`}</p>`}</div>` : ''}
    <div class="painel"><div class="titulo"><h2>O que buscar agora</h2><small>o caminho até a montagem ideal, começando pelo que mais rende pelo esforço</small></div>
      ${C.passos.map(({x, sai, vazia, ganho, total}, i) => linhaPan(x, P, `<em class="ordem-n">${i + 1}</em><span class="soma-pan">${ganhoPan(ganho)}${temDps() && i ? `<small>somando ${pct(total)}</small>` : ''}</span>`, sai ? `no lugar de ${esc(sai.n)}` : vazia ? 'numa vaga livre' : '')).join('') || '<p class="bom">Nada que dê para alcançar melhora o seu Pantheon hoje.</p>'}
      ${raras.length ? `<details><summary>Melhores ainda, mas dependem de muita sorte (${raras.length})</summary><div class="cartas-pan">${raras.map(x => cartaPan(x, P)).join('')}</div></details>` : ''}
      ${kais ? '<p class="nota">Sobre o Colossus: o do Kaisinel troca Defesa por Double Chance. Na conta do simulador ele rende perto de 3% mais dano que o do Zikel, mas custa 19.000 fragmentos. Dos 8 Assassins de maior CP da América Latina em 24/12/2026, os dois primeiros usam o do Nahma e os outros 6 o do Kaisinel. Nenhum usa o do Zikel.</p>' : ''}
      <p class="nota">As chances são as que estão nos arquivos do jogo, lidas pelo Aion 2 Hub em 16/12/2026. Passe o mouse em uma para ver quanto ela vira depois de 10, 30 e 50 vezes.</p>
      <p class="nota">Nas masmorras Conquest, cuidado com o contador <b>Unobtained Cube Count</b>: são 10 por semana para todos os personagens do servidor, e com 0 você não entra mais até virar a semana.</p></div>
    <div class="painel" id="panTodas"><div class="titulo"><h2>Todas as peças</h2><small>${meu ? `você tem ${E.tem.length} de ` : ''}${pecasPan().length}${meu ? '' : ' peças'} · ${f}</small></div><div class="fila">${Object.entries(TIPOS_PAN).map(([t, [n]]) => bt('panTipo', t, `${n} <small>${pecasPan(t).length}</small>`, 'mini op ' + (t == panTipo ? 'sel' : ''), `aria-pressed="${t == panTipo}"`)).join('')}</div>
      ${meu && !E.J ? '<p class="nota">Clique em <b>já tenho</b> nas que você tem, colocadas ou guardadas. O Illume descobre quais estão colocadas e mostra se há uma melhor parada. Fica salvo neste navegador.</p>' : ''}<div class="cartas-pan">${lista.map(x => cartaPan(x, P, '', meu && temPeca(x, P) ? 'tem' : '')).join('')}</div></div>
    <p class="nota">${esc(PANTHEON.fonte)} ${PANTHEON.links.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join(' · ')}</p>`;
}
const ACOES_PAN = {panTenho: v => { const l = marcadas(); gravar('pantheon', l.includes(v) ? l.filter(x => x != v) : [...l, v]) }, panTipo: v => { panTipo = v }, panVer: v => { panVer = v }, panPeca: v => { panPeca = panPeca == v ? '' : v }, panMarcar: v => { panTipo = v; setTimeout(() => $('panTodas').scrollIntoView({behavior: 'smooth'})) }};
