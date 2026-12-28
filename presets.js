'use strict';
/* ---------- presets da barra: várias montagens guardadas, uma em uso ---------- */
/* um preset guarda a barra, a macro, como cada tecla é apertada e as especializações. Os níveis ficam de fora de propósito: são do personagem, e assim a comparação mede só a barra.
   O que está em uso mora onde sempre morou (barra, modos, macro e espec, por personagem), então tudo o que muda a barra já muda o preset, e a barra de antes dos presets é o primeiro deles */
const TIPOS_PRESET = {pve: ['PvE', 'contra monstros'], pvp: ['PvP', 'contra jogadores'], livre: ['Livre', 'sem um uso definido']}, MAX_PRESETS = 12, MAX_NOME = 30;
let editaPreset = false, novoPreset = false, contandoPresets = '';

/* {uso: id, l: [{id, nome, tipo, barra, modos, macro, espec}]}; o que está em uso vem sempre da tela */
function presetsBarra() { const g = ler('presetsBarra', null) || {uso: 'p1', l: [{id: 'p1', nome: 'Minha barra', tipo: 'pve'}]}; return {uso: g.uso, l: g.l.map(p => p.id == g.uso ? {...p, ...barraViva()} : p)} }
const presetEmUso = () => { const g = presetsBarra(); return g.l.find(p => p.id == g.uso) };
const cabePre = () => presetsBarra().l.length < MAX_PRESETS;
const barraVazia = p => !Object.keys(p.barra).length;
/* o preset igual à barra que o medidor leu, se houver um que não seja o que está em uso */
const comoNoJogo = p => { if (!doJogo() || barraVazia(p)) return false; const d = difJogo(p); return !d.colunas.length && !d.macro };
const presetDoJogo = () => { const g = presetsBarra(); return g.l.find(p => p.id != g.uso && comoNoJogo(p)) };

/* nome repetido ganha um número: "PvE", "PvE 2" */
const nomeLimpo = t => t.trim().replace(/\s+/g, ' ').slice(0, MAX_NOME).trim();
function nomeLivre(nome, l) {
  const usados = l.map(p => p.nome.toLowerCase()), limpo = nomeLimpo(nome); let n = limpo, i = 2;
  while (usados.includes(n.toLowerCase())) { const fim = ' ' + i++; n = limpo.slice(0, MAX_NOME - fim.length).trim() + fim }
  return n;
}
function criarPreset(nome, q, tipo = presetEmUso().tipo) {
  const {l} = presetsBarra(); if (l.length >= MAX_PRESETS) return; const p = {id: 'p' + (1 + Math.max(...l.map(x => +x.id.slice(1)))), nome: nomeLivre(nome, l), tipo, barra: q.barra, modos: q.modos, macro: q.macro, espec: q.espec};
  gravar('presetsBarra', {uso: p.id, l: [...l, p]}); vestir(p); novoPreset = false; editaPreset = true; avisar(`Preset "${p.nome}" criado. Ele já está em uso, e o anterior ficou guardado.`);
}
const mudarPreset = x => { const g = presetsBarra(); gravar('presetsBarra', {uso: g.uso, l: g.l.map(p => p.id == g.uso ? {...p, ...x} : p)}) };
const DE_QUE = {
  copia: () => [`Cópia de ${presetEmUso().nome.replace(/^Cópia de /, '')}`, barraViva()], jogo: () => ['Do jogo', lidaDoJogo()], vazio: () => ['Preset novo', {barra: {}, modos: {}, macro: [], espec: {}}],
  comum: () => ['Barra mais comum', {barra: Object.fromEntries(Object.entries(BARRA_COMUM).filter(([, n]) => sk(n))), modos: {}, macro: [], espec: {}}],
};

/* ---------- a comparação ---------- */
/* o DPS de cada preset com os mesmos níveis e o mesmo cenário: {id: dps, ou null enquanto a conta não fica pronta}. Faz uma por vez, com pausa entre elas, para não travar a página */
function dpsPresets() {
  const o = usaDps(), m = montagem(o), r = {}, fila = [];
  for (const p of presetsBarra().l) if (!barraVazia(p)) { const t = teclasDe(p), e = especs(p), k = chaveConta(m, t, o.alvo, e); r[p.id] = contas[k] ? contas[k].dps : null; if (!contas[k] && !fila.some(x => x.k == k)) fila.push({k, faz: () => contar1(m, t, o.alvo, e)}) }
  const eu = fila.map(x => x.k).join(); if (!eu || contandoPresets == eu) return r; contandoPresets = eu;
  const passo = () => { if (contandoPresets != eu) return; if (fila.length) { fila.shift().faz(); return setTimeout(passo, 15) } contandoPresets = ''; if (['Calculadora', 'Skills'].includes(aba)) desenhar() };
  setTimeout(passo, 30); return r;
}
/* quem ganha: só há um melhor quando a diferença passa do que a conta erra */
function melhoresPresets(dps) { const l = Object.entries(dps).filter(x => x[1] > 0), topo = Math.max(...l.map(x => x[1])), perto = l.filter(x => 100 * (topo / x[1] - 1) < EMPATE).map(x => x[0]); return l.length < 2 ? {} : perto.length < 2 ? {melhor: perto[0]} : {empate: perto} }
/* as outras classes: a conta não vê a ordem. Dá para ver quanto do dano da pessoa vem das skills que cada preset tem; as que batem sozinhas não contam */
function cobrePreset(p) {
  const P = danoGeral(); if (!P) return null; const tem = new Set(Object.values(p.barra)), l = P.r.skills.filter(s => sk(s.n) && sk(s.n).c != 'Passive' && (P.G.skills[s.n] || {t: 'p'}).t != 'p');
  return {pct: 100 * soma(l.filter(s => tem.has(s.n)).map(s => s.parte)) / (soma(l.map(s => s.parte)) || 1), falta: l.filter(s => !tem.has(s.n))};
}

/* ---------- tela ---------- */
const tagPreset = p => `<span class="tag t-${p.tipo}" title="${TIPOS_PRESET[p.tipo][1]}">${TIPOS_PRESET[p.tipo][0]}</span>`;
const nomeCenario = () => { const o = usaDps(); return `DPS no cenário ${CENARIOS[o.alvo][0]}, com ${o.dae || o.arc || Object.keys(o.mais).length ? 'o que está ligado na Calculadora' : 'os seus níveis de hoje'}` };
function telaPresets() {
  const g = presetsBarra(), eu = g.l.find(p => p.id == g.uso), dps = temDps() ? dpsPresets() : null, top = dps ? melhoresPresets(dps) : {}, cheio = !cabePre();
  const cartao = p => {
    const uso = p.id == g.uso, q = new Set(Object.values(p.barra)).size, macro = macroDe(p).flatMap(x => pilhaDe(x.c, p.barra)), mostra = (macro.length ? macro : TECLAS.flatMap((_, c) => pilhaDe(c, p.barra))).slice(0, 8);
    return `<button type="button" class="preset ${uso ? 'sel' : ''}" id="preset-${p.id}" data-a="preUsa" data-v="${p.id}" aria-pressed="${uso}" title="${uso ? 'Em uso' : 'Usar este preset'}"><span class="preset-nome"><b title="${esc(p.nome)}">${esc(p.nome)}</b>${tagPreset(p)}</span>
      <span class="preset-sk">${barraVazia(p) ? `<small>${uso && editaPreset ? 'vazio: ponha as skills na barra abaixo' : 'vazio: use "Editar a barra" para montar'}</small>` : `<small>${macro.length ? 'macro' : 'barra'}</small>${mostra.map(icSkill).join('')}`}</span>
      <span class="preset-pe"><small>${[uso && '<b class="bom">✔ em uso</b>', q && `${q} skill${q == 1 ? '' : 's'}`, comoNoJogo(p) && 'igual ao jogo'].filter(Boolean).join(' · ')}</small>${!dps || barraVazia(p) ? '' : dps[p.id] == null ? '<small>calculando…</small>' : `<span>${top.melhor == p.id ? '<b class="bom">★</b> ' : ''}<b>${mil(dps[p.id])}</b> <small>de DPS</small></span>`}</span></button>`;
  };
  const comecos = [!barraVazia(eu) && ['copia', `Cópia de "${esc(eu.nome)}"`], doJogo() && ['jogo', 'A barra do jogo'], temBarraComum() && ['comum', 'A mais comum da classe'], ['vazio', 'Vazio']].filter(Boolean);
  return `<div class="painel presets"><div class="titulo"><div><h2>Presets da barra</h2><small>cada um guarda a ordem das skills, a macro e as especializações. O que você muda na barra já fica salvo no que está em uso.</small></div>${bt('preNovo', '', novoPreset ? 'Fechar' : 'Novo preset', 'mini', cheio ? `disabled title="Até ${MAX_PRESETS} presets por personagem"` : `aria-expanded="${novoPreset}"`)}</div>
    ${novoPreset ? `<div class="preset-novo"><small>Começar por:</small>${comecos.map(([k, t]) => bt('preCria', k, t, 'mini fraco')).join('')}</div>` : ''}
    <div class="preset-lista">${g.l.map(cartao).join('')}</div>
    ${dps && g.l.length > 1 ? `<p class="nota">${nomeCenario()}. ${top.empate ? `Menos de ${EMPATE}% entre dois presets é empate.` : ''} ${g.l.some(p => p.tipo == 'pvp') ? AVISO_PVP : ''} ${bt('aba', 'Calculadora', 'Comparar na Calculadora', 'link')}</p>` : ''}
    <div class="preset-acoes"><label>Nome <input id="nomePreset-${eu.id}" data-preset="nome" maxlength="${MAX_NOME}" value="${esc(eu.nome)}" autocomplete="off"></label><span class="troca" role="group" aria-label="Tipo do preset">${Object.entries(TIPOS_PRESET).map(([k, [t, d]]) => bt('preTipo', k, t, eu.tipo == k ? 'sel' : '', `title="${d}" aria-pressed="${eu.tipo == k}"`)).join('')}</span>
      ${bt('preEdita', '', editaPreset ? 'Fechar a barra' : 'Editar a barra', 'mini', `id="editaPreset" aria-expanded="${editaPreset}"`)}${bt('preCria', 'copia', 'Duplicar', 'mini fraco', cheio || barraVazia(eu) ? 'disabled' : '')}${bt('preApaga', '', 'Apagar', 'mini fraco', g.l.length < 2 ? 'disabled title="É o único preset"' : '')}</div></div>${editaPreset ? telaMontar() : ''}`;
}
const AVISO_PVP = 'Nos de PvP o número também é contra monstros: contra jogadores o site não tem como medir.';
/* na Calculadora: escolher o preset e ver qual rende mais */
function telaCompara() {
  const g = presetsBarra(), um = g.l.length < 2, link = bt('aba', 'Skills', 'Criar e editar presets', 'mini fraco'), pvp = g.l.some(p => p.tipo == 'pvp') ? AVISO_PVP : '';
  if (um) return `<div class="painel presets solto"><div class="titulo"><span>Preset em uso: <b>${esc(g.l[0].nome)}</b> ${tagPreset(g.l[0])} <small>${barraVazia(g.l[0]) ? 'Ainda está vazio.' : temDps() ? 'Duplique, mude a ordem na cópia e compare o dano dos dois.' : 'Dá para guardar outros, um para cada uso.'}</small></span><span class="fila">${barraVazia(g.l[0]) ? '' : bt('preCria', 'copia', 'Duplicar', 'mini')}${link}</span></div></div>`;
  const quem = p => `<td><b title="${esc(p.nome)}">${esc(p.nome)}</b><span class="so-cel">${tagPreset(p)}</span></td><td>${tagPreset(p)}</td>`, usar = p => `<td>${p.id == g.uso ? '<b class="bom">✔ em uso</b>' : bt('preUsa', p.id, 'Usar', 'mini fraco', `aria-label="Usar o preset ${esc(p.nome)}"`)}</td>`, linhas = f => g.l.map(p => `<tr class="${p.id == g.uso ? 'eu' : ''}">${quem(p)}${f(p)}${usar(p)}</tr>`).join('');
  let corpo, sub = '', nota = '';
  if (temDps()) {
    const dps = dpsPresets(), top = melhoresPresets(dps), maior = Math.max(1, ...Object.values(dps)), meu = dps[g.uso], pronto = Object.values(dps).every(x => x != null), incerto = g.l.some(p => !barraVazia(p) && palpite(teclasDe(p)));
    sub = nomeCenario();
    corpo = `<tr><th>Preset</th><th>Tipo</th><th>DPS estimado</th><th>Comparado ao em uso</th><th></th></tr>` + linhas(p => { const v = dps[p.id]; return barraVazia(p) ? '<td><small>vazio</small></td><td></td>' : v == null ? '<td><small>calculando…</small></td><td></td>' : `<td>${!pronto ? '' : top.melhor == p.id ? '<span class="tag manter">melhor</span>' : top.empate && top.empate.includes(p.id) ? '<span class="tag rolar">empate</span>' : ''}<span class="barra ${top.melhor == p.id ? 'melhor' : ''}"><i style="width:${100 * v / maior}%"></i></span><b>${mil(v)}</b>${palpite(teclasDe(p)) ? ' <small class="palpite" title="O Heart Gore está fora da macro: a conta supõe 1,3 s entre um aperto e outro">*</small>' : ''}</td><td>${p.id == g.uso || !meu ? '' : varia(meu, v)}</td>` });
    nota = [`Os níveis são os mesmos em todos: a diferença vem só da barra, da macro e das especializações.${top.empate ? ` Menos de ${EMPATE}% é empate nesta conta.` : ''}`, incerto && '* Com o Heart Gore fora da macro, o número é um palpite.', pvp].filter(Boolean).join(' ');
  } else {
    const c = Object.fromEntries(g.l.map(p => [p.id, cobrePreset(p)])), muda = new Set(Object.values(c).map(x => x && x.falta.map(s => s.n).sort().join())).size > 1;
    corpo = `<tr><th>Preset</th><th>Tipo</th>${muda ? '<th>Quanto do seu dano está nela</th><th>Fora da barra</th>' : ''}<th></th></tr>` + linhas(p => !muda ? '' : `<td><span class="barra"><i style="width:${c[p.id].pct}%"></i></span><b>${Math.round(c[p.id].pct)}%</b></td><td>${c[p.id].falta.slice(0, 5).map(s => icSkill(s.n)).join('')}${c[p.id].falta.length > 5 ? ` <small>+${c[p.id].falta.length - 5}</small>` : ''}</td>`);
    nota = `A conta de ${esc(classe())} não vê a ordem da barra nem a macro, então não diz qual preset rende mais.${muda ? ' Ela mostra só quanto do seu dano vem das skills que cada um tem.' : ' As skills de dano na barra são as mesmas em todos.'}`;
  }
  return `<div class="painel presets"><div class="titulo"><div><h2>Presets da barra</h2>${sub ? `<small>${sub}</small>` : ''}</div>${link}</div><table class="preset-tab">${corpo}</table><p class="nota">${nota}</p></div>`;
}
const ACOES_PRESETS = {
  preUsa: id => { const g = presetsBarra(), p = g.l.find(p => p.id == id); if (!p || id == g.uso) return false; gravar('presetsBarra', {uso: id, l: g.l}); vestir(p) },
  preNovo: () => { novoPreset = !novoPreset }, preEdita: () => { editaPreset = !editaPreset }, preTipo: tipo => mudarPreset({tipo}), preCria: k => criarPreset(...DE_QUE[k]()),
  preApaga: () => {
    const g = presetsBarra(), i = g.l.findIndex(p => p.id == g.uso); if (g.l.length < 2 || !confirm(`Apagar o preset "${g.l[i].nome}"? Não dá para desfazer.`)) return false;
    const l = g.l.filter((_, j) => j != i), fica = l[Math.max(0, i - 1)]; gravar('presetsBarra', {uso: fica.id, l}); vestir(fica);
  },
};
document.addEventListener('change', e => {
  if (e.target.dataset.preset != 'nome') return; const eu = presetEmUso(), pedido = nomeLimpo(e.target.value), nome = pedido ? nomeLivre(pedido, presetsBarra().l.filter(p => p.id != eu.id)) : eu.nome;
  if (nome != eu.nome) mudarPreset({nome}); if (pedido && nome != pedido) avisar(`Já existe um preset com esse nome. Este ficou "${nome}".`);
  e.target.value = nome; setTimeout(desenhar, 250); // redesenhar na hora perderia o clique que tirou o foco do campo
});
