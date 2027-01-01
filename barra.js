'use strict';
/* ---------- a barra e a macro, nas páginas Calculadora e Skills ---------- */
/* a mesma disposição do jogo: 12 colunas em 3 grupos de 4, e 4 camadas com a 0 embaixo. A coluna do botão esquerdo só aceita uma skill.
   Cada casa é "camada-coluna". O que está dentro de cada coluna sai de baixo para cima */
const COLUNA_ESQ = 10, POR_GRUPO = 4;
const TECLAS = ['1','2','3','4','5','6','7','8','Q','E','Esq','Dir'];
const MODOS = {macro: ['macro', 'A macro aperta esta tecla sem parar'], segurar: ['segurar', 'Você segura a tecla; ela alterna com a macro, uma por uma'], mao: ['mão', 'Você aperta. Cada skill sai cerca de 1,3 s depois de ficar pronta']};
const BARRA_COMUM = {'0-10': 'Quick Slice', '0-11': 'Insignia Explosion', '1-11': 'Heart Gore', '2-11': 'Savage Roar', '0-8': 'Flash Slice', '0-9': 'Illusive Clone', '1-9': 'Swift Contract', '0-0': 'Assault Ambush', '0-1': 'Savage Fang', '1-1': 'Ambush', '0-2': 'Shadowstrike'};
let medidor = {de: '', r: null, leu: false, vez: 0}; // vez: a leitura do personagem em que o medidor foi lido

const temBarraComum = () => classe() == 'Assassin';
/* o que está na tela agora. As contas abaixo aceitam no lugar dele outro preset (presets.js), que tem os mesmos campos */
const barraViva = () => ({barra, modos: ler('modos', {}), macro: ler('macro', []), espec: ler('espec', {})});
const barraUsada = (q = {barra}) => Object.keys(q.barra).length ? q.barra : temBarraComum() ? BARRA_COMUM : {};
const pilhaDe = (c, b = barraUsada()) => [0, 1, 2, 3].map(r => b[r + '-' + c]).filter(Boolean);
/* sem escolha da pessoa: o ataque básico fica segurado e a tecla do Heart Gore fica na macro */
function modoDe(c, q = barraViva()) {
  const m = q.modos[c]; if (m) return m; const p = pilhaDe(c, barraUsada(q));
  return p.includes('Heart Gore') ? 'macro' : p.includes('Quick Slice') || c == COLUNA_ESQ ? 'segurar' : 'mao';
}
/* as teclas da macro, na ordem em que ela aperta: [{c: coluna, ms: atraso do jogo}] */
function macroDe(q = barraViva()) {
  const l = q.macro, lugar = c => { const i = l.findIndex(x => x.c == c); return i < 0 ? l.length : i };
  return TECLAS.map((_, c) => c).filter(c => pilhaDe(c, barraUsada(q)).length && modoDe(c, q) == 'macro').sort((x, y) => lugar(x) - lugar(y)).map(c => l.find(x => x.c == c) || {c});
}
/* o que o simulador recebe: as teclas da macro vão na ordem dela */
function teclasDe(q = barraViva()) {
  const l = TECLAS.map((_, c) => ({c, modo: modoDe(c, q), pilha: pilhaDe(c, barraUsada(q))})).filter(k => k.pilha.length);
  return [...l.filter(k => k.modo != 'macro'), ...macroDe(q).map(m => l.find(k => k.c == m.c))];
}
function mudarModos(novos, ordem = macroDe()) {
  const m = {...Object.fromEntries(TECLAS.map((_, c) => [c, modoDe(c)])), ...novos};
  gravar('modos', m); gravar('macro', ordem.filter(x => m[x.c] == 'macro'));
}
const cabe = k => !k.endsWith('-' + COLUNA_ESQ) || k[0] == '0';
/* como no jogo, não sobra buraco: o que está em cima desce */
function guardarBarra(b) { barra = {}; TECLAS.forEach((_, c) => pilhaDe(c, b).forEach((n, r) => barra[r + '-' + c] = n)); gravar('barra', barra) }
/* conversão única do formato antigo, em que a coluna era o número da vaga no jogo */
function arrumarColunas() {
  if (ler('colunas', 0)) return; gravar('colunas', 1);
  const nova = ler('modos', null) ? [10, 11, 8, 9, 0, 1, 2, 3, 4, 5, 6, 7] : TECLAS.map((_, c) => c), velha = ler('barra', {}), modos = ler('modos', null), fixo = ler('dpsFixo', null), b = {}, sobra = [];
  for (const [k, n] of Object.entries(velha)) { const [r, c] = k.split('-').map(Number), para = r + '-' + nova[c]; if (cabe(para)) b[para] = n; else sobra.push(n) }
  for (const n of sobra) { const c = TECLAS.findIndex((_, i) => i != COLUNA_ESQ && !pilhaDe(i, b).length), livre = c >= 0 ? '0-' + c : ['1', '2', '3'].flatMap(r => TECLAS.map((_, i) => r + '-' + i)).find(k => cabe(k) && !b[k]); if (livre) b[livre] = n }
  if (Object.keys(velha).length) guardarBarra(b);
  if (modos) gravar('modos', Object.fromEntries(Object.entries(modos).map(([c, m]) => [nova[c], m])));
  if (fixo) gravar('dpsFixo', {...fixo, teclas: fixo.teclas.map(t => ({...t, c: nova[t.c]}))});
  if (!ler('atalhos', null)) { const t = ler('teclas', null); if (t && t.join() != '1,2,3,4,5,6,7,8,9,0,-,=') { teclas = [...TECLAS]; nova.forEach((c, i) => { if (t[i]) teclas[c] = t[i] }); gravar('atalhos', teclas) } }
}

/* a ordem das colunas na tela é da pessoa: mover uma coluna leva a tecla e as skills juntas, então nada muda na conta nem na comparação com o jogo.
   O número da coluna continua sendo o lugar dela no jogo */
function ordemBarra() { const o = ler('ordemBarra', null), l = TECLAS.map((_, c) => c); return Array.isArray(o) && o.length == l.length && l.every(c => o.includes(c)) ? o : l }
const naOrdemDoJogo = () => ordemBarra().every((c, i) => c == i);
function trocarColunas(a, b) {
  const o = [...ordemBarra()], i = o.indexOf(+a), j = o.indexOf(+b); if (i < 0 || j < 0 || i == j) return;
  [o[i], o[j]] = [o[j], o[i]]; gravar('ordemBarra', o); if (naOrdemDoJogo()) apagar('ordemBarra');
}
/* sem arrastar: a skill escolhida anda pelas setas, do teclado ou da tela. lado: para a coluna vizinha que tiver lugar; sobe: 1 sai depois, -1 sai antes. Devolve a vaga em que ela ficou */
const cheia = (c, b) => pilhaDe(c, b).length >= (c == COLUNA_ESQ ? 1 : 4), vagaDe = n => Object.keys(barra).find(k => barra[k] == n) || '';
function moverSkill(k, lado, sobe) {
  const [r, c] = k.split('-').map(Number), n = barra[k], b = {...barra}, o = ordemBarra(); if (!n) return k;
  if (sobe) { const p = r + sobe + '-' + c; if (!b[p]) return k; b[k] = b[p]; b[p] = n; guardarBarra(b); return p }
  let i = o.indexOf(c) + lado; while (o[i] != null && cheia(o[i], b)) i += lado; if (o[i] == null) return k;
  const p = pilhaDe(o[i], b), em = Math.min(r, p.length); delete b[k]; [...p.slice(0, em), n, ...p.slice(em)].forEach((x, j) => { b[j + '-' + o[i]] = x }); guardarBarra(b); return em + '-' + o[i];
}
document.addEventListener('keydown', e => {
  const el = e.target; if (!el.matches || !el.matches('.slot[role=button]')) return; const k = el.dataset.k, d = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1]}[e.key];
  if (e.key == 'Enter' || e.key == ' ') { e.preventDefault(); el.click() }
  else if (d && k && barra[k]) { e.preventDefault(); skill = barra[k]; const para = moverSkill(k, ...d); desenhar(); const v = $('vaga-' + para); if (v) v.focus() }
  else if (e.key == 'Delete' && k && barra[k]) { e.preventDefault(); ACOES.tirarBarra(k); desenhar() }
});
/* pelo teclado: as setas levam a coluna para o lado */
document.addEventListener('keydown', e => {
  const c = e.target.dataset && e.target.dataset.pega, d = {ArrowLeft: -1, ArrowRight: 1}[e.key]; if (!c || !d) return;
  const o = ordemBarra(), vizinha = o[o.indexOf(+c) + d]; if (vizinha == null) return;
  e.preventDefault(); trocarColunas(c, vizinha); desenhar(); const p = document.getElementById('pega' + c); if (p) p.focus();
});

/* ---------- o que o medidor leu do jogo ---------- */
async function pedirMedidor() {
  if (!D || coreano() || visita()) { medidor = {de: '', r: null, leu: false}; return }
  const de = perfil.c, vez = quando || 1; if (medidor.de == de && medidor.vez == vez) return;
  if (medidor.de == de) medidor.vez = vez; else medidor = {de, r: null, leu: false, vez}; // de novo no mesmo personagem: a leitura anterior fica na tela até a nova chegar
  try { const r = await json('api/medidor', {n: D.perfil.nome, s: perfil.s, classe: classe()}); if (medidor.de != de) return; medidor.r = r || medidor.r; gravar('temLutas', !!(medidor.r && medidor.r.lutas)); gravar('temInv', !!(medidor.r && medidor.r.inventario)); if (!Object.keys(barra).length && !ler('presetsBarra', null) && r && r.barra) usarBarraDoJogo() } catch { /* sem o medidor, a barra é a que a pessoa montar */ }
  medidor.leu = true; desenhar();
  if (doJogoAgora() && medidor.r && medidor.r.ficha != null && Date.now() - 1000 * medidor.r.ficha > quando + 5000) atualizar(); // mudou no jogo depois da última leitura
}
const doJogo = () => medidor.r && medidor.r.barra;
const barraDoJogo = () => Object.fromEntries(Object.entries(doJogo().barra).filter(([, n]) => sk(n)));
const lidaDoJogo = () => { const j = doJogo(), naMacro = j.macro.map(x => x.c); return {barra: barraDoJogo(), macro: j.macro, modos: Object.fromEntries(TECLAS.map((_, c) => [c, naMacro.includes(c) ? 'macro' : c == COLUNA_ESQ ? 'segurar' : 'mao'])), espec: {}} };
/* põe na tela a barra, a macro e as especializações de q */
function vestir(q) { guardarBarra(q.barra); gravar('modos', q.modos); gravar('macro', q.macro); gravar('espec', q.espec) }
function usarBarraDoJogo() {
  const j = doJogo(); vestir(lidaDoJogo());
  if (j.teclas) { teclas = TECLAS.map((t, c) => j.teclas[c] || t); gravar('atalhos', teclas) }
}
/* as colunas que não estão como no jogo, e se a macro também mudou */
function difJogo(q = barraViva()) {
  const j = barraDoJogo(), ordem = l => l.map(x => x.c).join();
  return {colunas: TECLAS.map((_, c) => c).filter(c => pilhaDe(c, q.barra).join() != pilhaDe(c, j).join()), macro: ordem(macroDe(q)) != ordem(doJogo().macro.filter(x => pilhaDe(x.c, j).length))};
}

/* ---------- tela ---------- */
/* a tecla, com o desenho do mouse quando é um botão dele */
const RATO = {Esq: ['botão esquerdo', 'M8 2.5V9H3V7.5a5 5 0 0 1 5-5z'], Dir: ['botão direito', 'M8 2.5V9h5V7.5a5 5 0 0 0-5-5z'], Meio: ['botão do meio', 'M7 4h2v4H7z'], M4: ['botão lateral de trás', 'M1.2 12.5h2.6V15H1.2z'], M5: ['botão lateral da frente', 'M1.2 8.5h2.6V11H1.2z']};
const rato = t => RATO[t] ? `<svg class="rato" viewBox="0 0 16 22" aria-hidden="true"><path class="corpo" d="M3 7.5a5 5 0 0 1 10 0V15a5 5 0 0 1-10 0zM3 9h10M8 2.5V9"/><path class="bot" d="${RATO[t][1]}"/></svg>` : '';
const nomeTecla = c => teclas[c] || TECLAS[c];
const kbd = (c, t = nomeTecla(c)) => `<kbd title="${RATO[t] ? 'Mouse: ' + RATO[t][0] : 'Tecla ' + esc(t)}">${rato(t)}${esc(t)}</kbd>`;
const icSkill = n => { const s = sk(n); return s ? `<img src="${esc(s.i)}" alt="${esc(n)}" title="${esc(n)}">` : '' };
function colunaBarra(c, difere, ordem) {
  const p = pilhaDe(c, barra), m = modoDe(c), i = ordem.indexOf(c);
  return `<div class="coluna ${p.length ? 'c-' + m : ''} ${difere ? 'difere' : ''}" draggable="true" data-c="${c}" ${difere ? 'title="Diferente do jogo"' : ''}><span class="pega" id="pega${c}" data-pega="${c}" role="button" tabindex="0" aria-label="Mover a coluna ${esc(nomeTecla(c))} com as setas" title="Arraste para mudar a coluna de lugar"></span>${[3, 2, 1, 0].map(r => cabe(r + '-' + c) ? slotSkill(barra[r + '-' + c], {k: r + '-' + c}) : '<div class="slot nada" aria-hidden="true"></div>').join('')}
    <label class="tecla-c">${rato(nomeTecla(c))}<input class="tecla" id="tecla${c}" data-tecla="${c}" maxlength="8" value="${esc(nomeTecla(c))}" aria-label="Nome da tecla da coluna ${c + 1}" title="Clique para mudar o nome da tecla"></label>
    ${p.length ? bt('modo', c, MODOS[m][0] + (i >= 0 && ordem.length > 1 ? ' ' + (i + 1) : ''), 'modo m-' + m, `title="${MODOS[m][1]}. Clique para mudar"`) : '<span class="modo-vago"></span>'}</div>`;
}
function estadoBarra() {
  const vazia = !Object.keys(barra).length, comum = vazia && temBarraComum() ? bt('barraComum', '', 'Começar pela mais comum', 'mini fraco') : '';
  if (!doJogo()) return `<p class="nota">${vazia ? 'Arraste as skills de baixo para cá, ou clique numa skill e depois na vaga.' : ''} ${visita() || !medidor.leu ? '' : 'Para puxar a barra e a macro direto do jogo, o Illume lê o que o programa Aion2Dps grava neste PC. Ele ainda não gravou nada deste personagem.'} ${comum}</p>`;
  if (vazia) return `<p class="aviso-jogo">Sua barra está vazia aqui. ${bt('barraJogo', '', 'Puxar do jogo', 'mini')} ${comum}</p>`;
  const d = difJogo(), quando = doJogo().quando ? ` em ${hora(doJogo().quando)}` : ''; if (!d.colunas.length && !d.macro) return `<p class="aviso-jogo igual"><span><b>✔ Igual ao jogo</b> <small>lida${quando}. Se você mudou algo lá, entre num mapa para o medidor ler de novo.</small></span></p>`;
  const outro = presetDoJogo(); if (outro) return `<p class="aviso-jogo"><span>No jogo está o preset <b>${esc(outro.nome)}</b> <small>${quando && 'lido' + quando}</small></span>${bt('preUsa', outro.id, 'Usar aqui também', 'mini')}</p>`;
  const noJogo = barraDoJogo(), falta = d.colunas.map(c => { const la = pilhaDe(c, noJogo); return `<span class="at">${kbd(c, (doJogo().teclas || [])[c] || nomeTecla(c))} ${la.length ? la.map(icSkill).join('') : 'vazia'}</span>` }).join('');
  return `<div class="aviso-jogo muda-jogo"><span><b>Diferente do jogo</b> <small>${quando && 'lido' + quando}</small></span>${falta ? `<span class="chips"><small>No jogo:</small>${falta}</span>` : ''}${d.macro ? '<span><small>A macro também está diferente.</small></span>' : ''}<span class="fila">${bt('barraJogo', '', 'Puxar para este preset', 'mini')}${bt('preCria', 'jogo', 'Criar um preset com ela', 'mini fraco', cabePre() ? '' : 'disabled')}</span></div>`;
}
/* a skill escolhida e as setas que a movem: para quem não arrasta, e no celular */
function mexeSkill() {
  const s = sk(skill), k = s ? vagaDe(skill) : '', q = 'mini fraco'; if (!s || s.c == 'Passive') return '<small>Arraste uma skill para outra vaga, ou clique nela para mover com setas. A coluna inteira vai pela alça de cima. Clique em macro, segurar ou mão para trocar.</small>';
  const solta = bt('skill', '', '×', q, 'title="Soltar" aria-label="Soltar esta skill"');
  if (!k) return `<div class="mexe-sk">${icSkill(skill)}<span><b>${esc(skill)}</b> <small>fora da barra. Clique numa vaga vazia para pôr nela, ou</small></span>${bt('poeBarra', skill, 'Pôr na barra', 'mini')}${solta}</div>`;
  const [r, c] = k.split('-').map(Number), alto = pilhaDe(c, barra).length;
  return `<div class="mexe-sk">${icSkill(skill)}<span><b>${esc(skill)}</b> <small>tecla ${esc(nomeTecla(c))}${alto > 1 ? `, a ${r + 1}ª de ${alto} a sair` : ''}</small></span><span class="fila">${bt('andaSk', '-1|0', '← tecla', q, 'title="Passar para a tecla da esquerda"')}${bt('andaSk', '1|0', 'tecla →', q, 'title="Passar para a tecla da direita"')}${bt('andaSk', '0|-1', '↓ sair antes', q, r ? '' : 'disabled')}${bt('andaSk', '0|1', '↑ sair depois', q, r < alto - 1 ? '' : 'disabled')}${bt('tirarBarra', k, 'Tirar da barra', q)}</span>${solta}</div>`;
}
function telaBarra() {
  const d = doJogo() && Object.keys(barra).length ? difJogo().colunas : [], ordem = macroDe().map(x => x.c);
  return `<div class="painel barra-jogo"><div class="titulo"><h2>Barra</h2>${naOrdemDoJogo() ? '<small>a mesma disposição do jogo</small>' : bt('ordemJogo', '', 'Voltar à ordem do jogo', 'mini fraco')}</div>${estadoBarra()}
    <div class="barra-grade">${[0, 1, 2].map(g => `<section><div class="colunas">${ordemBarra().slice(g * POR_GRUPO, (g + 1) * POR_GRUPO).map(c => colunaBarra(c, d.includes(c), ordem)).join('')}</div></section>`).join('')}</div>
    <p class="legenda-barra"><span><i class="m-macro"></i>macro: aperta sozinha</span><span><i class="m-segurar"></i>segurar: você deixa apertada</span><span><i class="m-mao"></i>mão: você aperta na hora</span><span>↑ sai primeiro a de baixo (camada 0)</span></p>
    ${mexeSkill()}</div>`;
}
function telaMacro() {
  const l = macroDe(), j = doJogo(), outras = ordemBarra().filter(c => pilhaDe(c).length && modoDe(c) != 'macro'), segura = outras.filter(c => modoDe(c) == 'segurar'); let n = 0;
  return `<div class="painel tela-macro"><div class="titulo"><h2>Macro</h2>${j && j.gatilho ? `<small>liga com <kbd>${rato(j.gatilho)}${esc(j.gatilho)}</kbd></small>` : ''}</div>
    ${l.length ? `<ol class="lista-macro">${l.map((x, i) => `<li><b class="ordem-n">${i + 1}</b><div>${kbd(x.c)}${x.ms ? `<small title="Espera entre um aperto e outro, como está no jogo">${x.ms} ms</small>` : ''}<div class="pilha">${pilhaDe(x.c).map(s => `<span title="${esc(s)}">${icSkill(s)}<em>${++n}</em></span>`).join('')}</div></div>
      <span class="passos-n">${bt('macroSobe', x.c, '↑', 'mini fraco', i ? 'title="Apertar antes"' : 'disabled')}${bt('macroDesce', x.c, '↓', 'mini fraco', i < l.length - 1 ? 'title="Apertar depois"' : 'disabled')}${bt('macroTira', x.c, '×', 'mini fraco', 'title="Tirar da macro"')}</span></li>`).join('')}</ol>
      <p class="nota">Os números são a ordem em que a macro tenta as skills: em cada tecla sai a primeira que estiver pronta. Para trocar a ordem dentro de uma tecla, arraste na barra.</p>` : '<p class="nota">Nenhuma tecla na macro.</p>'}
    ${outras.length ? `<h4>Pôr na macro</h4><div class="fila">${outras.map(c => bt('macroPoe', c, nomeTecla(c) + ' ' + icSkill(pilhaDe(c)[0]), 'mini fraco poe', `title="${esc(pilhaDe(c).join(', '))}"`)).join('')}</div>` : ''}
    ${segura.length ? `<h4>Você segura</h4><div class="fila">${segura.map(c => `<span class="at">${kbd(c)} ${icSkill(pilhaDe(c)[0])}${esc(pilhaDe(c)[0])}</span>`).join('')}</div>` : ''}
    ${telaOrdem()}
    <small>${temDps() ? 'Mudar aqui refaz o DPS estimado. ' : ''}Nada é alterado no jogo: copie a ordem na janela de macro de lá.${j && j.fila ? ' A fila de skills está ligada no jogo.' : ''}</small></div>`;
}
/* a melhor ordem das skills dentro de cada tecla da macro, pela calculadora: testa todas, aos poucos para não travar a página. Menos de EMPATE é ruído da conta */
const EMPATE = 5;
let ordemMacro = {k: ''};
const chaveOrdem = () => JSON.stringify([teclasDe(), montagem(), especs()]);
const ordensDe = l => l.length < 2 ? [l] : l.flatMap((x, i) => ordensDe([...l.slice(0, i), ...l.slice(i + 1)]).map(r => [x, ...r]));
function testarOrdem() {
  const eu = ordemMacro = {k: chaveOrdem(), feitas: 0, r: null}, m = montagem(), teclas = teclasDe(), espec = especs(), conta = t => contar1(m, t, 'chefe', espec).dps, hoje = conta(teclas);
  const fila = teclas.filter(t => t.modo == 'macro' && t.pilha.length > 1 && t.pilha.length < 6).flatMap(t => ordensDe(t.pilha).map(p => ({c: t.c, p}))); eu.total = fila.length; let melhor = {g: 0};
  const passo = () => {
    if (ordemMacro != eu) return; const t0 = performance.now();
    while (fila.length && performance.now() - t0 < 60) { const x = fila.shift(), g = 100 * (conta(teclas.map(t => t.c == x.c ? {...t, pilha: x.p} : t)) / hoje - 1); eu.feitas++; if (g > melhor.g + .01) melhor = {...x, g} }
    if (fila.length) return setTimeout(passo, 15); eu.r = melhor; if (['Calculadora', 'Skills'].includes(aba)) desenhar();
  }; setTimeout(passo, 30);
}
function telaOrdem() {
  if (!temDps() || !teclasDe().some(t => t.modo == 'macro' && t.pilha.length > 1)) return '';
  const o = ordemMacro.k == chaveOrdem() ? ordemMacro : null, r = o && o.r; if (!o) return `<h4>Melhor ordem para o dano</h4>${bt('ordemTestar', '', 'Testar outras ordens', 'mini')}`;
  return `<h4>Melhor ordem para o dano</h4>${!r ? '<p class="nota" role="status">Testando as ordens na calculadora…</p>' : r.g < EMPATE ? `<p class="nota"><b class="bom">✔ A sua já está entre as melhores.</b> Testei ${o.total} ordens e ${r.g < .1 ? 'nenhuma rende mais' : `a melhor daria só ${pct(r.g)} de dano`}. Menos de ${EMPATE}% é empate nesta conta.</p>` : `<p class="nota">${kbd(r.c)} <span class="pilha">${r.p.map(icSkill).join('')}</span> <b class="bom">≈ ${pct(r.g)} de dano</b>, da primeira para a última. ${bt('ordemUsar', '', 'Usar nesta barra', 'mini')} ${cabePre() ? bt('ordemPreset', '', 'Criar um preset com ela', 'mini fraco') : ''}</p>`}`;
}
const comOrdem = () => { const {c, p} = ordemMacro.r, b = {...barraUsada()}; [0, 1, 2, 3].forEach(r => delete b[r + '-' + c]); p.forEach((n, r) => { b[r + '-' + c] = n }); return b }; // a barra com a melhor ordem achada
const moverMacro = (c, d) => { const l = macroDe(), i = l.findIndex(x => x.c == c), j = i + d; if (!l[j]) return; [l[i], l[j]] = [l[j], l[i]]; mudarModos({}, l) };
/* a barra, a macro e as skills para arrastar: na Calculadora e, em Skills, para editar o preset */
function telaMontar() {
  const usadas = Object.values(barra), lista = c => D.skills.filter(s => s.c == c).map(s => slotSkill(s.n, {usada: usadas.includes(s.n)})).join(''), espec = sk(skill) ? telaEspec(skill) : '';
  return `<div class="topo-barra">${telaBarra()}${telaMacro()}</div>
    <div class="painel"><div class="titulo"><h2>Skills para arrastar</h2><small>traço azul: já está na barra${temEspec() ? ' · clique numa ativa para escolher as especializações' : ''}</small></div><div class="outras-sk">${[['Active', 'Ativas'], ['Dp', 'Estigmas']].map(([c, t]) => `<div><h4>${t}</h4><div class="skills" data-fora>${lista(c)}</div></div>`).join('')}</div>${espec ? `<h3>${esc(skill)}</h3>${espec}` : ''}</div>`;
}
const telaCalculadora = () => telaCompara() + telaMontar() + telaDps();
const ACOES_BARRA = {
  ordemJogo: () => apagar('ordemBarra'),
  modo: c => { const l = Object.keys(MODOS), novo = l[(l.indexOf(modoDe(c)) + 1) % 3]; mudarModos({[c]: novo}, novo == 'macro' ? [...macroDe(), {c: +c}] : macroDe()) },
  macroSobe: c => moverMacro(c, -1), macroDesce: c => moverMacro(c, 1), macroTira: c => mudarModos({[c]: c == COLUNA_ESQ ? 'segurar' : 'mao'}), macroPoe: c => mudarModos({[c]: 'macro'}, [...macroDe(), {c: +c}]),
  tirarBarra: k => { const b = {...barra}; delete b[k]; guardarBarra(b) }, barraComum: () => { guardarBarra(Object.fromEntries(Object.entries(BARRA_COMUM).filter(([, n]) => sk(n)))); ['modos', 'macro'].forEach(apagar) },
  andaSk: v => { moverSkill(vagaDe(skill), ...v.split('|').map(Number)) }, porAqui: k => { const b = {...barra}, de = vagaDe(skill); if (de) delete b[de]; b[k] = skill; guardarBarra(b) },
  poeBarra: n => { const o = ordemBarra().filter(c => c != COLUNA_ESQ), c = o.find(c => !pilhaDe(c, barra).length) ?? o.find(c => !cheia(c, barra)); if (c != null) guardarBarra({...barra, [pilhaDe(c, barra).length + '-' + c]: n}) },
  ordemTestar: testarOrdem, ordemUsar: () => guardarBarra(comOrdem()), ordemPreset: () => criarPreset('Melhor ordem', {...barraViva(), barra: comOrdem()}),
  barraJogo: () => { if (Object.keys(barra).length && !confirm(`Trocar a barra e a macro do preset "${presetEmUso().nome}" pelas que estão no jogo?`)) return false; usarBarraDoJogo() },
};
