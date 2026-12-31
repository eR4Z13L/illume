/* Season: as Oath Coins. A meta na loja, o que falta nas missões da semana e da temporada e o que se perde se passar do prazo */
const GRUPOS_SEA = [['transcendence', 'Transcendence'], ['abismo', 'Abismo'], ['nightmare', 'Nightmare'], ['arena', 'Arena e Battlefield'], ['campo', 'Field Bosses'], ['shugo', 'Shugo Festival'], ['pvp', 'Contra jogadores']];
/* o que tem hora marcada: o evento e as missões da semana que se faz nele */
const EVENTOS_SEA = [['kaira', ['watcher-kaira', 'daeva-of-extraordinary-deeds']], ['argo', ['argo-the-spirit-king', 'daeva-of-extraordinary-deeds']], ['nahma', ['guardian-lord-nahma', 'daeva-of-extraordinary-deeds']],
  ['cerco', ['land-grabs', 'down-to-the-last-one']], ['chefes', ['dominator-of-lower-abyss', 'dominator-of-middle-abyss']], ['shugo', ['festival-loving-daeva']]];
/* na loja, o resto muda alguma coisa no personagem */
const VISUAL_SEA = id => /-skin$|^appearance-change/.test(id);

const filtroSea = () => ler('filtroSeason', 'sem') == 'todas' ? 'todas' : 'sem';
const missoesSea = periodo => SEMANA.season.missoes.filter(m => m.periodo == periodo);
const semanaSea = () => doFiltroSea('semana');
const feitaSea = m => quanto(m.id) >= m.vezes;
const pagaSea = l => soma(l.map(m => m.paga));
const faltaSea = l => soma(l.map(faltaSem));
/* "Falta 1" e "Faltam 2" */
const faltamSea = n => `${n == 1 ? 'Falta' : 'Faltam'} ${num(n)}`;
const dataFimSea = () => new Date(Date.parse(SEMANA.season.fim)).toLocaleDateString('pt-BR', {day: '2-digit', month: '2-digit'});

function metaSea() {
  const l = SEMANA.season.loja, tem = asasSem();
  return l.find(x => x.id == ler('metaSeason', '')) || l.find(x => x.id == 'talisra-wings' && !(tem && tem.includes(x.nome))) || l.find(x => /weapon-skin/.test(x.id)) || l[0];
}
/* a resposta da meta: dá tempo com as missões da semana? Conta o que ainda falta desta semana e as semanas inteiras até o fim */
function ritmoSea(falta) {
  const l = semanaSea(), semana = pagaSea(l), resto = faltaSea(l), inteiras = Math.max(0, Math.floor((Date.parse(SEMANA.season.fim) - viraEm('semana')) / 6048e5));
  const como = `Se fizer todas as missões da semana${filtroSea() == 'sem' ? ' sem PvP' : ''},`;
  if (falta <= 0) return `<b class="bom">Já dá para comprar.</b>`;
  if (falta <= resto) return `${como} <b class="bom">dá para comprar ainda nesta semana.</b>`;
  const n = Math.ceil((falta - resto) / semana);
  return n <= inteiras ? `${como} <b class="bom">dá para comprar em ${n} semana${n > 1 ? 's' : ''}, antes do fim.</b>`
    : `<b class="falta">Não dá tempo só com as missões da semana. ${faltamSea(falta - resto - inteiras * semana)}.</b> Veja as da temporada.`;
}
function painelMetaSea() {
  const x = metaSea(); if (!x) return '';
  const preco = x.precos[0], n = quanto('oath-coins'), asas = asasSem(), asa = /wings/.test(x.id), ja = asa && asas && asas.includes(x.nome);
  return `<section class="painel meta-sea"><div class="titulo"><div><h2>Sua meta: ${esc(x.nome)}</h2><small>${ja ? 'Você já tem. Escolha outra coisa.' : `${asa && asas ? 'Você ainda não tem. ' : ''}Custa ${num(preco)} Oath Coins.`}</small></div>
    <label>Trocar meta <select id="metaSea">${SEMANA.season.loja.map(i => `<option value="${esc(i.id)}" ${i == x ? 'selected' : ''}>${esc(i.nome)}</option>`).join('')}</select></label></div>
    ${tenho('oath-coins', 'Oath Coins que você tem', '', 'temporada')}
    ${barraSem('Juntado', n, preco, `${num(n)} de ${num(preco)}`, 'var(--ouro)')}
    ${ja ? '' : `<p>${ritmoSea(preco - n)}</p>`}
    ${x.certeza == 'duas' ? '' : '<p class="nota">Confira o preço na loja do jogo.</p>'}</section>`;
}

/* os grupos, sempre na mesma ordem. O site lembra o que estava aberto pelo texto do summary: por isso o quanto falta entra pelo CSS, e o da temporada leva uma palavra que só o leitor de tela lê */
function gruposSea(l, periodo) {
  return GRUPOS_SEA.map(([onde, nome]) => ({onde, nome, l: l.filter(m => m.onde == onde)})).filter(g => g.l.length).map(g => {
    const falta = faltaSea(g.l);
    return `<details class="grupo-sea" data-g="${periodo}-${g.onde}" ${periodo == 'semana' && falta ? 'open' : ''}><summary>${g.nome}${periodo == 'temporada' ? '<i class="so-leitor-sea"> na temporada</i>' : ''} <span class="${falta ? 'vale' : 'bom'}" data-diz="${falta ? faltamSea(falta).toLowerCase() : 'feito'}"></span></summary>${marcas(g.l.map(missaoSem))}</details>`;
  }).join('');
}
const doFiltroSea = periodo => missoesSea(periodo).filter(m => filtroSea() == 'todas' || !m.pvp);
function filtroBotoesSea() {
  const f = filtroSea();
  return `<div class="troca filtro-sea">${[['sem', 'Sem PvP'], ['todas', 'Todas']].map(([v, t]) => bt('seaFiltro', v, t, 'mini ' + (f == v ? 'sel' : 'fraco'), `aria-pressed="${f == v}"`)).join('')}<small>Vale para a semana e a temporada.</small></div>`;
}
/* os guias só dizem o total de cada missão, e o jogo paga por etapa */
const parteSea = l => l.some(m => !m.etapas && fezSem(m.id)) ? '<p class="nota">Uma missão começada só sai desta conta quando termina, mesmo que o jogo já tenha pago uma parte.</p>' : '';
function painelSemanaSea() {
  const l = semanaSea(), total = pagaSea(l);
  return `<section class="painel"><div class="titulo"><h2>Missões da semana</h2><small>vira ${viraSem()}</small></div>${gruposSea(l, 'semana')}
    <p class="total-sea"><span>Feito nesta semana</span> <b class="vale">${num(total - faltaSea(l))} de ${num(total)}</b></p>${parteSea(l)}</section>`;
}
function painelTemporadaSea() {
  const l = doFiltroSea('temporada');
  return `<section class="painel"><div class="titulo"><h2>Missões da temporada</h2><small>uma vez só, até o fim</small></div>${gruposSea(l, 'temporada')}
    <p class="total-sea"><span>Ainda dá para ganhar</span> <b class="vale">${num(faltaSea(l))} de ${num(pagaSea(l))}</b></p>${parteSea(l)}</section>`;
}
function painelDuasSea() {
  const falta = id => { const m = SEMANA.season.missoes.find(x => x.id == id); return m && !feitaSea(m) ? m : null }, l = [];
  for (const [ev, a, b] of [['kaira', 'watcher-kaira', 'daeva-of-extraordinary-deeds'], ['argo', 'argo-the-spirit-king', 'daeva-of-extraordinary-deeds'], ['nahma', 'guardian-lord-nahma', 'daeva-of-extraordinary-deeds'], ['cerco', 'land-grabs', 'no-time-to-rest']])
    if (falta(a) && falta(b)) l.push([ev, '', ev == 'cerco' ? `Vale para ${falta(a).nome} e ${falta(b).nome}` : `Vale para a missão ${falta(a).nome} e para ${falta(b).nome}`]);
  return `<section class="painel"><h2>Vale por duas</h2>${l.length ? eventosSem(l) : '<p>Nada pendente conta em duas missões.</p>'}</section>`;
}
/* os guias só dizem os pontos do primeiro e do último nível */
function painelPremioSea() {
  const p = SEMANA.season.premios; if (!p || !p.length) return '';
  const [n1, p1] = p[0], [nf, pf] = p[p.length - 1], n = quanto('pontos-season');
  const pontos = q => `${faltamSea(q)} ponto${q == 1 ? '' : 's'}`;
  const diz = n >= pf ? `<b class="bom">Nível ${nf} feito.</b> Recolha no jogo.` : n >= p1 ? `Nível ${n1} feito. ${pontos(pf - n)} para o ${nf}.` : `${pontos(p1 - n)} para o nível ${n1} e ${num(pf - n)} para o ${nf}.`;
  return `<section class="painel"><h2>Prêmio da semana</h2>${tenho('pontos-season', 'Seus pontos da semana', '', 'semana')}${barraSem('Pontos', n, pf, `${num(n)} de ${num(pf)}`, 'var(--ouro)')}
    <p>${diz} <small>No ${nf} vem um baú de entradas à sua escolha.</small></p><p class="nota">Recolha cada nível antes de ${viraSem()}, ou ele se perde. Confira os níveis no painel do jogo.</p></section>`;
}
function painelLojaSea() {
  const l = SEMANA.season.loja, lista = f => compras(l.filter(f).sort((a, b) => b.precos[0] - a.precos[0]).map(x => ({desenho: /wings/.test(x.id) ? 'asa' : VISUAL_SEA(x.id) ? 'roupa' : 'bau', cor: COR_SEM.Season, nome: x.nome, diz: '', preco: num(x.precos[0]), limite: `até ${num(x.limite)}`})));
  return `<section class="painel loja-sea"><h2>O que comprar com as Oath Coins</h2><p class="nota">Os limites são por Season e por servidor, menos asas e skins, que são uma por personagem. Confira na loja do jogo antes de juntar.</p>
    <details><summary>Ajudam o personagem</summary>${lista(x => !VISUAL_SEA(x.id))}</details>
    <details><summary>Só mudam o visual</summary>${lista(x => VISUAL_SEA(x.id))}</details></section>`;
}
function telaSeason() {
  const fim = Date.parse(SEMANA.season.fim), acabou = acabouSem();
  const alto = acabou ? altoSem('Season', '', '', '') + `<section class="painel"><p><b class="falta">A temporada acabou em ${dataFimSea()}.</b> Estas missões e preços são dela. Atualize o Illume para ver a nova.</p></section>`
    : altoSem('Season', `As Oath Coins valem até ${dataFimSea()}. Depois zeram.`, prazo(fim), 'para gastar as Oath Coins') + avisoSem('season', leituraSem().L['oath-coins'] ? 'as missões e as Oath Coins' : 'as missões', 'Os pontos da semana você escreve.') + painelMetaSea();
  return alto + `<div class="duas-sem"><div>${filtroBotoesSea()}${painelSemanaSea()}${painelTemporadaSea()}</div><div>${painelDuasSea()}${painelPremioSea()}${painelLojaSea()}</div></div>` + fontesSem('season');
}
/* o que falta num evento, para o Início, que já mostra o nome dele ao lado */
function noEventoSea(l) {
  if (l.length > 1) return `Vale para ${l.length} missões`;
  const [m] = l, n = m.vezes - Math.min(m.vezes, quanto(m.id)), chefes = m.id == 'daeva-of-extraordinary-deeds';
  const coisa = chefes ? 'chefe' : m.id == 'festival-loving-daeva' ? 'partida' : m.id == 'land-grabs' ? 'cerco' : 'vitória';
  return `${faltamSea(n)} ${coisa}${n == 1 ? '' : 's'} para ${chefes ? m.nome : 'a missão'}`;
}
function resumoSeason() {
  if (acabouSem()) return {parte: 0, diz: 'temporada acabou', primeiro: []};
  const l = semanaSea(), total = pagaSea(l), falta = faltaSea(l), primeiro = [];
  for (const [ev, ids] of EVENTOS_SEA) {
    const abertas = l.filter(m => ids.includes(m.id) && !feitaSea(m)); if (abertas.length) primeiro.push([ev, noEventoSea(abertas)]);
  }
  return {parte: parteDe(total - falta, total), diz: falta ? `${faltamSea(falta).toLowerCase()} moedas` : 'semana feita', primeiro};
}
/* os grupos que só aparecem com o outro filtro também chegam abertos */
const ACOES_SEA = {seaFiltro: v => {
  const antes = new Set([...document.querySelectorAll('.grupo-sea')].map(d => d.dataset.g));
  gravar('filtroSeason', v); desenhar();
  document.querySelectorAll('.grupo-sea[data-g^="semana"]').forEach(d => { if (!antes.has(d.dataset.g) && d.querySelector('summary [data-diz]').dataset.diz != 'feito') d.open = true });
  return false;
}};
document.addEventListener('change', e => { if (e.target.id == 'metaSea') { gravar('metaSeason', e.target.value); desenhar() } });
