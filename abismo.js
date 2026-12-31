/* Abismo: o que comprar com os Abyss Points, de onde eles vêm na semana, os chefes e o tempo em cada andar */
const lojaAbi = id => SEMANA.abismo.loja.find(x => x.id == id), limiteAbi = id => limiteSem('abismo', id);
/* o tabuleiro do Azphel na ficha: [cristais já gastos, cristais do tabuleiro todo] */
const azphelAbi = () => [soma(abertosEm('6').map(custoNo)), soma(((D.dae || {})[6] || []).filter(y => y.t != 'Start').map(custoNo))];
/* a ordem de compra, que é a prioridade: [item, desenho, cor, nome curto] */
const ORDEM_ABI = [['stigma-shard-bound', 'estigma', '#5cc3ff'], ['potential-stone-abyss', 'pedra', '#ecc987', 'Potential Stone: Abyss'], ['daevanion-crystal-azphel', 'cristal', '#b58bff'],
  ['rare-theostone-selection-chest', 'teo', '#5fd79a', 'Rare Theostone Chest'], ['fierce-battle-amulet-enhance-scroll', 'rolo', '#ff9c70', 'Fierce Battle Amulet Scroll'], ['guardian-decanus-armor-skin', 'roupa', '#9db0c5', 'Skins Decanus']];
const CONTADOS_ABI = ['stigma-shard-bound', 'potential-stone-abyss', 'daevanion-crystal-azphel'];
/* quantas compras cabem em cada preço. O Azphel é a exceção da loja: 20 no primeiro preço e 30 em cada um dos outros, e os dados só guardam o primeiro */
const degrausAbi = x => x.precos.map((_, i) => x.id == 'daevanion-crystal-azphel' && i ? 30 : x.limite);
/* a Potential Stone zera toda semana e só as do primeiro preço compensam; as outras sobem degrau por degrau para sempre */
const maxAbi = x => x.periodo == 'semana' ? x.limite : soma(degrausAbi(x));
const precoAbi = (x, n) => { let i = 0; for (const q of degrausAbi(x)) { if (n < q || i == x.precos.length - 1) break; n -= q; i++ } return x.precos[i] };
const pluralAbi = (n, um, varios = um + 's') => `${num(n)} ${n == 1 ? um : varios}`;

/* o que a ficha diz de cada linha: {diz, feito: 'Completo' quando não há mais o que comprar} */
function porqueAbi(x) {
  const n = quanto(x.id), acabou = CONTADOS_ABI.includes(x.id) && n >= maxAbi(x);
  if (x.id == 'stigma-shard-bound') {
    const no20 = D.skills.filter(s => s.c == 'Dp' && s.v >= 20).length, cheio = no20 >= ESTIGMAS;
    return {feito: cheio || acabou, diz: !D.skills.length ? 'Para subir os estigmas' : cheio ? `Seus ${ESTIGMAS} estigmas já estão no nível 20` : `Você tem ${no20} de ${ESTIGMAS} estigmas no nível 20`};
  }
  if (x.id == 'potential-stone-abyss') return {feito: acabou, diz: acabou ? `As ${x.limite} da semana já foram. Voltam na quarta` : `Some na quarta: pegue as ${x.limite} da semana`};
  if (x.id == 'daevanion-crystal-azphel') {
    const [aberto, total] = azphelAbi(), cheio = !!total && aberto >= total;
    return {feito: cheio || acabou, diz: !total ? 'Abre pontos do tabuleiro do Azphel' : cheio ? 'Seu tabuleiro do Azphel está todo aberto' : `Você abriu ${num(aberto)} dos ${num(total)} pontos do Azphel`};
  }
  return {feito: false, diz: {'rare-theostone-selection-chest': 'Só se uma peça estiver sem Theostone', 'fierce-battle-amulet-enhance-scroll': 'Só se você usa esse amuleto', 'guardian-decanus-armor-skin': 'Por último, e só para PvP'}[x.id]};
}
function contaAbi(x) {
  const n = quanto(x.id), max = maxAbi(x), b = d => bt('abiComprei', `${x.id}|${d}`, d > 0 ? '+' + d : '−' + -d, 'mini fraco', `aria-label="${d > 0 ? 'Somar' : 'Tirar'} ${Math.abs(d)}: ${esc(x.nome)}" ${(d < 0 ? n <= 0 : n >= max) ? 'disabled' : ''}`), dez = max > 10;
  return `<span class="conta-abi"><span>Já comprei antes</span>${dez ? b(-10) : ''}${b(-1)}<b>${num(n)}</b>${b(1)}${dez ? b(10) : ''}</span>`;
}
function linhasAbi() {
  const l = ORDEM_ABI.flatMap(([id, desenho, cor, nome]) => {
    const x = lojaAbi(id); if (!x) return [];
    const p = porqueAbi(x), cont = CONTADOS_ABI.includes(id);
    const limite = x.periodo == 'semana' ? `${x.limite} por semana` : id == 'guardian-decanus-armor-skin' ? 'cada peça' : !x.limite ? 'sem limite' : id == 'daevanion-crystal-azphel' ? `${quanto(id) < x.limite ? x.limite : 30} por preço` : `${x.limite} por preço`;
    return [{desenho, cor, nome: nome || x.nome, fora: p.feito, diz: `${p.feito ? etiqueta('Completo') + ' ' : ''}${esc(p.diz)}${cont ? contaAbi(x) : ''}`, preco: num(precoAbi(x, cont ? Math.min(quanto(id), maxAbi(x) - 1) : 0)), limite}];
  });
  return [...l.filter(x => !x.fora), ...l.filter(x => x.fora)];
}
function asasAbi() {
  const tem = asasSem();
  const l = ['warrior-wings-epic', 'brawler-wings-unique'].map(lojaAbi).filter(Boolean).map(x => ({nome: x.nome.replace(/ \(.*\)$/, ''), preco: x.precos[0]}));
  const tenhoJa = tem ? l.filter(x => tem.includes(x.nome)) : [], falta = l.filter(x => !tenhoJa.includes(x)), lista = f => f.map(x => `${esc(x.nome)} (${num(x.preco)} pontos)`).join(' e ');
  return (falta.length ? `<p class="nota">${tem ? 'Asas que faltam' : 'Asas da loja, se você ainda não tem'}: ${lista(falta)}.</p>` : '')
    + (tenhoJa.length ? `<p>${etiqueta('Já tem')} ${tenhoJa.map(x => esc(x.nome)).join(' e ')}</p>` : '');
}

/* quanto comprar com os pontos: primeiro as Potential Stones da semana, que somem, depois o resto na ordem da lista. Do Azphel, só o que ainda cabe no tabuleiro */
function compraAbi(pontos) {
  let resto = pontos; const l = [];
  for (const id of ['potential-stone-abyss', 'stigma-shard-bound', 'daevanion-crystal-azphel']) {
    const x = lojaAbi(id); if (!x || porqueAbi(x).feito) continue;
    const [aberto, total] = id == 'daevanion-crystal-azphel' ? azphelAbi() : [0, 0], cabe = total ? total - aberto : Infinity;
    const n = quanto(id); let q = 0; while (q < cabe && n + q < maxAbi(x) && precoAbi(x, n + q) <= resto) { resto -= precoAbi(x, n + q); q++ }
    if (q) l.push({id, q, n, de: precoAbi(x, n), ate: precoAbi(x, n + q - 1)});
  }
  return {l, resto};
}
/* "13 Stigma Shards e 2 Potential Stones", com o preço quando ele sobe no meio da compra */
function fraseAbi(l) {
  const nomes = {'potential-stone-abyss': ['Potential Stone'], 'stigma-shard-bound': ['Stigma Shard'], 'daevanion-crystal-azphel': ['Daevanion Crystal: Azphel', 'Daevanion Crystal: Azphel']};
  const f = ['stigma-shard-bound', 'potential-stone-abyss', 'daevanion-crystal-azphel'].flatMap(id => l.filter(x => x.id == id)).map(x => pluralAbi(x.q, ...nomes[x.id]) + (x.ate > x.de ? ` (de ${num(x.de)} a ${num(x.ate)} cada)` : ''));
  return f.length > 1 ? `${f.slice(0, -1).join(', ')} e ${f.at(-1)}` : f.join('');
}
const sobraAbi = resto => resto ? ` ${resto == 1 ? 'Sobra' : 'Sobram'} ${pluralAbi(resto, 'ponto')}.` : '';
/* a última compra marcada pelo botão, para desfazer enquanto nada mais mudou */
let marcouAbi = null;
const desfazAbi = () => marcouAbi && marcouAbi.c == perfil.c && quanto('abyss-points') == marcouAbi.resto && marcouAbi.l.every(({id, q, n}) => quanto(id) == n + q) ? marcouAbi : null;
function respostaAbi() {
  const m = desfazAbi(); if (m) return `<b class="bom">Marcado: ${fraseAbi(m.l)}.</b>${sobraAbi(m.resto)} ${bt('abiDesfaz', '', 'Desfazer', 'mini fraco')}`;
  const t = quanto('abyss-points'); if (!t) return 'Escreva seus pontos para ver o que comprar.';
  const {l, resto} = compraAbi(t);
  if (!l.length) return '<b>Ainda não dá para comprar nada do começo da lista.</b>';
  return `<b>Compre ${fraseAbi(l)}.</b>${sobraAbi(resto)} ${bt('abiFeito', t, 'Comprei isso', 'mini')}`;
}
function outlandAbi() {
  const l = ['stigma-shard-bound-outland', 'abyss-points-x70000', 'radiant-odyle-bound'].map(lojaAbi).filter(Boolean), teto = limiteAbi('moedas-outland-semana'), pede = limiteAbi('item-level-outland');
  if (!l.length) return '';
  /* o limite do Stigma Shard desta aba sobe na atualização de 13/01/2027 */
  const antes = Date.now() < Date.parse('2027-01-13T07:00:00Z'), cor = {'stigma-shard-bound-outland': ['estigma', '#5cc3ff'], 'abyss-points-x70000': ['moeda', '#a68bff'], 'radiant-odyle-bound': ['cristal', '#4fe0a0']};
  return `<section class="painel abi-outland"><h2>Aba Outland</h2><small>Paga com Wanderer's Coins${teto ? `. Seus personagens do servidor ganham juntos até ${num(teto.valor)} por semana` : ''}${pede ? `. Pede item level ${num(pede.valor)}` : ''}.</small>${compras(l.map(x => {
    const s = x.id == 'stigma-shard-bound-outland';
    return {desenho: cor[x.id][0], cor: cor[x.id][1], nome: x.nome, diz: s ? (antes ? 'Compre primeiro. Sobe para 60 por personagem em 13/01/2027' : 'Compre primeiro') : x.id == 'abyss-points-x70000' ? 'Vira pontos para a loja de cima. Vale para todos os seus personagens' : 'Se sobrarem moedas. Vale para todos os seus personagens', preco: `${num(x.precos[0])} moedas`, limite: s ? `${antes ? x.limite : 60} por personagem` : `${x.limite} por semana`};
  }))}<p class="nota">Só um guia diz estes preços. Confira na loja.</p></section>`;
}

/* ---------- a semana ---------- */
/* os nomes curtos das fontes; a Arena e o Battlefield viram uma linha só, e a temporada fica por conta das missões */
const FONTES_ABI = {
  'daily-duties': {nome: 'Daily Duties', diz: m => `${m.quantidade} por dia, ${num(m.paga)} cada`, max: m => m.quantidade, vale: m => num(m.quantidade * 7 * m.paga), periodo: 'dia'},
  'shugo-festival-keys-1o-lugar': {nome: 'Chaves do Shugo Festival', diz: m => `${m.quantidade} chaves, ficando em 1º`},
  /* é também uma missão da Season: a marca e as vezes são as dela */
  'festival-loving-daeva': {nome: 'Festival-Loving Daeva', diz: m => `Jogue ${m.quantidade} partidas do Shugo Festival`, max: m => (SEMANA.season.missoes.find(x => x.id == m.id) || {vezes: 1}).vezes},
  'regional-commands': {nome: 'Commands da sua região', max: m => m.quantidade},
  'latesran-root-commands': {nome: 'Latesran Root Commands', max: m => m.quantidade},
};
const fonteAbi = m => { const f = FONTES_ABI[m.id]; return {id: m.id, nome: f.nome, diz: f.diz ? f.diz(m) : '', max: f.max ? f.max(m) : 1, vale: f.vale ? f.vale(m) : num(m.paga), periodo: f.periodo || 'semana'} };
const fontesAbi = () => SEMANA.abismo.missoes.filter(m => FONTES_ABI[m.id]).map(fonteAbi);
function arenaAbi() {
  const A = SEMANA.arena; if (!A || !A.paga) return 0;
  const v = id => (A.limites.find(x => x.id == id) || {valor: 0}).valor;
  return soma([['solitude', 'arena-solitude'], ['cooperacao', 'arena-cooperacao'], ['battlefield', 'battlefield']].map(([p, id]) => A.paga[p][0] * v(id + '-partidas') + A.paga[p][1] * v(id + '-vitorias')));
}
const missoesAbi = () => SEMANA.season.missoes.filter(m => m.onde == 'abismo' && m.periodo == 'semana').map(missaoSem);
/* o que se marca em outro lugar: aqui só leva até lá e diz quanto paga */
const levaAbi = (alvo, nome, diz, vale) => `<li>${bt('aba', alvo, `<i aria-hidden="true">→</i><span>${nome}<small>${diz}</small></span>`, 'marca')}<b class="vale">${num(vale)}</b></li>`;
const pagaAbi = id => (SEMANA.abismo.missoes.find(m => m.id == id) || {paga: 0}).paga;
/* o jogo grava quanto resta da hora grátis, sem dizer de qual andar */
function livreAbi() { const l = leituraSem().livre; return l ? `<p>Pelo jogo, ${l.ms ? `restam <b>${num(Math.ceil(l.ms / 6e4))} min</b> da hora grátis` : 'a hora grátis <b>acabou</b>'}. <small>Lido em ${hora(l.t)}.</small></p>` : '' }
function tempoAbi() {
  const meu = D.perfil.nivelItem, pede = limiteAbi('item-level-abismo-medio');
  const andares = [['Lower', 'abismo-lower-base', 'rift-stone-lower'], ['Middle', 'abismo-middle-base', 'rift-stone-middle'], ['Outer', 'abismo-outer-base', 'rift-stone-outer']].flatMap(([nome, base, pedra]) => {
    const h = limiteAbi(base), r = limiteAbi(pedra); if (!h) return [];
    const portao = nome == 'Middle' && pede ? (!meu ? `<p class="nota">Pede item level ${num(pede.valor)}.</p>` : meu >= pede.valor ? `<p class="nota">Você entra: item level ${num(meu)} de ${num(pede.valor)}.</p>` : `<p class="nota">Ainda não entra. Faltam ${num(pede.valor - meu)} de item level para ${num(pede.valor)}.</p>`) : '';
    return [`<div><b>${nome}</b>${marcas([{id: h.id, nome: `${h.valor} h grátis usada`, max: h.valor}])}${r ? `<p><small>Cabem ${r.valor} Rift Stones por semana.</small></p>` : ''}${portao}</div>`];
  });
  return `<section class="painel abi-tempo"><h2>Seu tempo nesta semana</h2>${livreAbi()}<div class="tres-sem">${andares.join('')}</div><p class="nota">Marque quando acabar a hora grátis. Cada Rift Stone dá mais 1 hora. Elas são só para quem tem membership, e o limite soma todos os seus personagens do servidor. As fontes não batem sobre o tempo do Middle: confira no painel do jogo.</p></section>`;
}
/* os pares de servidor só são conhecidos para Lumiel */
const servidorAbi = () => String(perfil.s) != '2404' ? '' : `<section class="painel abi-servidor"><h2>Com quem Lumiel joga</h2><div class="barra-sem"><p><span>No Abismo</span><b>Triniel</b></p><p><span>Nas fendas</span><b>Ariel</b></p></div><p class="nota">Muda quando a NC troca os pares.</p></section>`;

/* o cerco já está dentro do total das missões da Season */
const cercoAbi = () => { const c = SEMANA.abismo.missoes.find(m => m.id == 'artifact-siege'); return c ? `${num(c.paga)} vêm dos ${c.quantidade} Artifact Sieges` : 'As da lista abaixo' };
function telaAbismo() {
  if (!D || !SEMANA.abismo) return '';
  const levam = [['Season', 'Missões da Season no Abismo', cercoAbi(), pagaAbi('season-missions-abismo')], ['Season', 'Missões da Season contra jogadores', 'PvP. Na página Season, toque em Todas.', pagaAbi('season-missions-contra-jogadores')], ['Arena', 'Arena e Battlefield', 'PvP. Ver na página Arena', arenaAbi()]].filter(x => x[3]).map(x => levaAbi(...x)).join('');
  const chefes = `<section class="painel abi-chefes"><h2>Hora dos chefes</h2>${eventosSem(['kaira', 'argo', 'cerco', 'chefes', 'nahma'].map(id => [id, '', EVENTOS.find(e => e.id == id).vez]))}</section>`;
  const missoes = missoesAbi(), feitas = missoes.filter(m => quanto(m.id) >= m.max).length;
  return altoSem('Abismo', 'O que comprar, de onde vêm os pontos e a hora dos chefes', prazo(viraEm('semana')), 'para a loja da semana virar') + avisoSem('season', leituraSem().L['abyss-points'] ? 'as missões e os seus Abyss Points' : 'as missões', 'O resto você marca.')
    + `<div class="duas-sem abi-duas"><div><section class="painel abi-comprar"><h2>O que comprar primeiro</h2>${tenho('abyss-points', 'Meus Abyss Points', respostaAbi())}${compras(linhasAbi())}${asasAbi()}<p class="nota">Preços em Abyss Points. Vêm quase todos de um guia só, e as fontes não batem na Potential Stone. Confira na loja antes de gastar.</p></section>${outlandAbi()}${tempoAbi()}${chefes}</div>`
    + `<div><section class="painel abi-pontos"><h2>Pontos da semana</h2><small>Abyss Points que cada linha paga na semana.</small><ul class="marcas">${fontesAbi().map(marca).join('')}${levam}</ul><p class="nota">São médias de guias. O valor certo aparece no jogo.</p></section>`
    + `<section class="painel abi-missoes"><h2>Missões da Season no Abismo</h2><small>${feitas} de ${missoes.length} feitas. Pagam Oath Coins.</small>${marcas(missoes)}</section>`
    + `${servidorAbi()}</div></div>`
    + fontesSem('abismo');
}

/* a parte feita: as fontes e as missões, sem as diárias, que zeram todo dia */
function resumoAbismo() {
  const l = [...fontesAbi().filter(x => x.periodo == 'semana'), ...missoesAbi()];
  const faltam = missoesAbi().filter(m => quanto(m.id) < m.max).length, meu = D.perfil.nivelItem, pede = limiteAbi('item-level-abismo-medio');
  const todas = SEMANA.season.missoes, falta = id => { const m = missoesAbi().find(x => x.id == id); return !!m && quanto(id) < m.max && !(id == 'dominator-of-middle-abyss' && meu && pede && meu < pede.valor) };
  const primeiro = [['kaira', ['watcher-kaira']], ['argo', ['argo-the-spirit-king']], ['nahma', ['guardian-lord-nahma']], ['cerco', ['land-grabs', 'down-to-the-last-one']], ['chefes', ['dominator-of-lower-abyss', 'dominator-of-middle-abyss']]].flatMap(([ev, ids]) => {
    const id = ids.find(falta); return id ? [[ev, 'Falta: ' + todas.find(m => m.id == id).nome]] : [];
  });
  return {parte: l.length ? soma(l.map(x => parteDe(quanto(x.id), x.max))) / l.length : 0, diz: faltam ? `${faltam == 1 ? 'falta' : 'faltam'} ${pluralAbi(faltam, 'missão', 'missões')}` : 'missões feitas', primeiro};
}
const ACOES_ABI = {
  /* v são os pontos com que a resposta foi feita: se mudaram antes do clique, a pessoa ainda não viu a resposta nova */
  abiFeito: v => {
    const t = quanto('abyss-points'); if (t != +v) return;
    const {l, resto} = compraAbi(t); l.forEach(({id, q}) => anotar(id, quanto(id) + q, lojaAbi(id).periodo)); anotar('abyss-points', resto, 'sempre'); marcouAbi = {c: perfil.c, t, l, resto};
  },
  abiDesfaz: () => { const m = desfazAbi(); if (!m) return; m.l.forEach(({id, n}) => anotar(id, n, lojaAbi(id).periodo)); anotar('abyss-points', m.t, 'sempre'); marcouAbi = null },
  abiComprei: v => { const [id, d] = v.split('|'), x = lojaAbi(id); anotar(id, Math.max(0, Math.min(maxAbi(x), quanto(id) + +d)), x.periodo) },
};
