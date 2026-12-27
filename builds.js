'use strict';
/* ---------- builds: com o que o personagem é comparado ---------- */
/* base: 'ninguem' (só a visão geral), 'padrao' (o que os melhores da classe mais usam), 'jogador' (um personagem escolhido) ou o id de uma build da pessoa.
   O que é sorteio (soul bind e Manastone) vem sempre dos melhores da classe, em qualquer base: ninguém escolhe o que sai.
   Uma build: {id, tipo, nome, sub, img, classe, metas, niveis, estig: [[nome, %]], conj: {carta: conjunto}, cartas: {carta: {skill: nível}}, nos: [id]} */
const MAX_METAS = 8, MAX_NIVEL = 40, ESTIGMAS = 5; // os melhores sobem 5 estigmas até o nível 20
const SLOTS_CARTA = [41, 42, 43, 44, 45, 46], CUSTO_NO = {Common: 1, Rare: 2, Legend: 3, Unique: 4};
const NOME_ICONE = {Spiritmaster: 'elementalist', Brawler: 'fighter'}; // no site oficial estas duas têm o nome antigo
const iconeClasse = c => `https://assets.playnccdn.com/static-aion2/characters/img/class/class_icon_${NOME_ICONE[c] || String(c).toLowerCase()}.png`;
let DAE = {classes: {}};
let vendoBuild = null, parte = 'Skills', tabuBuild = '1', novaClasse = '', novaDe = 'padrao', novoNome = '', voltaBuild = ''; // o que está aberto na aba Builds, e de que aba a pessoa veio

const skDe = (cl, n) => ((CLASSES.classes[cl] || {lista: []}).lista || []).find(s => s.n == n) || (D && sk(n)) || null;
const maiores = (niveis, max) => Object.fromEntries(Object.entries(niveis).filter(([, v]) => v >= META_MINIMA).sort((a, b) => b[1] - a[1]).slice(0, max));
function padrao(cl) {
  const T = CLASSES.classes[cl]; if (!T) return null;
  return {id: 'padrao', tipo: 'Padrão da classe', nome: 'Padrão de ' + cl, sub: `o mais usado por ${T.n} dos melhores do Global`, img: iconeClasse(cl), classe: cl, metas: maiores(T.skills, MAX_METAS), niveis: T.skills,
    estig: T.estigmas || [], conj: T.conjunto || {}, cartas: T.cartas || {}, nos: (DAE.classes[cl] || {tipico: []}).tipico};
}
function doJogador(j) {
  const cartas = j.itens.filter(x => SLOTS_CARTA.includes(x.slot)), niveis = Object.fromEntries(j.skills.filter(s => s.c != 'Dp').map(s => [s.n, s.v]));
  return {id: 'jogador', tipo: 'Jogador', nome: j.nome, sub: [j.servidor, j.cp && 'CP ' + num(j.cp)].filter(Boolean).join(' · '), img: j.img || '', classe: j.classe, kr: j.r == 'kr', metas: maiores(niveis, j.r == 'kr' ? MAX_METAS : 99), niveis, // na Coreia quase toda skill passa do mínimo
    estig: j.skills.filter(s => s.c == 'Dp' && s.v >= 10).map(s => [s.n, 100]), conj: Object.fromEntries(cartas.filter(x => JOGO.conjuntos[familia(x.nome)]).map(x => [x.slot, familia(x.nome)])),
    cartas: Object.fromEntries(cartas.map(x => [x.slot, Object.fromEntries(x.skills.map(s => [s.n, s.v]))])), nos: Object.entries(j.dae || {}).filter(([b]) => b <= 4).flatMap(([, l]) => l.filter(x => x.o && x.t != 'Start').map(x => x.id))};
}
/* as builds guardadas antes só tinham metas e barra: o resto vem do padrão da classe */
function daPessoa(p) {
  const P = padrao(p.classe) || {estig: [], conj: {}, cartas: {}, nos: []};
  return {...p, tipo: 'Sua build', minha: true, sub: p.classe, img: iconeClasse(p.classe), niveis: p.metas, estig: p.estig ? p.estig.map(n => [n, 100]) : P.estig.slice(0, ESTIGMAS), conj: p.conj || P.conj, cartas: p.cartas || P.cartas, nos: p.nos || P.nos};
}
const minhasBuilds = () => ler('presets', []);
/* "padrao:Cleric" é o padrão de outra classe, só para ver */
function acharBuild(id) {
  if (id == 'padrao') return padrao(classe());
  if (id == 'jogador') return jogador && doJogador(jogador);
  if (String(id).startsWith('padrao:')) return padrao(id.slice(7));
  const p = minhasBuilds().find(p => p.id == id); return p ? daPessoa(p) : null;
}

/* ---------- a build em uso vira as metas do personagem ---------- */
let B = null;
/* cada meta cabe no que dá para alcançar hoje; a conta só é refeita se o personagem ou a build mudou */
function acertar() {
  if (!D || semComparar()) { B = null; alvo = null; metas = {}; cortes = []; return }
  B = acharBuild(base); if (!B || (B.classe && B.classe != classe())) { base = 'padrao'; gravar('base', base); B = padrao(classe()) }
  alvo = base == 'jogador' ? jogador : null; cortes = [];
  const meu = ler('ajustes', {})[base]; if (!B && !meu) { metas = {}; return }
  if (meu) { metas = Object.fromEntries(Object.entries(meu).filter(([n]) => sk(n))); gravar('metas', metas); return }
  const de = JSON.stringify([base, B.metas, trocas, D.skills.map(s => s.v), D.itens.map(x => x.skills.map(s => s.n + s.v)), Object.values(D.dae).flat().filter(x => x.t == 'SkillLevel' && x.o).length]), pronta = ler('metasDe', null);
  if (pronta && pronta.de == de) { metas = pronta.metas; cortes = pronta.cortes; return }
  metas = {};
  for (const [n, v] of Object.entries(B.metas)) if (sk(n)) { const x = Math.min(v, limite(n)); metas[n] = x; if (x < v) cortes.push([n, v, x]) }
  gravar('metas', metas); gravar('metasDe', {de, metas, cortes});
}
let cortes = [];
const ajustada = () => !!ler('ajustes', {})[base];
function ajustar(m) { const a = ler('ajustes', {}); if (m) a[base] = m; else delete a[base]; gravar('ajustes', a) }
function usarBase(id) {
  base = id; gravar('base', base); aviso = ''; plano = null; acertar(); desenhar();
  if (base == 'jogador' && Date.now() - (jogador.quando || 0) > CADA * 1000) atualizar(); else pedirPlano();
}

/* ---------- Manastone e linhas de sorteio da classe ---------- */
function faixasPedra(cl) {
  let resto = procura(cl);
  return [['Ótimas', 'raras, guarde se sair', 2, 'bom'], ['Boas', 'pode parar aqui', PEDRA_BOA, 'bom'], ['Servem', 'troque por último', PEDRA_RUIM, ''], ['Trocar', 'os melhores evitam', -1, 'falta']].map(([nome, dica, min, cor]) => { const l = resto.filter(x => x[1] >= min); resto = resto.filter(x => x[1] < min); return {nome, dica, cor, l: l.map(x => x[0])} }).filter(f => f.l.length);
}
const tabelaPedras = (cl, tem = []) => `<div class="faixas">${faixasPedra(cl).map(f => `<div class="f-${f.cor || 'meio'}"><b>${f.nome}</b><small>${f.dica}</small><div>${f.l.map(n => `<span class="at ${tem.includes(n) ? f.cor == 'falta' ? 'sai' : 'entra' : ''}" ${tem.includes(n) ? 'title="Você tem nesta peça"' : ''}>${tem.includes(n) ? f.cor == 'falta' ? '✖ ' : '✔ ' : ''}${esc(n)}</span>`).join('')}</div></div>`).join('')}</div>`;

/* ---------- aba Builds ---------- */
const iconesSk = (cl, l) => `<div class="mini-skills">${l.map(([n, v]) => { const s = skDe(cl, n); return s ? `<div class="slot" title="${esc(n)}"><img src="${esc(s.i)}" alt="${esc(n)}"><i>${v}</i></div>` : '' }).join('')}</div>`;
const retratoDe = (b, extra = '') => `<span class="rosto ${b.tipo == 'Jogador' ? '' : 'emblema'} ${extra}">${b.img ? `<img src="${esc(b.img)}" alt="">` : ''}</span>`;
function cartaoBuild(b, emUso) {
  const id = b.id == 'padrao' && b.classe != classe() ? 'padrao:' + b.classe : b.id, daqui = D && !coreano() && b.classe == classe();
  return `<div class="painel build ${emUso ? 'uso' : ''}"><div class="cab">${retratoDe(b)}<div><small>${b.tipo}</small><b>${esc(b.nome)}</b><small>${esc(b.sub || '')}</small></div>${emUso ? '<span class="tag-uso">em uso</span>' : ''}</div>
    ${iconesSk(b.classe, Object.entries(b.metas).slice(0, MAX_METAS))}<div class="fila">${daqui && !emUso ? bt('usarBase', b.id, 'Usar esta', 'mini') : ''}${bt('verBuild', id, b.minha ? 'Ver e editar' : 'Ver completa', 'mini fraco')}${b.minha ? bt('copiar', b.id, 'Copiar código', 'mini fraco') + bt('excluir', b.id, 'Excluir', 'mini fraco') : ''}</div></div>`;
}
function telaBuilds() {
  if (vendoBuild == 'nova') return telaNova();
  const aberta = vendoBuild && acharBuild(vendoBuild); if (aberta) return telaBuild(aberta);
  const eu = D && !coreano(), cl = eu ? classe() : '', minhas = minhasBuilds().map(daPessoa), daqui = minhas.filter(p => p.classe == cl), outras = minhas.filter(p => p.classe != cl); let h = '';
  if (eu && B) h += telaEmUso();
  h += `<div class="titulo"><h2>${eu ? 'Com quem comparar' : 'Padrão de cada classe'}</h2>${bt('novaBuild', '', '+ Criar build do zero')}</div>`;
  if (eu) {
    const P = padrao(cl);
    h += `<div class="builds">${P ? cartaoBuild(P, base == 'padrao') : ''}${jogador ? cartaoBuild(doJogador(jogador), base == 'jogador') : `<div class="painel build vazio"><b>Um jogador</b><small>Siga a build de alguém da sua classe. Quando essa pessoa mudar algo, você vê aqui.</small><div class="fila">${bt('janela', 'comparar', 'Escolher jogador', 'mini')}</div></div>`}${daqui.map(p => cartaoBuild(p, base == p.id)).join('')}<div class="painel build vazio ${B ? '' : 'uso'}"><b>Ninguém</b><small>Só a visão geral do personagem, sem metas nem objetivos.</small><div class="fila">${B ? bt('usarBase', 'ninguem', 'Não comparar', 'mini fraco') : '<span class="tag-uso">em uso</span>'}</div></div></div>`;
  }
  if (outras.length) h += `<h2 class="depois">${eu ? 'Suas builds de outras classes' : 'Suas builds'}</h2><div class="builds">${outras.map(p => cartaoBuild(p)).join('')}</div>`;
  h += `<div class="painel"><h2>${eu ? 'Ver o padrão de outra classe' : 'Escolha a classe'}</h2><div class="classes">${Object.keys(CLASSES.classes).map(c => `<button type="button" class="fraco" data-a="verBuild" data-v="padrao:${c}"><img src="${iconeClasse(c)}" alt="">${c}</button>`).join('')}</div></div>`;
  return h + painel('Importar build', `<div class="fila"><input id="codigoPreset" placeholder="cole o código que te mandaram" aria-label="Código da build">${bt('importar', '', 'Importar', 'fraco')}</div>${aviso ? `<p class="nota">${esc(aviso)}</p>` : ''}`);
}
function telaEmUso() {
  const nomes = Object.keys(metas).filter(sk), pede = n => (B && B.metas[n]) || 0;
  return `<div class="painel"><div class="titulo"><h2>Metas de skill · ${esc(B ? B.nome : 'suas')}</h2>${ajustada() ? `<span><small>ajustadas por você</small> ${bt('desajustar', '', 'Voltar aos níveis da build', 'mini fraco')}</span>` : ''}</div>
    ${nomes.length ? `<div class="metas">${nomes.map((n, i) => { const s = sk(n), max = limite(n); return `<div class="meta-sk"><img src="${esc(s.i)}" alt=""><div><b>${esc(n)}</b><div class="nivel"><b>${s.v}</b><div class="barra"><i style="width:${Math.min(100, 100 * s.v / metas[n])}%"></i></div><b class="${cumprida(n) ? 'bom' : 'falta'}">${cumprida(n) ? '✔ ' : ''}${metas[n]}</b></div>${pede(n) > metas[n] ? `<small>na build é ${pede(n)}; hoje dá para chegar a ${metas[n]}</small>` : ''}</div>
      <span>${bt('subir', n, '↑', 'mini fraco', i ? 'title="Mais prioridade"' : 'disabled')}${bt('menos', n, '−', 'mini fraco', 'aria-label="Diminuir"')}${bt('mais', n, '+', 'mini fraco', (metas[n] >= max ? 'disabled ' : '') + 'aria-label="Aumentar"')}${bt('tirar', n, '×', 'mini fraco', 'title="Tirar meta"')}</span></div>` }).join('')}</div><p><small>A ordem é a prioridade: a primeira recebe pontos e cartas antes.</small></p>` : '<p>Nenhuma meta. Clique numa skill abaixo para adicionar.</p>'}
    ${aviso ? `<p class="falta">${esc(aviso)}</p>` : ''}<details><summary>Adicionar outra skill</summary><div class="skills">${D.skills.filter(s => s.c != 'Dp' && !metas[s.n]).map(s => `<div class="slot" data-a="mais" data-v="${esc(s.n)}" title="${esc(s.n)}"><img src="${esc(s.i)}" alt="${esc(s.n)}"><i>${s.v}</i></div>`).join('')}</div></details>
    <div class="fila" style="margin-top:12px">${faixaTrocas()}${nomes.length ? bt('guardarBuild', '', 'Guardar como build minha', 'mini fraco') : ''}</div></div>`;
}
function telaNova() {
  const cls = Object.keys(CLASSES.classes); novaClasse ||= D ? classe() : cls[0];
  const de = [['padrao', 'Padrão da classe', 'já vem com o que os melhores usam; você muda o que quiser'], ['vazia', 'Em branco', 'você escolhe tudo'], ...(B && D && classe() == novaClasse && base != 'padrao' ? [['uso', B.nome, 'copia a build que está em uso']] : [])];
  return `<div class="painel"><div class="titulo"><h2>Criar build</h2>${botaoVoltar()}</div><h4>Classe</h4><div class="classes">${cls.map(c => `<button type="button" class="fraco ${c == novaClasse ? 'sel' : ''}" data-a="novaClasse" data-v="${c}" aria-pressed="${c == novaClasse}"><img src="${iconeClasse(c)}" alt="">${c}</button>`).join('')}</div>
    <h4>Começar de</h4><div class="opcoes">${de.map(([k, t, d]) => `<button type="button" class="fraco ${k == novaDe ? 'sel' : ''}" data-a="novaDe" data-v="${k}" aria-pressed="${k == novaDe}"><b>${esc(t)}</b><small>${esc(d)}</small></button>`).join('')}</div>
    <h4>Nome</h4><div class="fila"><input id="nomeBuild" maxlength="40" value="${esc(novoNome)}" placeholder="Minha build de ${novaClasse}" aria-label="Nome da build">${bt('criarBuild', '', 'Criar')}</div></div>`;
}

/* ---------- uma build aberta: igual para ver e para editar ---------- */
const botaoVoltar = () => bt('fecharBuild', '', voltaBuild ? `Voltar para ${NOME_ABA[voltaBuild] || voltaBuild}` : 'Voltar', 'mini fraco');
const PARTES = ['Skills', 'Arcanas', 'Daevanion', 'Melhores atributos'];
function telaBuild(b) {
  const edita = !!b.minha, daqui = D && !coreano() && b.classe == classe();
  let h = `<div class="painel build aberta"><div class="cab">${retratoDe(b)}<div><small>${b.tipo}${edita ? ' · tudo o que você muda fica salvo na hora' : ''}</small>${edita ? `<input id="renomear" data-build="${b.id}" maxlength="40" value="${esc(b.nome)}" aria-label="Nome da build">` : `<b>${esc(b.nome)}</b>`}<small>${esc(b.sub || '')}</small></div></div>
    <div class="fila">${daqui ? (base == b.id ? '<span class="tag-uso">em uso</span>' : bt('usarBase', b.id, 'Usar esta', 'mini')) : ''}${bt('copiarBuild', b.id == 'padrao' ? 'padrao:' + b.classe : b.id, edita ? 'Duplicar' : 'Criar a minha a partir desta', 'mini fraco')}${botaoVoltar()}</div></div>
    <div class="fila partes">${PARTES.map(p => bt('parte', p, p, 'op ' + (p == parte ? 'sel' : ''), `aria-pressed="${p == parte}"`)).join('')}</div>`;
  return h + {Skills: parteSkills, Arcanas: parteArcanas, Daevanion: parteDaevanion, 'Melhores atributos': parteAtributos}[parte](b, edita);
}
function parteSkills(b, edita) {
  const T = CLASSES.classes[b.classe], lista = (T && T.lista) || [], estig = Object.fromEntries(b.estig), usa = n => (T && T.skills[n]) || 0;
  const bloco = (c, t) => { const l = lista.filter(s => s.c == c).map(s => [s, b.niveis[s.n] || 0]).sort((x, y) => edita ? usa(y[0].n) - usa(x[0].n) : y[1] - x[1]);
    return painel(t, `<div class="metas">${l.filter(([, v]) => v || edita).map(([s, v]) => `<div class="meta-sk ${v ? '' : 'apagada'}"><img src="${esc(s.i)}" alt=""><div><b>${esc(s.n)}</b>${edita ? `<small>melhores da classe: ${usa(s.n)}</small>` : `<div class="barra"><i style="width:${Math.min(100, 100 * v / 26)}%"></i></div>`}</div>${edita ? `<span>${bt('nivelBuild', s.n + '|-1', '−', 'mini fraco', v ? 'aria-label="Diminuir"' : 'disabled')}<b class="n">${v || '—'}</b>${bt('nivelBuild', s.n + '|1', '+', 'mini fraco', 'aria-label="Aumentar"')}</span>` : `<b class="n">${v}</b>`}</div>`).join('')}</div>`) };
  return (edita ? '<p class="nota">O nível é a meta de cada skill. Acima de 10 ela precisa de bônus de Arcanas, peças e Daevanion. As que ficam em branco não viram meta.</p>' : b.id == 'padrao' ? '<p class="nota">Nível mediano entre os melhores da classe. As 8 mais altas viram metas quando você usa esta build.</p>' : '')
    + `<div class="dois">${bloco('Active', 'Skills')}${bloco('Passive', 'Passivas')}</div>`
    + painel('Estigmas', `<small>${edita ? `${b.estig.length} escolhidos · os melhores sobem ${ESTIGMAS} até o nível 20` : b.id == 'padrao' ? '% dos melhores que sobem cada um' : 'os que têm pontos'}</small><div class="estigmas">${lista.filter(s => s.c == 'Dp' && (edita || estig[s.n])).sort((x, y) => (estig[y.n] || 0) - (estig[x.n] || 0) || uso((T || {}).estigmas, y.n) - uso((T || {}).estigmas, x.n)).map(s => `<${edita ? `button type="button" data-a="estigmaBuild" data-v="${esc(s.n)}" aria-pressed="${!!estig[s.n]}"` : 'div'} class="estigma ${estig[s.n] ? 'sel' : ''}"><img src="${esc(s.i)}" alt=""><span>${esc(s.n)}</span><small>${edita ? uso((T || {}).estigmas, s.n) + '% usam' : b.id == 'padrao' ? estig[s.n] + '%' : ''}</small></${edita ? 'button' : 'div'}>`).join('')}</div>`);
}
const skillsDaCarta = (cl, slot) => { const g = GRUPO_CARTA[slot]; return (SORTEIO.skills[cl] || []).slice(g[0], g[1]) };
function parteArcanas(b, edita) {
  const juntos = contar(Object.values(b.conj));
  return `<div class="builds cartas3">${SLOTS_CARTA.map(s => { const conj = b.conj[s], l = Object.entries(b.cartas[s] || {}).sort((x, y) => edita ? 0 : y[1] - x[1]), usados = soma(l.map(x => x[1])), podem = skillsDaCarta(b.classe, s).filter(n => !(b.cartas[s] || {})[n]);
    return `<div class="painel arc"><div class="cab">${conj ? `<img src="${esc(imgCarta(s, conj))}" alt="">` : ''}<div><b>${PECA[s]}</b>${edita ? `<select data-conj="${s}" aria-label="Conjunto do ${PECA[s]}"><option value="">sem conjunto</option>${Object.keys(ARTE_DE).map(c => `<option ${c == conj ? 'selected' : ''}>${c}</option>`).join('')}</select>` : `<small>${esc(conj || 'sem conjunto')}</small>`}</div></div>
      ${l.map(([n, v]) => { const k = skDe(b.classe, n); return `<div class="li">${k ? `<img src="${esc(k.i)}" alt="">` : ''}<span>${esc(n)}</span>${edita ? bt('cartaBuild', `${s}|${n}|-1`, '−', 'mini fraco', 'aria-label="Diminuir"') : ''}<b class="bom">+${v}</b>${edita ? bt('cartaBuild', `${s}|${n}|1`, '+', 'mini fraco', v >= MAX_CARTA || usados >= PONTOS_CARTA ? 'disabled' : 'aria-label="Aumentar"') : ''}</div>` }).join('') || '<small>Nenhuma skill escolhida.</small>'}
      ${edita ? `<div class="li"><small style="flex:1">${usados} de ${PONTOS_CARTA} níveis</small>${l.length < 4 && usados < PONTOS_CARTA ? `<select data-carta="${s}" aria-label="Adicionar skill"><option value="">+ skill</option>${podem.map(n => `<option>${esc(n)}</option>`).join('')}</select>` : ''}</div>` : ''}</div>` }).join('')}</div>`
    + painel('Bônus de conjunto', juntos.map(([n, q]) => `<div class="li"><span><b>${esc(n)}</b> <small>${q} carta${q > 1 ? 's' : ''}</small><br><small>${(JOGO.conjuntos[n] || []).map(([k, t]) => `<span class="${q >= k ? 'bom' : ''}">${k}: ${esc(t)}</span>`).join('<br>')}</small></span></div>`).join('') || '<small>Escolha o conjunto de cada carta.</small>');
}
function parteDaevanion(b, edita) {
  const T = DAE.classes[b.classe]; if (!T) return '<div class="painel">Ainda não tenho os tabuleiros desta classe.</div>';
  const abertos = new Set(b.nos), todos = Object.values(T.nos).flat(), nos = T.nos[tabuBuild], gasto = l => soma(l.filter(x => abertos.has(x.id)).map(x => CUSTO_NO[x.g] || 0)), x = nos.find(y => y.id == no);
  const skills = contar(todos.filter(y => y.t == 'SkillLevel' && abertos.has(y.id)).map(y => (y.ef[0] || '').replace(/ \+1$/, '')));
  return `<p class="fila">${Object.entries(T.nomes).map(([p, n]) => bt('tabuBuild', p, `${esc(n)} <small>${gasto(T.nos[p])}</small>`, 'op ' + (p == tabuBuild ? 'sel' : ''))).join('')}</p>
    <div class="dois larga"><div class="painel">${grade(nos, {cl: b.classe, aberto: y => abertos.has(y.id), acao: edita ? 'noBuild' : 'no', dica: y => `${y.ef.join(', ') || y.nome} · ${y.p}% dos melhores`})}
      <p style="text-align:center">${x ? `<b>${esc(x.ef.join(', ') || x.nome)}</b> · ${x.p}% dos melhores abrem` : `<small>${edita ? 'Clique num nó ligado ao caminho para abrir; clique de novo para fechar.' : 'Passe o mouse ou clique num nó para ver o que ele dá.'}</small>`}</p></div>
    <div><div class="painel">${filtroNos(nos, y => abertos.has(y.id), b.classe)}</div>${painel(`${gasto(todos)} cristais`, `<small>Custo dos nós abertos nos quatro tabuleiros, que dividem os mesmos cristais.</small><h4>Skills que ele sobe</h4>${skills.map(([n, q]) => { const s = skDe(b.classe, n); return linha(n, '+' + q, 'bom', s ? s.i : '') }).join('') || '<small>Nenhuma ainda.</small>'}`)}</div></div>`
    + (b.id == 'padrao' ? `<p class="nota">É a combinação mais parecida com a dos outros entre ${T.n} dos melhores de ${esc(b.classe)}.</p>` : '');
}
function parteAtributos(b) {
  const K = melhores == 'coreia' && COREIA.classes[b.classe], T = CLASSES.classes[b.classe]; if (!T) return '';
  const linhas = s => ((K ? K.slots[s] : (T.slots[s] || {}).sub) || []).filter(x => !SORTEIO.soul_chance[s] || SORTEIO.soul_chance[s][x[0]]).filter(x => x[1] >= USO_RUIM).slice(0, 5);
  return painel('Manastone ' + selo('global'), `<p class="nota">A pedra sai por sorteio, então não faz sentido copiar a de outra pessoa. Esta é a lista do que vale a pena ficar, pelo que os melhores de ${esc(b.classe)} guardam mais do que o acaso daria.</p>${tabelaPedras(b.classe)}`)
    + `<div class="painel"><div class="titulo"><h2>Soul bind por peça</h2>${trocaMelhores()}</div><p class="nota">% dos melhores que usam cada linha. Também é sorteio: procure as de cima.</p><div class="sorte">${[1, 2, 5, 6, 3, 4, 7, 8, 19, 10, 11, 13, 15].filter(s => linhas(s).length).map(s => `<div><h4>${PECA[s].replace(/ 1$/, 's')}</h4>${linhas(s).map(([n, q]) => `<div class="medida"><span>${esc(n)}</span><div class="barra"><i style="width:${q}%"></i></div><b>${q}%</b></div>`).join('')}</div>`).join('')}</div></div>`
    + painel('Theostone ' + selo('global'), [1, 2].map(s => ((T.slots[s] || {}).god || []).slice(0, 2).map(([n, q]) => linha(`${PECA[s]}: ${n.replace('Theostone: ', '')}`, q + '%')).join('')).join('') || '<small>Sem dados.</small>');
}

/* ---------- ícones dos atributos do Daevanion ---------- */
/* a mesma língua em todos: espada é ataque, escudo é defesa, estrela é crítico, seta para cima é aumento em %, coroa é contra chefe. O contorno escuro separa as partes em cima de qualquer cor de fundo */
const NO_PARTE = {
  espada: '<path d="M21 3l-.8 5L10.600 17 7 13.400 16 3.800z" fill="#ffb395"/><path d="M4.800 12.200l7 7M8 16l-3.800 3.800" stroke="#ffd9c8" stroke-width="2.200" fill="none"/>',
  escudo: '<path d="M12 2.300l8.200 2.900v6.300c0 5-3.400 8.400-8.200 10.200-4.800-1.800-8.200-5.200-8.200-10.200V5.200z" fill="#55aee8" stroke="#e3f4ff" stroke-width="1.700"/>',
  quartos: '<path d="M12 3.200v9H4.600V5.800zM12 12.200h7.400c-.3 4.200-3.300 7-7.400 8.600z" fill="#d6efff"/>',
  machado: '<path d="M5 21L15.500 6.500" stroke="#ffd9c8" stroke-width="2.200" fill="none"/><path d="M11.500 3c4.700-1.200 8.600 1.400 9.800 7-2.900-.7-4.900.2-6.700 2.700L9.300 7.500c1.400-1.100 2.200-2.600 2.200-4.500z" fill="#ffb395"/>',
  machadinho: '<path d="M8.300 17L13.300 9.500" stroke="#0a1626" stroke-width="3.600" fill="none"/><path d="M8.300 17L13.300 9.500" stroke="#ffd9c8" stroke-width="1.900" fill="none"/><path class="cor" d="M11.300 6.300c3-.6 5.200 1 6 4.500-1.800-.4-3 .1-4.200 1.700L9.900 9.300c.9-.8 1.400-1.700 1.400-3z" fill="#ffb395"/>',
  estrelaPonta: '<path class="cor" d="M16.300.8l2 4.700 4.700 2-4.700 2-2 4.700-2-4.700-4.700-2 4.700-2z" fill="#ffe27a" style="stroke-width:3"/>',
  estrelaMeio: '<path class="cor" d="M12 5l1.900 4.600 4.600 1.900-4.600 1.900L12 18l-1.900-4.600-4.600-1.900 4.600-1.900z" fill="#ffe27a"/>',
  sobe: '<path class="cor" d="M18.300 12.300l5 5.300h-3v5.600h-4v-5.600h-3z" fill="#fff"/>',
  atravessa: '<path d="M2.500 21.500L19 5M11 4.500h8.500V13" stroke="#0a1626" stroke-width="5.200" fill="none"/><path d="M2.500 21.500L19 5M11 4.500h8.500V13" stroke="#fff" stroke-width="2.300" fill="none"/>',
  golpes: '<path d="M1.500 18.500C5 13.500 6.500 8.500 6.300 2c3.300 7 2 13.500-4.800 16.500zM8 20.500c3.700-4.700 5.500-10 5.300-16.500 3.300 7 2 13.500-5.300 16.500zM15 22c3.300-4.300 5-9.500 4.800-15.500 3.200 6.500 1.700 12.700-4.800 15.500z" fill="#ffb395"/>',
  golpesMeio: '<path class="cor" d="M6.500 15.500c2.500-3 3.600-6 3.700-10 2 4.500 1 8.500-3.700 10zM11.800 18c2.700-3 3.900-6.500 4-10.500 2 4.700 1 9-4 10.500z" fill="#ffb395"/>',
  raio: '<path d="M14 1.500L4.500 13.500h6L8.500 22.500 19.500 9.500h-6.700z" fill="#ffe27a"/>',
  relogio: '<circle cx="12" cy="12.500" r="8.300" fill="#3b2f63" stroke="#d9c8ff" stroke-width="2"/><path d="M12 7.500v5l3.500 2.200" stroke="#fff" stroke-width="2" fill="none"/><path d="M9 1.700h6" stroke="#d9c8ff" stroke-width="2.200"/>',
  coracao: '<path d="M12 21C5 16.200 2.300 12.700 2.300 8.900 2.300 5.900 4.600 3.700 7.400 3.700c1.900 0 3.600 1 4.600 2.800 1-1.800 2.700-2.800 4.600-2.800 2.800 0 5.100 2.200 5.100 5.200C21.700 12.700 19 16.200 12 21z" fill="#ff7e93"/>',
  gota: '<path d="M12 1.800c3.700 5.200 7 9 7 13a7 7 0 0 1-14 0c0-4 3.300-7.800 7-13z" fill="#6fd3ff"/><path d="M8.300 15a3.800 3.800 0 0 0 3.200 3.700" stroke="#e8f9ff" stroke-width="1.800" fill="none"/>',
  alvo: '<circle cx="12" cy="12" r="7.600" fill="none" stroke="#a4f0c2" stroke-width="2.200"/><circle cx="12" cy="12" r="2.500" fill="#a4f0c2"/><path d="M12 1.500v5M12 17.500v5M1.500 12h5M17.500 12h5" stroke="#a4f0c2" stroke-width="2.200"/>',
  vento: '<path d="M2 8.500h11.800a3 3 0 1 0-3-3M2 13h16.800a3 3 0 1 1-3 3M2 17.500h7.800a2.300 2.300 0 1 1-2.300 2.300" fill="none" stroke="#a4f0c2" stroke-width="2.300"/>',
  espiral: '<path d="M11.500 12.500a1.700 1.700 0 0 1 3.400 0 3.700 3.700 0 0 1-7.400 0 5.700 5.700 0 0 1 11.400 0 7.700 7.700 0 0 1-15.400 0 9.300 9.300 0 0 1 5-8.200" fill="none" stroke="#e3a9ff" stroke-width="2.100"/>',
  espiralMeio: '<path d="M11.600 11.500a1.300 1.300 0 0 1 2.600 0 2.900 2.900 0 0 1-5.800 0 4.500 4.500 0 0 1 9 0 5.300 5.300 0 0 1-5.300 5.200" fill="none" stroke="#7a2fa8" stroke-width="1.900"/>',
  muro: '<path d="M2.500 4.500h19v15h-19z" fill="#5a7390" stroke="#cfdeed" stroke-width="1.700"/><path d="M2.500 9.500h19M2.500 14.500h19M9 4.500v5M15.500 4.500v5M6 9.500v5M12.500 9.500v5M18.500 9.500v5M9 14.500v5M15.500 14.500v5" stroke="#cfdeed" stroke-width="1.500" fill="none"/>',
  cruz: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" fill="#6fe0a0"/>',
  coroa: '<path class="cor" d="M.8 1.200l3.200 2.300L6 .3l2 3.200 3.200-2.300-1 7.300H1.800z" fill="#ffd166"/>',
  outro: '<path d="M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#bfe6ff"/>'};
/* nome do atributo no jogo, sem PvE/PvP/Boss: [as partes do desenho, grupo do filtro] */
const NO_ICONE = {
  'Attack': ['espada', 0], 'Critical Hit': ['espada estrelaPonta', 0], 'Damage Boost': ['espada sobe', 0], 'Critical Damage Boost': ['espada estrelaPonta sobe', 0], 'Weapon Damage Boost': ['machado sobe', 0], 'Multi-Hit Chance': ['golpes', 0], 'Combat Speed': ['raio', 0], 'Cooldown Reduction': ['relogio', 0],
  'Accuracy': ['alvo', 0], 'Status Effect Chance': ['espiral', 0], 'Endurance Penetration': ['muro atravessa', 0], 'Restoration Penetration': ['cruz atravessa', 0],
  'Defense': ['escudo', 1], 'Critical Hit Resist': ['escudo estrelaMeio', 1], 'Damage Tolerance': ['escudo sobe', 1], 'Critical Damage Tolerance': ['escudo estrelaMeio sobe', 1], 'Weapon Damage Tolerance': ['escudo machadinho sobe', 1], 'Multi-Hit Resist': ['escudo golpesMeio', 1],
  'Block': ['escudo quartos', 1], 'Evasion': ['vento', 1], 'Status Effect Resist': ['escudo espiralMeio', 1], 'Endurance': ['muro', 1], 'Restoration': ['cruz', 1], 'HP': ['coracao', 2], 'HP increase': ['coracao sobe', 2], 'MP': ['gota', 2], 'MP increase': ['gota sobe', 2]};
const NO_GRUPOS = ['Ataque', 'Defesa', 'Vida e mana', 'Outros'];
document.body.insertAdjacentHTML('beforeend', `<svg class="nos-desenhos" aria-hidden="true">${Object.entries(NO_PARTE).map(([k, d]) => `<symbol id="no-${k}" viewBox="0 0 24 24">${d}</symbol>`).join('')}</svg>`);
/* "Boss Attack +3" vira {nome: 'Boss Attack', base: 'Attack', chefe: true, valor: 3, pc: ''} */
function lerAtributo(t) {
  const [, nome, valor, pc] = t.match(/^(.+?)(?: ([+-][\d.]+)(%?))?$/), base = nome.replace(/^(PvE|PvP|Boss) /, '').replace(/^(Attack|Defense|Accuracy|Evasion) Bonus$/, '$1');
  return {nome, base, chefe: /^Boss /.test(nome), valor: +valor || 0, pc: pc || '', ordem: Object.keys(NO_ICONE).indexOf(base)};
}
const iconeAtributo = a => `<svg class="at-ico" viewBox="0 0 24 24" aria-hidden="true">${((NO_ICONE[a.base] || ['outro'])[0] + (a.chefe ? ' coroa' : '')).split(' ').map(p => `<use href="#no-${p}"/>`).join('')}</svg>`;
const atributosNo = x => x.t == 'Start' ? [] : x.t == 'SkillLevel' ? [{nome: 'Skills', base: 'Skills', valor: 1, pc: '', ordem: -1}] : (x.ef.length ? x.ef : [x.nome]).map(lerAtributo);

/* ---------- tabuleiro do Daevanion, o mesmo em toda parte ---------- */
/* o filtro ao lado do tabuleiro: quem for marcado acende, o resto apaga. Fica guardado o nome, e o que não existe no tabuleiro aberto não conta */
let verNos = new Set();
function filtroNos(nos, aberto, cl) {
  const l = new Map(); for (const x of nos) for (const a of atributosNo(x)) { const y = l.get(a.nome) || l.set(a.nome, {...a, tem: 0, de: 0, soma: 0}).get(a.nome); y.de++; if (aberto(x)) { y.tem++; y.soma += a.valor } }
  const grupo = a => a.nome == 'Skills' ? -1 : (NO_ICONE[a.base] || [0, 3])[1], todos = [...l.values()].sort((a, b) => a.ordem - b.ordem || a.chefe - b.chefe), algum = todos.some(a => verNos.has(a.nome));
  const sk1 = nos.map(x => x.t == 'SkillLevel' && skDe(cl, (x.ef[0] || '').replace(/ \+1$/, ''))).find(Boolean);
  const linhaNo = a => bt('verNo', esc(a.nome), `${a.nome != 'Skills' ? iconeAtributo(a) : sk1 ? `<img class="at-ico sk" src="${esc(sk1.i)}" alt="">` : ''}<span>${esc(a.nome)}</span>${a.nome != 'Skills' && a.soma ? `<b>+${num(+a.soma.toFixed(1))}${a.pc}</b>` : ''}<small>${a.tem} de ${a.de}</small>`, verNos.has(a.nome) ? 'sel' : '', `id="ver-${esc(a.nome)}" aria-pressed="${verNos.has(a.nome)}"`);
  return `<div class="filtro-no"><div class="titulo"><h2>Mostrar no tabuleiro</h2>${algum ? bt('verNoLimpa', '', 'Limpar', 'mini fraco') : ''}</div><p class="nota">Marque para acender no tabuleiro. Em verde, o que os nós abertos já dão.</p>
    ${[-1, 0, 1, 2, 3].map(g => { const q = todos.filter(a => grupo(a) == g); return q.length ? (g < 0 ? '' : `<h4>${NO_GRUPOS[g]}</h4>`) + `<div>${q.map(linhaNo).join('')}</div>` : '' }).join('')}</div>`;
}
function grade(nos, {cl, aberto, marca = () => '', acao = 'no', dica = x => x.ef.join(', ') || x.nome}) {
  const r0 = Math.min(...nos.map(x => x.r)), c0 = Math.min(...nos.map(x => x.c)), W = Math.max(...nos.map(x => x.c)) - c0 + 1;
  const figura = x => { if (x.t == 'Start') return ''; if (x.t == 'SkillLevel') { const s = skDe(cl, (x.ef[0] || '').replace(/ \+1$/, '')); return s ? `<img src="${esc(s.i)}" alt="">` : '' } return atributosNo(x).map(iconeAtributo).join('') };
  const visto = x => atributosNo(x).some(a => verNos.has(a.nome)), filtrando = nos.some(visto);
  return `<div class="tabuleiro ${filtrando ? 'filtrando' : ''}" style="grid-template-columns:repeat(${W},1fr)">${nos.map(x => `<div class="no ${aberto(x) ? 'on' : ''} ${x.t == 'SkillLevel' ? 'sk' : ''} ${x.t == 'Start' ? 'ini' : ''} ${x.ef.length > 1 ? 'dois-at' : ''} ${filtrando && visto(x) ? 'visto' : ''} ${marca(x)}" style="grid-row:${x.r - r0 + 1};grid-column:${x.c - c0 + 1}" title="${esc(dica(x))}" data-a="${acao}" data-v="${x.id}">${figura(x)}</div>`).join('')}</div>`;
}
/* abre ou fecha um nó; o que ficar sem caminho até o começo fecha junto */
function mexerNo(b, id) {
  const T = DAE.classes[b.classe], nos = T.nos[tabuBuild], x = nos.find(y => y.id == id), tem = new Set(b.nos); if (!x || x.t == 'Start') return b.nos;
  const onde = new Map(nos.map(y => [y.r + ',' + y.c, y])), lados = y => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([r, c]) => onde.get((y.r + r) + ',' + (y.c + c))).filter(Boolean);
  if (tem.has(id)) tem.delete(id);
  else if (lados(x).some(y => y.t == 'Start' || tem.has(y.id))) tem.add(id);
  else { aviso = 'Abra primeiro um nó que encoste neste.'; return b.nos }
  const ligados = new Set(), fila = nos.filter(y => y.t == 'Start');
  while (fila.length) for (const y of lados(fila.pop())) if (tem.has(y.id) && !ligados.has(y.id)) { ligados.add(y.id); fila.push(y) }
  return [...tem].filter(i => !nos.some(y => y.id == i) || ligados.has(i));
}

/* ---------- guardar, copiar e importar ---------- */
const CAMPOS = ['metas', 'estig', 'conj', 'cartas', 'nos'];
function guardar(b) { gravar('presets', [...minhasBuilds(), b]); return b.id }
const copiaDe = (b, nome) => ({id: 'm' + Date.now(), nome, classe: b.classe, metas: {...b.metas}, estig: b.estig.filter(x => x[1] >= 50).slice(0, ESTIGMAS).map(x => x[0]), conj: {...b.conj}, cartas: JSON.parse(JSON.stringify(b.cartas)), nos: [...b.nos]});
/* muda a build aberta; se é a que está em uso, as metas acompanham */
function mudarBuild(f) {
  const id = vendoBuild, b = acharBuild(id); if (!b || !b.minha) return; aviso = '';
  const novo = f(b); gravar('presets', minhasBuilds().map(p => p.id == id ? {...p, ...copiaDe(b, p.nome), estig: b.estig.map(x => x[0]), ...novo, id} : p));
  if (base == id) { acertar(); clearTimeout(mudarBuild.espera); mudarBuild.espera = setTimeout(pedirPlano, 800) }
}
const codigo = p => 'A2:' + btoa(unescape(encodeURIComponent(JSON.stringify({nome: p.nome, classe: p.classe, ...Object.fromEntries(CAMPOS.filter(k => p[k]).map(k => [k, p[k]]))}))));
function lerCodigo(t) {
  const p = JSON.parse(decodeURIComponent(escape(atob(t.trim().replace(/^A2:/, ''))))), niveis = (o, max) => Object.fromEntries(Object.entries(o || {}).filter(([n, v]) => n.length < 60 && Number.isInteger(v) && v > 0 && v <= max));
  if (typeof p.nome != 'string' || !CLASSES.classes[p.classe]) throw 0;
  const r = {id: 'm' + Date.now(), nome: p.nome.slice(0, 40), classe: p.classe, metas: niveis(p.metas, MAX_NIVEL)}; if (!Object.keys(r.metas).length) throw 0;
  if (Array.isArray(p.estig)) r.estig = p.estig.filter(n => typeof n == 'string').slice(0, 13);
  if (Array.isArray(p.nos)) r.nos = p.nos.filter(Number.isInteger).slice(0, 400);
  if (p.conj) r.conj = Object.fromEntries(SLOTS_CARTA.filter(s => ARTE_DE[p.conj[s]]).map(s => [s, p.conj[s]]));
  if (p.cartas) r.cartas = Object.fromEntries(SLOTS_CARTA.map(s => [s, Object.fromEntries(Object.entries(niveis(p.cartas[s], MAX_CARTA)).slice(0, 4))]));
  return r;
}
function abrirBuild(v) { const de = aba == 'Builds' ? voltaBuild : aba; vendoBuild = v; parte = 'Skills'; if (aba != 'Builds') irPara('Builds'); else scrollTo(0, 0); voltaBuild = de }
const ACOES_BUILD = {
  usarBase: v => { usarBase(v); return false }, verBuild: v => { abrirBuild(v); no = null; aviso = '' }, fecharBuild: () => { vendoBuild = null; aviso = ''; no = null; if (voltaBuild) irPara(voltaBuild); else scrollTo(0, 0) },
  novaBuild: () => { abrirBuild('nova'); novaClasse = D && !coreano() ? classe() : ''; novaDe = 'padrao'; novoNome = '' }, novaClasse: v => { novoNome = $('nomeBuild').value; novaClasse = v; if (novaDe == 'uso') novaDe = 'padrao' }, novaDe: v => { novoNome = $('nomeBuild').value; novaDe = v },
  criarBuild: () => { const nome = $('nomeBuild').value.trim() || 'Minha build de ' + novaClasse, vazia = {classe: novaClasse, metas: {}, estig: [], conj: {}, cartas: {}, nos: []}; vendoBuild = guardar(copiaDe(novaDe == 'vazia' ? vazia : novaDe == 'uso' ? B : padrao(novaClasse), nome)); parte = 'Skills'; scrollTo(0, 0) },
  copiarBuild: v => { const b = acharBuild(v); vendoBuild = guardar(copiaDe(b, (b.minha ? 'Cópia de ' : 'Minha · ') + b.nome)); scrollTo(0, 0) },
  guardarBuild: () => { const nome = 'Minha build de ' + classe(); guardar({...copiaDe(B || padrao(classe()), nome), metas: {...metas}}); avisar(`Guardada como "${nome}". Ela está na lista abaixo.`) },
  desajustar: () => { ajustar(null); aviso = ''; acertar(); pedirPlano() },
  parte: v => { parte = v; no = null }, tabuBuild: v => { tabuBuild = v; no = null },
  nivelBuild: v => { const [n, d] = v.split('|'); mudarBuild(b => { const m = {...b.metas}, x = Math.min(MAX_NIVEL, (m[n] || (d > 0 ? Math.max(0, ((CLASSES.classes[b.classe] || {skills: {}}).skills[n] || 1) - 1) : 0)) + +d); if (x > 0) m[n] = x; else delete m[n]; return {metas: m} }) },
  estigmaBuild: n => mudarBuild(b => { const l = b.estig.map(x => x[0]); return {estig: l.includes(n) ? l.filter(x => x != n) : [...l, n]} }),
  cartaBuild: v => { const [s, n, d] = v.split('|'); mudarBuild(b => { const c = {...b.cartas, [s]: {...b.cartas[s]}}; c[s][n] = (c[s][n] || 0) + +d; if (c[s][n] < 1) delete c[s][n]; return {cartas: c} }) },
  noBuild: v => { no = +v || v; mudarBuild(b => ({nos: mexerNo(b, no)})) },
  excluir: v => { const b = acharBuild(v); if (!confirm(`Excluir a build "${b.nome}"? Não dá para desfazer.`)) return; gravar('presets', minhasBuilds().filter(p => p.id != v)); if (base == v) usarBase('padrao') },
  copiar: (v, el) => { const c = codigo(minhasBuilds().find(p => p.id == v)); navigator.clipboard.writeText(c).then(() => { el.textContent = 'Copiado'; setTimeout(() => el.textContent = 'Copiar código', 1500) }, () => prompt('Copie o código:', c)); return false },
  importar: () => { try { const p = lerCodigo($('codigoPreset').value); $('codigoPreset').value = ''; vendoBuild = guardar(p); parte = 'Skills'; scrollTo(0, 0) } catch { aviso = 'Esse código não é de uma build.' } },
};
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.conj) mudarBuild(b => { const c = {...b.conj}; if (t.value) c[t.dataset.conj] = t.value; else delete c[t.dataset.conj]; return {conj: c} });
  else if (t.dataset.carta && t.value) mudarBuild(b => ({cartas: {...b.cartas, [t.dataset.carta]: {...b.cartas[t.dataset.carta], [t.value]: 1}}}));
  else if (t.id == 'renomear') { const nome = t.value.trim(); if (nome) gravar('presets', minhasBuilds().map(p => p.id == t.dataset.build ? {...p, nome} : p)); if (base == t.dataset.build) acertar() }
  else return;
  desenhar();
});
