/* Títulos: os três em uso, qual dos que a pessoa tem rende mais em cada vaga e quais valem ir buscar.
   Cada título dá uma coisa enquanto está em uso e outra, menor, só por estar na coleção. */
let TITULOS = {lista: [], fonte: '', links: []}, titTipo = '', titVer = 'faltam', titTodos = false, titMais = false;
const TIPOS_TIT = ['Ataque', 'Defesa', 'Utilidade'], GRAU_TIT = ['Unique', 'Legend', 'Rare', 'Common'], POUCOS_TIT = 24, BUSCA_TIT = 6;
/* o quanto cada caminho é garantido, de 0 a 1; serve só para ordenar */
const FACIL_TIT = {quest: .9, masmorra: .8, conquista: .7, monolito: .5, outro: .3}, FACIL_GRAU = {Common: 1, Rare: .9, Legend: .7, Unique: .5};

const titulosPor = () => TITULOS.por ||= new Map(TITULOS.lista.map(x => [x.i, x]));
/* nos títulos das duas facções, só o primeiro número muda: 1 é Elyos, 2 é Asmodian */
const tituloDe = i => titulosPor().get(i) || [i + 1e7, i - 1e7].map(k => titulosPor().get(k)).find(x => x && !x.f);
/* "PvE Damage Boost +4.5%, Attack Bonus +34" vira [[atributo, valor, se é porcentagem]] */
const LIDOS_TIT = new Map();
function efeitosTit(t) {
  if (!LIDOS_TIT.has(t)) LIDOS_TIT.set(t, [...(t || '').matchAll(/([A-Z][A-Za-z -]*?) \+([\d.,]+)(%?)/g)].map(m => [m[1], numero(m[2]), !!m[3]]));
  return LIDOS_TIT.get(t);
}
const CAMPO_TIT = {'Back Attack Damage Boost': 'costas', 'Front Attack Damage Boost': 'frente', 'Cooldown Reduction': 'recarga', Penetration: 'pen'};
const danoTit = (l, W) => W ? soma(l.map(([n, v]) => { const d = linhaDano(n), c = d ? d[0] : NO_CAMPO[n] || CAMPO_TIT[n]; return c ? (W.campo[c] || 0) * (d ? d[1] : 1) * v : 0 })) : 0;
function cpTit(l) { const r = cpLista(l); if (!r) return null; const fora = [...new Set(r.fora.filter(n => !SEM_CP.test(n)))]; return {...r, fora, min: fora.length > 0} }
/* o que muda ao usar um título no lugar de outro */
function trocaTit(x, sai, W) {
  const l = [...efeitosTit(x.e), ...(sai ? efeitosTit(sai.e).map(([n, v, pc]) => [n, -v, pc]) : [])]; const cp = cpTit(l), solto = cp && sai ? efeitosTit(sai.e).map(y => y[0]).filter(n => pesoCp(n) == null && !SEM_CP.test(n) && !efeitosTit(x.e).some(y => y[0] == n)) : [];
  if (solto.length) cp.det += `. O que sai e não tem valor medido: ${solto.join(', ')}`; return {x, sai, dano: danoTit(l, W), cp, solto};
}
const marcadosTit = () => ler('titulos', []);
function meusTitulos() {
  const J = !visita() && medidor.r && medidor.r.titulos || null, S = D.titulos || null, usa = (J || S || {usa: []}).usa.map(tituloDe).filter(Boolean);
  const tem = new Set([...usa, ...(visita() ? [] : (J ? J.tem : marcadosTit()).map(tituloDe).filter(Boolean))]); return {J, S, usa, tem};
}
const faccaoTit = () => String(D.perfil.faccao || '')[0] == 'E' || !D.perfil.faccao && String(perfil.s)[0] == '1' ? 1 : 2;
const daFaccao = (f = faccaoTit()) => TITULOS.lista.filter(x => !x.f || x.f == f);
let contaTit = {k: null};
function estadoTit() {
  const M = meusTitulos(), foco = focoCp(), W = pesosProntos(), k = [D, medidor.r, foco, W, visita(), marcadosTit().join()]; if (contaTit.k && k.every((x, i) => x === contaTit.k[i])) return contaTit.E;
  const cpDe1 = t => t.cp ? t.cp.v : 0, nota = t => foco == 'cp' || !W ? cpDe1(t) + t.dano : 1000 * t.dano + cpDe1(t) / 1000;
  const vale = t => foco == 'cp' || !W ? arredonda(cpDe1(t)) > 0 : t.dano >= .05 && (foco != 'danocp' || arredonda(cpDe1(t)) >= 0);
  const lista = daFaccao(), vagas = TIPOS_TIT.map((nome, t) => {
    const atual = M.usa.find(x => x.t == t) || null, meus = [...M.tem].filter(x => x.t == t), outros = meus.filter(x => x != atual).map(x => trocaTit(x, atual, W)).sort((a, b) => nota(b) - nota(a));
    const semDano = !!W && foco != 'cp' && meus.every(x => Math.abs(danoTit(efeitosTit(x.e), W)) < .05), maisCp = semDano ? [...outros].sort((a, b) => cpDe1(b) - cpDe1(a)).find(x => arredonda(cpDe1(x)) >= 100) : null;
    return {t, nome, atual, tem: meus.length, de: lista.filter(x => x.t == t).length, troca: outros.find(vale) || null, semDano, maisCp};
  });
  const busca = lista.filter(x => !M.tem.has(x) && x.o).map(x => {
    const v = vagas[x.t], eq = trocaTit(x, v.troca ? v.troca.x : v.atual, W), usar = vale(eq), so = efeitosTit(x.c), ter = {dano: danoTit(so, W), cp: cpTit(so)}, r = {x, eq, usar, ter, dano: ter.dano + (usar ? eq.dano : 0), cp: ter.cp && {...ter.cp, v: ter.cp.v + (usar ? cpDe1(eq) : 0), det: [usar && eq.cp.det, ter.cp.det].filter(Boolean).join(', ')}};
    return {...r, facil: FACIL_TIT[x.o] * FACIL_GRAU[x.g], nota: nota(r)};
  }).filter(r => foco == 'cp' || !W ? arredonda(cpDe1(r)) > 0 : r.dano >= .02).sort((a, b) => b.nota * b.facil - a.nota * a.facil);
  const faltam = lista.filter(x => !M.tem.has(x)), todos = faltam.flatMap(x => efeitosTit(x.c));
  contaTit = {k, E: {M, foco, W, lista, vagas, busca, faltam, ganhoTodos: {dano: danoTit(todos, W), cp: cpTit(todos)}, conhece: !!M.J || !visita() && marcadosTit().length > 0}}; return contaTit.E;
}
/* missões: a troca por um que a pessoa já tem, e os dois que mais valem buscar. Sem saber quais ela tem, nenhuma */
function missoesTit(add) {
  const E = estadoTit(); if (!E.conhece) return;
  const ganho = t => PESO_PCT * Math.max(.02, t.dano);
  for (const v of E.vagas) if (v.troca) add('tit:troca:' + v.troca.x.i, {k: 'tit:' + v.t, nome: 'Título de ' + v.nome.toLowerCase(), sub: 'Títulos', grau: v.troca.x.g}, 'Usar', v.atual ? [[v.atual.n]] : [], [[v.troca.x.n]], {info: 'você já tem: é só trocar na janela de títulos do jogo', ganho: ganho(v.troca), facil: 100, cp: v.troca.cp});
  for (const r of E.busca.slice(0, 2)) add('tit:' + r.x.i, {k: 'tit:busca', nome: 'Títulos novos', sub: 'Títulos', grau: r.x.g}, 'Conseguir', [], [[r.x.n]], {info: ondeTit(r.x), ganho: ganho(r), facil: 100 * r.facil, cp: r.cp});
}

/* ---------- tela ---------- */
const ondeTit = x => x.d || 'O jogo não diz de onde vem';
const txtTit = t => efeitosTit(t).map(([n, v, pc]) => `${n} +${num(v)}${pc ? '%' : ''}`).join(', ');
const chipsTit = t => efeitosTit(t).map(([n, v, pc]) => `<span class="at">${esc(n)} <b>+${num(v)}${pc ? '%' : ''}</b></span>`).join('');
const danoTxt = v => Math.abs(v) < .02 ? '' : `<span class="${v > 0 ? 'bom' : 'falta'}">${v < 0 ? '−' : '+'}${Math.abs(v).toLocaleString('pt-BR', {maximumFractionDigits: Math.abs(v) < .1 ? 2 : 1})}% de dano</span>`;
const rendeTit = (t, foco, e = ' ') => { const d = danoTxt(t.dano), c = seloCp(t.cp); return (foco == 'cp' ? [c, d] : [d, c]).filter(Boolean).join(e) };
function placaTit(v, E) {
  const x = v.atual, meu = !visita(), troca = meu && v.troca, diz = !meu || !x && !troca ? '' : troca ? `<div class="placa-troca"><p><b class="bom">Use ${esc(troca.x.n)}</b> ${rendeTit(troca, E.foco)}</p><div class="chips">${chipsTit(troca.x.e)}</div>${E.foco != 'dano' && troca.solto.length ? `<p class="nota">Ninguém mediu quanto CP dá o ${esc(ou(troca.solto))} que sai. Troque e confira o CP no jogo.</p>` : ''}</div>`
    : !E.conhece ? '' : v.semDano ? `<p class="nota">Nesta vaga nenhum título seu muda o dano.${v.maisCp ? ` O que mais soma Combat Power é <b>${esc(v.maisCp.x.n)}</b>, ${seloCp(v.maisCp.cp)}, mas você perde a defesa deste.` : ' O seu está bom.'}</p>` : `<p class="bom">É o que mais rende para a sua meta entre os que você tem.</p>`;
  return `<div class="placa ${x ? 'g-' + x.g : 'vazia'}"><small>${v.nome}</small><b class="placa-nome">${x ? esc(x.n) : 'Nenhum em uso'}</b><span class="placa-dono">${esc(D.perfil.nome)}</span>${x ? `<div class="chips">${chipsTit(x.e)}</div>` : ''}${diz}</div>`;
}
const linhaBusca = (r, i, E) => `<li><em class="ordem-n">${i + 1}</em><div><b class="nome-tit g-${r.x.g}">${esc(r.x.n)}</b><small>${esc(ondeTit(r.x))}</small></div><div class="busca-da"><span>${rendeTit(r, E.foco)}</span><small>${r.usar ? `usando em ${TIPOS_TIT[r.x.t].toLowerCase()}, já contando o que ele dá na coleção` : `só por ter: ${esc(txtTit(r.x.c))}`}</small></div>${E.M.J || visita() ? '' : bt('titTenho', r.x.i, 'já tenho', 'mini fraco')}</li>`;
function cartaTit(x, E) {
  const em = E.M.usa.includes(x), tem = E.M.tem.has(x), J = E.M.J || visita();
  return `<div class="carta-tit g-${x.g} ${tem ? 'tem' : ''}"><div class="carta-alto"><b class="nome-tit g-${x.g}">${esc(x.n)}</b><small>${TIPOS_TIT[x.t]}</small>${em ? '<span class="tag manter">em uso</span>' : J ? tem ? '<span class="tag manter">você tem</span>' : '' : bt('titTenho', x.i, tem ? 'tenho ✓' : 'já tenho', 'mini ' + (tem ? 'sel' : 'fraco'), `aria-pressed="${tem}"`)}</div>
    <p><span>Em uso</span> ${esc(txtTit(x.e) || 'nada')}</p><p><span>Só por ter</span> ${esc(txtTit(x.c) || 'nada')}</p>${tem ? '' : `<p class="onde">${esc(ondeTit(x))}</p>`}</div>`;
}
/* o que a coleção soma, atributo por atributo */
function somaTit(l) {
  const s = new Map(); for (const x of l) for (const [n, v, pc] of efeitosTit(x.c)) { const k = n + (pc ? '%' : ''); s.set(k, (s.get(k) || 0) + v) }
  return [...s].sort((a, b) => b[1] - a[1]).map(([k, v]) => `<span class="at">${esc(k.replace('%', ''))} <b>+${num(Math.round(10 * v) / 10)}${k.endsWith('%') ? '%' : ''}</b></span>`).join('');
}
function telaTitulos() {
  if (!TITULOS.lista.length) return painel('Títulos', '<p>A lista de títulos não abriu. Feche a janela preta e abra o programa de novo.</p>');
  const E = estadoTit(), {M} = E, meu = !visita(), cp = E.foco == 'cp', total = M.J ? M.tem.size : M.S ? M.S.tem : 0, calcula = !cp && temDano() && !semComparar() && !E.W, sobe = cp ? 'o Combat Power' : 'o dano';
  const topo = `<section class="painel titulos"><div class="titulo"><div><h2>${meu ? 'Seus títulos' : 'Títulos de ' + esc(D.perfil.nome)}</h2><small>Você usa três, um em cada vaga. Os guardados também contam: cada um soma um pouco só por estar na coleção.</small></div></div>
    <div class="placas">${E.vagas.map(v => placaTit(v, E)).join('')}</div>${calcula ? '<p class="nota">Calculando quanto cada título muda no dano…</p>' : ''}
    ${M.J ? `<div class="medidas-tit">${E.vagas.map(v => barraDe(v.nome, v.tem / v.de, `${v.tem} de ${v.de}`)).join('')}</div>` : meu ? `<p class="nota">${total ? `O site oficial diz que você tem <b>${total}</b> títulos, mas não diz quais.` : 'O site oficial não diz quais títulos você tem.'} O Aion2Dps lê a sua lista quando você entra no jogo. Sem ele, marque <b>já tenho</b> nos títulos aqui embaixo.</p>` : '<p class="nota">O site oficial só mostra os três em uso.</p>'}
    ${M.J ? `<details><summary>O que a sua coleção soma hoje</summary><div class="chips">${somaTit([...M.tem])}</div></details>` : ''}</section>`;
  if (!meu) return topo;
  const g = E.ganhoTodos, buscar = E.busca.slice(0, titMais ? 30 : BUSCA_TIT), falta = E.faltam.length;
  const filtrada = E.lista.filter(x => (titTipo === '' || x.t == titTipo) && (titVer == 'todos' || M.tem.has(x) == (titVer == 'tenho'))).map(x => ({x, n: E.W && !cp ? 1000 * danoTit(efeitosTit(x.e), E.W) + (cpTit(efeitosTit(x.e)) || {v: 0}).v / 1000 : (cpTit(efeitosTit(x.e)) || {v: 0}).v})).sort((a, b) => b.n - a.n || GRAU_TIT.indexOf(a.x.g) - GRAU_TIT.indexOf(b.x.g)).map(y => y.x);
  const filtro = (a, k, t, agora) => bt(a, k, t, 'mini op ' + (k === agora ? 'sel' : ''), `aria-pressed="${k === agora}"`), vejo = titTodos ? filtrada : filtrada.slice(0, POUCOS_TIT);
  return `${topo}<section class="painel"><div class="titulo"><div><h2>O que buscar agora</h2><small>do que mais ajuda ${sobe} pelo esforço para o que menos ajuda</small></div></div>
    ${M.J && falta ? `<p>Faltam <b>${falta} títulos</b>. Com todos na coleção, sem usar nenhum, você ganharia ${rendeTit(g, E.foco, ' e ')}.</p>` : ''}
    ${buscar.length ? `<ol class="busca-tit">${buscar.map((r, i) => linhaBusca(r, i, E)).join('')}</ol>${E.busca.length > BUSCA_TIT ? bt('titMais', '', titMais ? 'Mostrar menos' : `Mostrar mais ${Math.min(30, E.busca.length) - BUSCA_TIT}`, 'mini fraco') : ''}` : calcula ? '<p class="nota">Calculando…</p>' : `<p class="bom">Nenhum título que falta sobe ${sobe}.</p>`}</section>
    <section class="painel"><div class="titulo"><h2>Todos os títulos</h2><small>${num(E.lista.length)} que dão atributo para ${faccaoTit() == 1 ? 'Elyos' : 'Asmodian'}, ${cp || !E.W ? 'do que mais dá Combat Power' : 'do que mais dá dano'} em uso para o que menos dá</small></div>
    <div class="fila">${[['faltam', 'Faltam'], ['tenho', 'Tenho'], ['todos', 'Todos']].map(([k, t]) => filtro('titVer', k, t, titVer)).join('')}<span class="vao"></span>${[['', 'Qualquer vaga'], ['0', 'Ataque'], ['1', 'Defesa'], ['2', 'Utilidade']].map(([k, t]) => filtro('titTipo', k, t, titTipo)).join('')}</div>
    ${vejo.length ? `<div class="cartas-tit">${vejo.map(x => cartaTit(x, E)).join('')}</div>` : `<p class="nota">Nenhum título aqui.</p>`}${filtrada.length > POUCOS_TIT ? bt('titTodos', '', titTodos ? 'Mostrar menos' : `Mostrar os ${filtrada.length}`, 'mini fraco') : ''}
    <details class="nota"><summary>De onde vêm os dados</summary><p>${esc(TITULOS.fonte)}</p>${TITULOS.links.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join(' · ')}</details></section>`;
}
const ACOES_TIT = {titTipo: v => { titTipo = v; titTodos = false }, titVer: v => { titVer = v; titTodos = false }, titTodos: () => { titTodos = !titTodos }, titMais: () => { titMais = !titMais },
  titTenho: v => { const l = marcadosTit(), i = +v; gravar('titulos', l.includes(i) ? l.filter(x => x != i) : [...l, i]) }};
