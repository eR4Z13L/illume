/* Arena: o que ainda paga Abyss Points na semana, as missões que passam por ela e o grau na temporada */
const MODOS_ARE = [{k: 'solitude', id: 'arena-solitude', nome: 'Arena of Solitude', diz: '1 contra 1, a qualquer hora'}, {k: 'cooperacao', id: 'arena-cooperacao', nome: 'Arena of Cooperation', diz: '5 contra 5, a qualquer hora'}, {k: 'battlefield', id: 'battlefield', nome: 'Battlefield', diz: '10 contra 10, em hora marcada. No jogo é a Arena of Tactics', hora: true}];
function modosAre() {
  return MODOS_ARE.flatMap(m => {
    const paga = SEMANA.arena.paga[m.k], lim = t => limiteSem('arena', `${m.id}-${t}`), p = lim('partidas'), v = lim('vitorias'); if (!paga || !p || !v) return [];
    const n = Math.min(p.valor, quanto(p.id)), g = Math.min(v.valor, quanto(v.id));
    return [{...m, pp: paga[0], pv: paga[1], p, v, n, g, faltaP: p.valor - n, faltaV: v.valor - g, max: p.valor * paga[0] + v.valor * paga[1], feito: n * paga[0] + g * paga[1]}];
  });
}
const missoesAre = () => SEMANA.season.missoes.filter(m => m.onde == 'arena');
const totalAre = (l = modosAre()) => ({max: soma(l.map(m => m.max)), feito: soma(l.map(m => m.feito))});
/* a próxima partida que mais paga, contando a vitória; o Battlefield só entra com ele aberto */
function jogarAre(l, agora = Date.now()) {
  const sobra = l.filter(m => m.faltaP || m.faltaV); if (!sobra.length) return 'Você já pegou todos os Abyss Points da Arena nesta semana.';
  const ev = EVENTOS.find(e => e.id == 'arena'), {t, fecha} = proximaVez(ev, agora), pode = sobra.filter(m => !m.hora || fecha), espera = sobra.find(m => m.hora && !fecha);
  const abre = espera ? `O Battlefield abre ${horaLocal(t, agora)}.` : '';
  if (!pode.length) return `Espere o Battlefield. Ele abre ${horaLocal(t, agora)}.`;
  const vale = m => (m.faltaP ? m.pp : 0) + (m.faltaV ? m.pv : 0), topo = Math.max(...pode.map(vale)), melhor = pode.filter(m => vale(m) == topo), m = melhor[0];
  const paga = m.faltaP && m.faltaV ? `${num(m.pp)} por partida e mais ${num(m.pv)} se vencer` : m.faltaP ? `${num(m.pp)} por partida` : `${num(m.pv)} só se vencer`;
  return `Jogue <b>${melhor.map(x => esc(x.nome)).join('</b> ou <b>')}</b>${m.hora ? ' agora' : ''}. Paga ${paga}.${m.hora ? ` Fecha ${ateHora(fecha, agora).replace('até ', 'às ')}.` : ''} ${abre}`;
}
function contaAre(m, tipo, rotulo, n, lim, cor) {
  const passo = (d, t, diz) => bt('areSoma', `${m.id}|${tipo}|${d}`, t, 'mini fraco', `aria-label="${diz}: ${esc(m.nome)}" ${(d < 0 ? n > 0 : n < lim.valor) ? '' : 'disabled'}`);
  return barraSem(rotulo, n, lim.valor, `<span class="passos">${passo(-1, '−', `Tirar uma ${tipo == 'v' ? 'vitória' : 'partida'}`)}<b>${num(n)} de ${num(lim.valor)}</b>${passo(1, '+', `Somar uma ${tipo == 'v' ? 'vitória' : 'partida'}`)}</span>`, cor);
}
const cartaoAre = m => `<section class="painel"><h2>${esc(m.nome)}</h2><small>${esc(m.diz)}</small>${contaAre(m, 'p', 'Partidas pagas', m.n, m.p, '')}${contaAre(m, 'v', 'Vitórias pagas', m.g, m.v, 'var(--ouro)')}<p class="nota">${num(m.pp)} por partida e ${num(m.pv)} por vitória${m.hora ? '. Confira no jogo, os guias não concordam.' : ''}</p>${m.hora ? `${eventosSem([['arena', 'Próximo horário']])}` : ''}</section>`;
function missoesTelaAre() {
  const bloco = (periodo, titulo) => { const l = missoesAre().filter(m => m.periodo == periodo); return l.length ? `<h4>${titulo}</h4>${marcas(l.map(missaoSem))}` : '' };
  return `<section class="painel"><h2>Missões que usam a Arena</h2><small>Pagam Oath Coins, a moeda da Season.</small>${bloco('semana', 'Da semana')}${bloco('temporada', 'Da temporada')}</section>`;
}
function grauAre() {
  const l = SEMANA.arena.graus, i = Math.min(l.length, quanto('grau-arena')) - 1, meu = l[i], prox = l[i + 1], da = g => g[1] ? `${num(g[1])}% de dano e de resistência em PvP` : 'nenhum bônus';
  const diz = !meu ? `O mais alto, ${esc(l.at(-1)[0])}, dá ${da(l.at(-1))}.` : `<b>${esc(meu[0])}</b> dá ${da(meu)}. ${prox ? `O próximo, ${esc(prox[0])}, daria ${da(prox)}.` : 'É o grau mais alto.'}`;
  const pvp = presetsBarra().l.find(p => p.tipo == 'pvp');
  return `<section class="painel"><h2>Seu grau na temporada</h2><p>Toque no seu grau para ver o que ele dá.</p><div class="graus-are">${l.map(([nome, v], k) => bt('areGrau', k + 1, `${esc(nome)}<small>${num(v)}%</small>`, k == i ? 'sel' : k < i ? 'passou' : 'fraco', `aria-pressed="${k == i}"`)).join('')}</div><p>${diz}</p><p class="nota">A tabela é a da temporada 1. A ordem é só entre jogadores da sua classe.</p>${pvp ? bt('areBuild', pvp.id, 'Abrir a minha build de PvP', 'mini', `title="Põe o preset ${esc(pvp.nome)} em uso e abre as Skills"`) : ''}</section>`;
}
function telaArena() {
  const l = modosAre(), {max, feito} = totalAre(l);
  return `${altoSem('Arena', 'Quantas partidas ainda pagam nesta semana', num(max), 'Abyss Points por semana, no máximo')}${avisoSem('season', 'as missões desta página', 'As partidas e as vitórias pagas você marca.')}
    <section class="painel"><h2>O que jogar agora</h2><p>${jogarAre(l)}</p>${barraSem('Abyss Points que você já fez', feito, max, null, 'var(--ouro)')}<p class="nota">Venceu? Toque só no + de vitória. Ele já conta a partida${leituraSem().L['steady-efforts'] ? '. As missões vêm do jogo' : ' e a missão da semana'}.</p></section>
    <div class="tres-sem">${l.map(cartaoAre).join('')}</div>
    <div class="duas-sem iguais">${missoesTelaAre()}${grauAre()}</div>${fontesSem('arena')}`;
}
function resumoArena() {
  const l = modosAre(), {max, feito} = totalAre(l), partidas = soma(l.map(m => m.faltaP)), bf = l.find(m => m.hora), missoes = missoesAre().filter(m => m.periodo == 'semana' && quanto(m.id) < m.vezes), missaoBf = missoes.some(m => /Battlefield/.test(m.faz));
  const diz = partidas ? `falta${partidas > 1 ? 'm' : ''} ${partidas} partida${partidas > 1 ? 's' : ''}` : feito < max ? 'faltam vitórias' : missoes.length ? 'faltam missões' : 'tudo feito';
  const noBf = bf && bf.faltaP ? `Falta${bf.faltaP > 1 ? 'm' : ''} ${bf.faltaP} partida${bf.faltaP > 1 ? 's que dão' : ' que dá'} Abyss Points` : missaoBf ? 'Falta a missão da semana' : '';
  return {parte: parteDe(feito, max), diz, primeiro: noBf ? [['arena', noBf]] : []};
}
/* o que os contadores já somam para as missões da semana */
const contamAre = () => { const l = modosAre(), de = (k, campo) => soma(l.filter(m => (m.k == 'battlefield') == k).map(m => m[campo])); return [['steady-efforts', de(false, 'n')], ['me-beyond-myself', de(false, 'g')], ['daevas-book', de(true, 'n')]] };
const ACOES_ARE = {
  areSoma: valor => {
    const [id, tipo, d] = valor.split('|'), m = modosAre().find(x => x.id == id), lim = tipo == 'v' ? m.v : m.p, antes = contamAre();
    anotar(lim.id, Math.max(0, Math.min(lim.valor, quanto(lim.id) + +d)));
    if (tipo == 'v' && +d > 0 && m.faltaP) anotar(m.p.id, m.n + 1);
    // quem marcou a missão à mão, com mais do que o contador diz, não perde a marca
    // e a contagem do jogo já inclui as partidas de antes: ela só sobe quando os contadores passam dela
    contamAre().forEach(([x, n], i) => { if (n == antes[i][1]) return; const max = SEMANA.season.missoes.find(y => y.id == x).vezes, tem = quanto(x), era = Math.min(max, antes[i][1]), piso = (leituraSem().L[x] || {n: 0}).n; if (tem <= era || n > tem) anotar(x, Math.min(max, Math.max(n, piso))) });
  },
  areGrau: k => anotar('grau-arena', quanto('grau-arena') == +k ? 0 : +k, 'temporada'),
  areBuild: id => { ACOES_PRESETS.preUsa(id); irPara('Skills') },
};
