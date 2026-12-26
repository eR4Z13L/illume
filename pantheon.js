'use strict';
/* ---------- Pantheon: o que está colocado, o que buscar e onde ---------- */
/* O site oficial só mostra o total de cada deus. Tirando o que vem das peças e das Arcanas, e os 6 pontos que todo personagem tem, sobra o Pantheon.
   Conferido em 24/12/2026 com 15 personagens das duas facções: os três deuses do Colossus deram exatamente 45 ou 55, e as somas das estátuas bateram com 4 estátuas que existem */
let PANTHEON = {pecas: [], deuses: {}, links: []}, panTipo = 'colosso';
const BASE_DEUS = 6, TIPOS_PAN = {colosso: ['Colossus', 1, 'a peça grande do centro'], estatua: ['Estátuas', 4, 'Statues, no jogo'], obra: ['Obras', 12, 'Artworks, os quadros']};
/* quanto rende cada ponto, em % de dano: medido no simulador com dois Assassins. Para o Templar, defesa e HP vêm antes */
const PESO_DEUS = {Wisdom: .083, Illusion: .075, Destruction: .07, Time: .045, Death: .02, Justice: .009, Space: .004, Freedom: .003, Life: .002, Destiny: .001};
const PESO_TANQUE = {Justice: .08, Life: .07, Destruction: .05, Time: .045, Wisdom: .05, Illusion: .05, Death: .015, Space: .01, Freedom: .01, Destiny: .005};
/* o quanto cada caminho é fácil (0 a 100); serve só para ordenar. Abaixo de META_FACIL a peça não entra na montagem que dá para alcançar */
const FACIL_PAN = [[/20\.000 scraps/, 15], [/^(História|Quest regional|Ascension)|ou Ascension/, 90], [/^Conquista/, 65], [/\(Normal\)/, 70], [/Shugo/, 55], [/por 1\.000 scraps/, 55], [/por 5\.000 scraps/, 45], [/: 5\.000 P/, 50], [/: 8\.000 P/, 50], [/: 1[03]\.000 P/, 35], [/: 14\.000 P/, 35], [/: 19\.000 P/, 30], [/Hard/, 20], [/Substance|profissão/, 40], [/./, 12]], META_FACIL = 25;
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
  for (const g in p) p[g] = Math.max(0, Math.round(p[g] - BASE_DEUS));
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
function temPeca(x, P) { return marcadas().includes(idPeca(x)) || !!P && (x.t == 'colosso' ? !!P.colosso && P.colosso.n == x.n : x.t == 'estatua' && !!P.estatuas && P.estatuas.some(l => l.includes(x) && l.length == P.estatuas.filter(y => y == l).length)) }
/* quanto vale a pior peça colocada: é o lugar dela que uma nova ocupa. Nas obras não dá para saber qual é cada uma, então vale a média */
function piso(tipo, P) {
  if (!P) return 0; if (tipo == 'colosso') return P.colosso ? valorPeca(P.colosso) : 0;
  return tipo == 'estatua' && P.estatuas ? P.estatuas.length < 4 ? 0 : Math.min(...P.estatuas.map(l => valorPeca(l[0]))) : valorPan(P.por[tipo]) / TIPOS_PAN[tipo][1];
}
function buscarPan(P, tipo) {
  const p = piso(tipo, P); let l = pecasPan(tipo).filter(x => !temPeca(x, P)).map(x => ({x, ganho: valorPeca(x) - p, facil: facilPan(x)})).filter(y => y.ganho > .012);
  return l.sort((a, b) => b.ganho * b.facil - a.ganho * a.facil || b.facil - a.facil);
}
/* a melhor montagem que dá para alcançar, contando o que a pessoa já tem */
function metaPan(tipo, P) {
  return pecasPan(tipo).filter(x => facilPan(x) >= META_FACIL || temPeca(x, P)).sort((a, b) => valorPeca(b) - valorPeca(a) || facilPan(b) - facilPan(a)).slice(0, TIPOS_PAN[tipo][1]);
}
/* missões: uma por tipo de peça, com as próximas a conseguir */
function missoesPan(add) {
  const P = lerPantheon(D, faccao()); if (!P) return;
  for (const [tipo, q] of [['colosso', 1], ['estatua', 2], ['obra', 3]]) {
    const onde = {k: 'pan:' + tipo, pan: tipo, nome: TIPOS_PAN[tipo][0], sub: 'Pantheon'}, sai = tipo == 'colosso' && P.colosso ? [[P.colosso.n]] : [];
    for (const {x, ganho, facil} of buscarPan(P, tipo).slice(0, q)) add('pan:' + idPeca(x), onde, 'Conseguir', sai, [[x.n]], {info: x.f, ganho: PESO_SKILL * ganho, facil, cp: cpPan(x, tipo, P)});
  }
}

/* ---------- tela ---------- */
const COR_DEUS = {Destruction: '#ff7a5c', Time: '#ffc45c', Wisdom: '#6fb4ff', Illusion: '#b78bff', Death: '#c99ad6', Justice: '#ecc987', Life: '#5fd79a', Freedom: '#6fe0e0', Destiny: '#ff9ec4', Space: '#8fa4ff'};
const FORMA = {colosso: 'M12 2a3 3 0 0 1 3 3c0 1-.5 1.9-1.2 2.4L18 9l1.5 6h-3L16 12v6H8v-6l-.5 3h-3L6 9l4.2-1.6A3 3 0 0 1 12 2zM5 18h14v4H5z', estatua: 'M12 3a3.5 3.5 0 0 1 2 6.4V11c2.5.4 4 2 4 5H6c0-3 1.5-4.6 4-5V9.4A3.5 3.5 0 0 1 12 3zM8 16v3h8v-3M6 19h12v2.5H6z', obra: 'M3 4h18v16H3zM6 7h12v10H6zM6 15l3.5-4 3 3 2-2 3.5 3.5'};
const forma = t => `<svg class="forma" viewBox="0 0 24 24" aria-hidden="true"><path d="${FORMA[t]}"/></svg>`;
const chipDeus = (g, v) => `<span class="deus" style="--c:${COR_DEUS[g]}" title="${esc(`${g} [${PANTHEON.deuses[g][0]}]: cada ponto dá 0,1% de ${PANTHEON.deuses[g][1]} e de ${PANTHEON.deuses[g][2]}`)}">${g}${v ? ` <b>+${v}</b>` : ''}</span>`;
const botaoTenho = (x, P) => { if (visita()) return temPeca(x, P) ? '<span class="tag manter">colocada</span>' : '<span></span>'; const marca = marcadas().includes(idPeca(x)), certa = !marca && temPeca(x, P); return certa ? '<span class="tag manter">colocada</span>' : bt('panTenho', idPeca(x), marca ? '✔ tenho' : 'já tenho', 'mini ' + (marca ? 'sel-ok' : 'fraco'), `aria-pressed="${marca}" title="${marca ? 'Clique para desmarcar' : 'Marque se já conseguiu: ela sai da lista do que buscar'}"`) };
const ganhoPan = v => temDps() ? `<b class="bom" title="Estimativa do simulador do Assassin, no lugar da sua pior peça">≈ +${num(Math.max(.1, v))}% de dano</b>` : barrasGanho(v * PESO_SKILL * 3);
function vagasPan(tipo, P) {
  if (tipo == 'colosso') return P.colosso ? `<p class="posto"><b>${esc(P.colosso.n)}</b> ${chipDeus(P.colosso.d[0], P.colosso.v)}</p>` : '<p class="posto falta">Não reconheci o Colossus. Confira se há um colocado.</p>';
  if (tipo == 'estatua' && P.estatuas) return `<ul class="vagas">${P.estatuas.map(l => `<li title="${esc(l.length > 1 ? `Dão os mesmos pontos, então pode ser qualquer uma: ${l.map(x => x.n).join(', ')}` : l[0].n)}">${forma('estatua')}<span><b>${l[0].d.join(' + ')}</b><small>${esc(l.map(x => x.n).join(' ou '))}</small></span><em>${l[0].v}</em></li>`).join('')}${'<li class="vaga-livre"><span><b>vaga livre</b></span></li>'.repeat(4 - P.estatuas.length)}</ul>`;
  const q = soma(Object.values(P.por[tipo])), cheio = soma(metaPan(tipo, P).map(x => x.d.length * x.v)); return `<p class="posto"><b>${num(q / TIPOS_PAN[tipo][1])}</b> pontos por ${tipo == 'obra' ? 'obra' : 'estátua'}, em média${cheio > q ? ` <small>(a montagem sugerida dá ${num(cheio / TIPOS_PAN[tipo][1])})</small>` : ''}</p>`;
}
function cartaoTipo(tipo, P, dele) {
  const [nome, q, dica] = TIPOS_PAN[tipo], sugerida = somaPecas(metaPan(tipo, P)), agora = P.por[tipo], meta = valorPan(sugerida) > valorPan(agora) + .1 ? sugerida : {}, gs = [...new Set([...Object.keys(agora), ...Object.keys(meta)])].sort((a, b) => pesoDeus()[b] - pesoDeus()[a]);
  const falta = Object.keys(meta).length;
  return `<section class="painel pan-tipo ${panTipo == tipo ? 'sel' : ''}"><div class="titulo"><div class="cab">${forma(tipo)}<div><h2>${nome}</h2><small>${q} ${q > 1 ? 'vagas' : 'vaga'} · ${dica}</small></div></div>${falta ? `<span class="tag rolar">dá para subir</span>` : '<span class="tag manter">bom</span>'}</div>
    ${vagasPan(tipo, P)}<div class="deuses">${gs.map(g => { const v = agora[g] || 0, m = meta[g] || 0, d = dele && dele.por[tipo][g] || 0; return `<div style="--c:${COR_DEUS[g]}"><span><b>${g}</b><small>${PANTHEON.deuses[g][1]} +${num(v / 10)}%</small></span><div class="barra"><i style="width:${Math.min(100, 100 * v / Math.max(m, v, 1))}%"></i></div><span class="n"><b>${v}</b> <small>${m > v ? `de ${m}` : m < v && m ? `a sugerida usa ${m}` : ''}${dele ? ` · ${esc(alvo.nome)} ${d}` : ''}</small></span></div>` }).join('')}</div></section>`;
}
const linhaPan = (x, P, extra = '') => `<div class="peca-pan"><span class="fig-pan">${forma(x.t)}</span><div class="quem"><b>${esc(x.n)}</b><small>${esc(x.f)}</small></div><div class="chips">${x.d.map(g => chipDeus(g, x.v)).join('')}</div><span class="extra">${extra}</span>${botaoTenho(x, P)}</div>`;
function telaPantheon() {
  const f = faccao(), P = lerPantheon(D, f), dele = alvo && alvo.r != 'kr' ? lerPantheon(alvo, String(alvo.s)[0] == '1' ? 'Elyos' : 'Asmodians') : null;
  if (!P) return painel('Pantheon', `<p>Esta leitura ainda não tem os atributos do personagem. ${bt('atualizar', '', 'Ler agora', 'mini')}</p>`);
  const todas = Object.keys(TIPOS_PAN).flatMap(t => buscarPan(P, t).slice(0, t == 'colosso' ? 1 : t == 'estatua' ? 2 : 5)).sort((a, b) => b.ganho * b.facil - a.ganho * a.facil), minhas = marcadas(), lista = pecasPan(panTipo).sort((a, b) => valorPeca(b) - valorPeca(a) || facilPan(b) - facilPan(a)), nMinhas = pecasPan().filter(x => temPeca(x, P)).length;
  const guardadas = pecasPan('estatua').filter(x => minhas.includes(idPeca(x)) && P.estatuas && !P.estatuas.some(l => l.includes(x)) && valorPeca(x) > piso('estatua', P) + .01), kais = P.colosso && P.colosso.n == "Zikel's Apparition" && classe() == 'Assassin';
  return `<p class="nota pan-intro">O Pantheon é a sua coleção de estátuas e quadros. Cada ponto dá 0,1% em dois atributos, e só conta o que está <b>colocado</b>. No jogo: Menu principal → Pantheon. A segunda parte de cada número é a montagem sugerida: a melhor entre as peças que dá para conseguir.</p>
    <div class="pan-tipos">${Object.keys(TIPOS_PAN).map(t => cartaoTipo(t, P, dele)).join('')}</div>
    ${guardadas.length ? `<p class="dica">${icone('Pantheon')}<span>Você marcou <b>${esc(guardadas.map(x => x.n).join(', '))}</b>, que vale mais do que uma estátua colocada. Troque no menu Pantheon do jogo.</span></p>` : ''}
    <div class="painel"><div class="titulo"><h2>O que buscar agora</h2><small>a primeira é a que mais rende pelo esforço</small></div>
      ${todas.map(({x, ganho}, i) => linhaPan(x, P, `<em class="ordem-n">${i + 1}</em>${ganhoPan(ganho)}`)).join('') || '<p class="bom">Nada que dê para alcançar melhora o seu Pantheon hoje.</p>'}
      ${kais ? '<p class="nota">Sobre o Colossus: o do Kaisinel troca Defesa por Double Chance. Na conta do simulador ele rende perto de 3% mais dano que o do Zikel, mas custa 19.000 fragmentos. Dos 8 Assassins de maior CP da América Latina em 24/12/2026, os dois primeiros usam o do Nahma e os outros 6 o do Kaisinel. Nenhum usa o do Zikel.</p>' : ''}
      <p class="nota">Nas masmorras Conquest, cuidado com o contador <b>Unobtained Cube Count</b>: são 10 por semana para todos os personagens do servidor, e com 0 você não entra mais até virar a semana.</p></div>
    <div class="painel"><div class="titulo"><h2>Todas as peças</h2><small>${visita() ? '' : `você tem ${nMinhas} de `}${pecasPan().length}${visita() ? ' peças' : ''} · ${f}</small></div><div class="fila">${Object.entries(TIPOS_PAN).map(([t, [n]]) => bt('panTipo', t, `${n} <small>${pecasPan(t).length}</small>`, 'mini op ' + (t == panTipo ? 'sel' : ''), `aria-pressed="${t == panTipo}"`)).join('')}</div>
      <p class="nota">O site oficial não diz quais peças ${visita() ? 'este jogador tem' : 'você tem'} guardadas.${visita() ? '' : ' Marque as que já conseguiu: elas saem da lista de cima. Fica salvo neste navegador.'}</p>${lista.map(x => linhaPan(x, P)).join('')}</div>
    <p class="nota">${esc(PANTHEON.fonte)} ${PANTHEON.links.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join(' · ')}</p>`;
}
const ACOES_PAN = {panTenho: v => { const l = marcadas(); gravar('pantheon', l.includes(v) ? l.filter(x => x != v) : [...l, v]) }, panTipo: v => { panTipo = v }};
