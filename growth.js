/* Growth Dungeon: o que entra e some na quarta (Ascension Trial, Daily Dungeon, Odyle no Substance Morph) e o que o CP já abre */
const limiteGro = id => (SEMANA.growth.limites || []).find(x => x.id == id);
const feitoGro = id => { const x = limiteGro(id); return x ? Math.min(x.valor, quanto(id)) : 0 };
const faltaGro = id => { const x = limiteGro(id); return x ? x.valor - feitoGro(id) : 0 };
const ODYLE_GRO = [['substance-morph-odyle-energy', 'Deste personagem'], ['substance-morph-odyle-energy-servidor', 'Do servidor, para todos os seus personagens']];
const somaGro = (ids, f) => soma(ids.map(f));
const faltamGro = (n, de) => `Falta${n == 1 ? '' : 'm'} ${num(n)} de ${de}`;
const marcaGro = (id, nome, diz) => { const x = limiteGro(id); return x ? {id, nome, diz, max: x.valor} : null };

function trialGro() {
  const L = limiteGro('ascension-trial-entradas'), T = SEMANA.growth.trial || [], cp = D.perfil.cp || 0; if (!L) return '';
  const usadas = feitoGro(L.id), sobram = L.valor - usadas, melhor = T.filter(([, v]) => cp >= v).pop(), prox = T.find(([, v]) => cp < v);
  const diz = !cp ? 'O seu CP ainda não foi lido. Entre na mais alta que ele abrir.'
    : !melhor ? `Seu CP ainda não abre nenhuma. ${faltamGro(prox[1] - cp, 'CP')} para a ${esc(prox[0])}.`
    : `${prox ? `Seu CP abre até a ${esc(melhor[0])}.` : 'Seu CP abre todas.'} <b>Entre na ${esc(melhor[0])}</b>, no Tyrant's Hideout ou no Depository of Fates.`;
  return `<section class="painel"><h2>Ascension Trial</h2><div class="trial-gro"><div>
    <p class="nota">Toque em quantas entradas você já usou.</p>
    <div class="conta-gro">${Array.from({length: L.valor}, (_, i) => { const n = i + 1, vai = usadas == n ? i : n; return bt('semPasso', `${L.id}|${L.valor}|semana|${vai - usadas}`, n, i < usadas ? 'usada' : '', `aria-pressed="${i < usadas}" aria-label="${vai == n ? 'Marcar' : 'Voltar para'} ${vai} entrada${vai == 1 ? '' : 's'} usada${vai == 1 ? '' : 's'}"`) }).join('')}</div>
    <p><b>${sobram ? `Falta${sobram > 1 ? 'm' : ''} ${sobram} das ${L.valor} entradas` : `As ${L.valor} entradas foram usadas`}</b><small>São de cada personagem. Somem na ${viraSem()}. Entrar já gasta.</small></p></div>
    <div class="dif-gro">${T.map(([n, v, m]) => `<div class="${cp >= v ? 'aberta' : ''} ${melhor && melhor[0] == n ? 'esta' : ''}"><b>${esc(n)}</b><small>${num(v)} de CP</small><small>até ${num(m)} mortes</small><span class="${cp >= v ? 'bom' : 'falta'}">${cp >= v ? 'aberta' : cp ? faltamGro(v - cp, 'CP') : 'CP não lido'}</span></div>`).join('')}</div></div>
    <p>${diz}</p><p class="nota">Paga Enhance Stones, Amplify Stone Fragment, Growth Pet Chest e Ascension Binding Chest.</p></section>`;
}
function diariaGro() {
  const L = limiteGro('daily-dungeon-entradas'); if (!L) return '';
  const escolhas = [['pedra', '#5fd79a', 'Precisa de Enhance Stones?', 'Daeva Bio-Research Base'], ['moeda', '#ecc987', 'Precisa de Kina?', "Crobakhi's Secret Depository"], ['cristal', '#b58bff', 'Precisa de Soul Crystals?', 'Odylium Repository']];
  return `<section class="painel"><h2>Daily Dungeon</h2><p class="nota">São ${L.valor} entradas para as três masmorras juntas. Todos os seus personagens do servidor usam as mesmas.</p>
    ${marcas([marcaGro(L.id, 'Entradas usadas')])}
    <ul class="escolhas-gro">${escolhas.map(([d, cor, p, n]) => `<li>${figuraSem(d, cor)}<div><b>${p}</b><small>${esc(n)}</small></div></li>`).join('')}</ul></section>`;
}
function odyleGro() {
  const l = ODYLE_GRO.filter(([id]) => limiteGro(id)), M = SEMANA.growth.morph; if (!l.length || !M) return '';
  const n = somaGro(l, ([id]) => faltaGro(id)), total = somaGro(l, ([id]) => limiteGro(id).valor);
  const E = leituraSem().odyle;
  return `<section class="painel"><h2>Odyle no Substance Morph</h2>
    ${E ? `<p>Você tem <b>${num(E.base)}</b> de Odyle Energy${E.extra ? ` e mais <b>${num(E.extra)}</b> de extra` : ''}. <small>Lido em ${hora(E.t)}. Ela sobe com o tempo.</small></p>` : ''}
    <p class="quanto-gro">${n ? `<b>Falta${n > 1 ? 'm' : ''} ${n}</b> de ${total} para fazer` : `<b class="bom">Você já fez os ${total}</b>`}</p>
    ${marcas(l.map(([id, nome]) => marcaGro(id, nome)))}
    ${n ? `<p>Para fazer os ${n > 1 ? n + ' que faltam' : 'que falta'}, junte:</p><ul class="custo-gro">${[[M.odyle, 'Odyle'], [M.fine, 'Fine Odyle'], [M.pure, 'Pure Odyle'], [M.kina, 'Kina']].map(([q, nome]) => `<li><b>${num(q * n)}</b><small>${nome}</small></li>`).join('')}</ul><p class="nota">Você ganha ${num(M.energia * n)} de energia, ${num(M.energia)} em cada Morph.</p>` : ''}
    ${M.membro && l.length == 2 ? `<p class="nota">Com membership, os Wind Breeze Merchants vendem pronto por ${num(M.membro)} Kina cada, com ${num(M.energia)} de energia. São até ${num(limiteGro(l[0][0]).valor)} por personagem e mais ${num(limiteGro(l[1][0]).valor)} no servidor.</p>` : ''}</section>`;
}
function outrosGro() {
  const l = [marcaGro('conquest-transcendence-cubos', 'Saídas de Conquest e Transcendence sem abrir o cubo', `Somam todos os seus personagens do servidor. Em ${limiteGro('conquest-transcendence-cubos')?.valor}, você só entra de novo na quarta. Os guias não concordam se abrir também gasta.`),
    marcaGro('ludra-tentativas', 'Tentativas na Ludra', 'Gasta ao entrar.'),
    marcaGro('ludra-vitoria-com-premio', 'Vitória na Ludra, com prêmio')].filter(Boolean), E = limiteGro('exploration-recompensas-por-masmorra');
  return l.length ? `<section class="painel"><h2>Também some na quarta</h2>${marcas(l)}${E ? `<p class="nota">Explorations: cada masmorra dá até ${num(E.valor)} prêmios por semana.</p>` : ''}</section>` : '';
}
function portasGro() {
  const cp = D.perfil.cp || 0, item = D.perfil.nivelItem || 0, prox = JOGO.masmorras.find(([v]) => v > cp), abismo = (SEMANA.abismo && SEMANA.abismo.limites || []).find(x => x.id == 'item-level-abismo-medio');
  const linha = (pede, tem, nome, unidade, destaque) => `<li class="${destaque ? 'proxima' : ''}"><i class="${tem >= pede ? 'bom' : ''}" aria-hidden="true">${tem >= pede ? '✓' : ''}</i><b>${num(pede)}</b><span>${esc(nome)}${tem >= pede ? '' : `<small class="falta">${destaque ? 'A próxima. ' : ''}${tem ? faltamGro(pede - tem, unidade) : `Pede ${unidade}, que ainda não foi lido`}</small>`}</span></li>`;
  return `<section class="painel"><div class="titulo"><h2>O que o seu CP já abre</h2><small>CP <b>${cp ? num(cp) : 'não lido'}</b>${item ? ` &nbsp; Item level <b>${num(item)}</b>` : ''}</small></div>
    <ul class="portas-gro">${JOGO.masmorras.map(([v, nome]) => linha(v, cp, nome, 'CP', cp && prox && prox[0] == v)).join('')}${abismo ? linha(abismo.valor, item, 'Middle Abyss, pelo item level', 'item level') : ''}</ul>
    ${cp && !prox ? '<p>Seu CP já abre todas as masmorras da lista.</p>' : ''}</section>`;
}
function telaGrowth() {
  if (!SEMANA.growth) return painel('Growth Dungeon', '<p>Os dados da semana não abriram. Feche o programa e abra de novo.</p>');
  const cp = D.perfil.cp;
  return altoSem('Growth Dungeon', 'Ascension Trial e Daily Dungeon, que ficam na mesma aba do jogo', cp ? num(cp) : '', 'seu CP') + avisoSem('entries', 'a Odyle Energy e os cubos', 'O resto você marca.') + trialGro() + `<div class="duas-sem iguais">${diariaGro()}${odyleGro()}</div>` + outrosGro() + portasGro() + fontesSem('growth');
}
function resumoGrowth() {
  const odyle = ODYLE_GRO.map(x => x[0]), grupos = [['ascension-trial-entradas'], ['daily-dungeon-entradas'], odyle].map(g => g.filter(limiteGro)).filter(g => g.length);
  const parte = grupos.length ? soma(grupos.map(g => parteDe(somaGro(g, feitoGro), somaGro(g, id => limiteGro(id).valor)))) / grupos.length : 0;
  const t = faltaGro('ascension-trial-entradas'), d = faltaGro('daily-dungeon-entradas'), o = somaGro(odyle, faltaGro);
  return {parte, diz: t ? `falta${t > 1 ? 'm' : ''} ${t} Trial${t > 1 ? 's' : ''}` : d ? `falta${d > 1 ? 'm' : ''} ${d} na Daily` : o ? `falta${o > 1 ? 'm' : ''} ${o} de Odyle` : 'tudo feito', primeiro: []};
}
