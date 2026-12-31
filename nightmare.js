/* Nightmare: tentativas guardadas, até que nível cada chefe foi vencido, as missões da semana e o que comprar com os fragmentos */
const LOJA_NIG = [['daevanion-crystal', 'cristal', '#5cc3ff'], ['stigma-shard', 'estigma', '#5cc3ff'], ['nightmare-wings', 'asa', '#ecc987'], ['conqueror-wings', 'asa', '#ecc987']];
const missoesNig = periodo => SEMANA.season.missoes.filter(m => m.onde == 'nightmare' && m.periodo == periodo);
const curtoNig = nome => nome.match(/Poison Blood$|.*(Apparition|Illusion)$|\S+$/)[0];
/* nos primeiros chefes dá para ir direto ao 10; nos outros, a missão pede do 1 ao 10 */
function chefesNig() {
  return missoesNig('temporada').map(m => {
    const feita = !!quanto(m.id), n = feita ? 10 : Math.min(10, quanto('nivel-' + m.id)), emOrdem = m.faz.includes('do nível 1');
    return {...m, feita, n, emOrdem, rapido: m.faz.includes('até 1 minuto'), falta: feita ? 0 : n >= 10 ? 1 : emOrdem ? 11 - n : 2};
  });
}

function cartaoNig(c) {
  const tracos = Array.from({length: 10}, (_, i) => bt('nigNivel', `${c.id}|${i + 1}`, '', i < c.n ? i == 9 && c.feita ? 'o' : 's' : '', `aria-label="${esc(c.nome)}: nível ${i + 1}" aria-pressed="${i < c.n}"`)).join('');
  const falta = !c.feita && c.n >= 10 ? c.rapido ? 'Falta o 10 em até 1 minuto' : 'Falta vencer o 10 outra vez' : '', acao = c.feita ? 'Desmarcar' : 'Marcar feita';
  return `<li class="nig-chefe ${c.feita ? 'nig-feito' : ''}"><b title="${esc(c.nome)}">${esc(curtoNig(c.nome))}</b><small>${c.feita ? 'Feito' : c.n ? 'nível ' + c.n : ''}</small><div class="nig-tracos">${tracos}</div>${falta ? `<p>${falta}</p>` : ''}<span>${num(c.paga)} Oath Coins</span>${bt('nigFeita', c.id, acao, 'mini fraco', `aria-label="${acao}: ${esc(c.nome)}"`)}</li>`;
}
function passoNig(chefes) {
  if (chefes.every(c => !c.n)) return 'Marque nos tracinhos até que nível você venceu. Depois a página diz qual chefe tentar.';
  const abertos = chefes.filter(c => !c.feita), rende = c => c.paga / c.falta;
  if (!abertos.length) return `Você fechou as missões dos ${chefes.length} chefes.`;
  /* primeiro os já começados; sem nenhum, o próximo da lista, que vai do mais fácil ao mais difícil */
  const c = abertos.filter(x => x.n).sort((a, b) => rende(b) - rende(a))[0] || abertos[0];
  const nivel = c.n >= 10 ? 10 : c.emOrdem ? c.n + 1 : 10, como = c.n >= 10 ? c.rapido ? ' em até 1 minuto' : ' outra vez' : '';
  return `Vença o nível ${nivel} de <b>${esc(c.nome)}</b>${como}. ${c.falta > 1 ? `Faltam ${c.falta} vitórias` : 'Só falta isso'} para ganhar ${num(c.paga)} Oath Coins.`;
}
/* o número marcado vale no dia da marca; depois o jogo soma as de cada dia. O dia dele vira às 07:00 UTC. null: nunca foi marcado */
const hojeNig = () => Math.floor((Date.now() - 7 * 36e5) / DIA);
function tentativasNig() {
  const de = quanto('nightmare-dia'); if (!de) return null;
  return Math.min(limiteSem('nightmare', 'nightmare-tentativas-banco').valor, quanto('nightmare-guardadas') + limiteSem('nightmare', 'nightmare-tentativas-dia').valor * Math.max(0, hojeNig() - de));
}
function guardaNig(n) { anotar('nightmare-guardadas', Math.max(0, Math.min(limiteSem('nightmare', 'nightmare-tentativas-banco').valor, n)), 'sempre'); anotar('nightmare-dia', hojeNig(), 'sempre') }
function guardadasNig() {
  const max = limiteSem('nightmare', 'nightmare-tentativas-banco').valor, dia = limiteSem('nightmare', 'nightmare-tentativas-dia').valor, n = tentativasNig(), sabe = n != null, perde = sabe ? n + dia - max : 0;
  const passo = (d, t, rot) => bt('nigGuardadas', d, t, 'mini fraco', `aria-label="${rot}" ${sabe && (d < 0 ? n <= 0 : n >= max) ? 'disabled' : ''}`);
  const aviso = !sabe ? 'escreva quantas você tem' : n >= max ? `Cheio: as ${dia} de amanhã se perdem` : perde > 0 ? `Quase cheio: ${perde} de amanhã se perde` : `Ganha ${dia} por dia`;
  return altoSem('Nightmare', 'Chefes solo. Só a vitória gasta tentativa: perder não gasta.', `<span class="nig-guardadas">${passo(-1, '−', 'Tirar uma tentativa')}<span><input id="sem-nightmare-guardadas" data-tenho="nightmare-guardadas" data-periodo="sempre" inputmode="numeric" autocomplete="off" maxlength="3" aria-label="Tentativas guardadas" placeholder="${sabe ? 0 : '?'}" value="${n || ''}"> de ${max}</span>${passo(1, '+', 'Somar uma tentativa')}</span>`, `tentativas guardadas<br><span class="${perde > 0 ? 'falta' : ''}">${aviso}</span>`);
}
function semanaNig() {
  return `<div class="painel"><h2>Nesta semana</h2>${marcas(missoesNig('semana').map(missaoSem))}<p class="nota">Os números à direita são Oath Coins. A vitória em até 1 minuto já marca as de 2 e de 3 minutos.</p></div>`;
}
function lojaNig() {
  const tem = asasSem(), temEstigmas = D.skills.filter(s => s.c == 'Dp'), no20 = temEstigmas.filter(s => s.v >= 20).length;
  const itens = LOJA_NIG.flatMap(([id, desenho, cor]) => {
    const x = SEMANA.nightmare.loja.find(y => y.id == id); if (!x) return [];
    let diz = '', fora = false;
    if (id == 'daevanion-crystal') diz = 'É o mais barato, e o ponto que ele abre fica para sempre';
    else if (id == 'stigma-shard') { fora = no20 >= ESTIGMAS; diz = fora ? `Os seus ${ESTIGMAS} estigmas já estão no nível 20` : temEstigmas.length ? `Você tem ${Math.min(no20, ESTIGMAS)} de ${ESTIGMAS} estigmas no nível 20` : 'Para levar os estigmas ao nível 20' }
    else { fora = !!tem && tem.includes(x.nome); diz = fora ? 'Essa asa já é sua' : tem ? 'Falta na sua coleção de asas' : 'O site não sabe se você já tem essa asa' }
    return [{id, desenho, cor, nome: x.nome, asa: desenho == 'asa', valor: x.precos[0], limite: x.limite ? x.limite == 1 ? '1 vez' : 'até ' + num(x.limite) : '', preco: num(x.precos[0]), diz: (fora ? etiqueta('Já tem') + ' ' : '') + esc(diz), max: x.limite, fora}];
  }).sort((a, b) => a.fora - b.fora);
  return `<div class="painel"><h2>O que comprar com os fragmentos</h2>${tenho('fragmentos', 'Seus Phantasmal Fragments', contaNig(itens))}${compras(itens)}${avisoLojaNig()}</div>`;
}
function contaNig(itens) {
  const f = quanto('fragmentos'); if (!f) return 'Escreva quantos você tem para ver o que dá para comprar.';
  const faltam = itens.filter(x => !x.fora), da = faltam.filter(x => !x.asa).map(x => [Math.min(x.max || Infinity, Math.floor(f / x.valor)), x.nome]).filter(([n]) => n);
  const asas = faltam.filter(x => x.asa).map(x => f >= x.valor ? `Já dá para comprar ${esc(x.nome)}.` : `Faltam ${num(x.valor - f)} para ${esc(x.nome)}.`);
  return [da.length ? `Dá para comprar ${da.map(([n, nome]) => `${num(n)} ${esc(nome)}`).join(' ou ')}.` : '', ...asas].filter(Boolean).join(' ');
}
function avisoLojaNig() {
  const x = SEMANA.nightmare.loja.find(y => y.id == 'stigma-shard');
  return `<p class="nota">Os preços são de antes da temporada 2 e os guias não concordam no limite do Stigma Shard (35 ou ${num(x.limite)}): confira na loja do jogo.</p>`;
}

function telaNightmare() {
  const chefes = chefesNig();
  return `<section>${guardadasNig()}${avisoSem('season', 'os níveis e as missões', 'As tentativas e os fragmentos você escreve.')}
  <div class="painel nig-passo"><h2>Próximo passo</h2><p>${passoNig(chefes)}</p></div>
  <div class="painel"><h2>Os ${chefes.length} chefes das missões da temporada</h2><ul class="nig-chefes">${chefes.map(cartaoNig).join('')}<li class="nig-legenda"><small><span class="nig-azul">■</span> nível vencido &nbsp; <span class="nig-ouro">■</span> missão feita</small><small>Toque no nível que você já venceu. Toque nele outra vez para tirar.</small></li></ul></div>
  <div class="duas-sem">${semanaNig()}${lojaNig()}</div>${fontesSem('nightmare')}</section>`;
}
function resumoNightmare() {
  const l = missoesNig('semana'), falta = l.filter(m => quanto(m.id) < m.vezes).length;
  return {parte: l.reduce((s, m) => s + parteDe(quanto(m.id), m.vezes), 0) / (l.length || 1), diz: falta ? falta > 1 ? `faltam ${falta} missões` : 'falta 1 missão' : 'semana feita', primeiro: []};
}
const ACOES_NIG = {
  nigGuardadas: d => guardaNig((tentativasNig() || 0) + +d),
  nigNivel: v => { const [id, t] = v.split('|'), atual = quanto(id) ? 10 : quanto('nivel-' + id), n = +t == atual ? atual - 1 : +t; anotar('nivel-' + id, n, 'sempre'); if (n < 10) anotar(id, 0, 'temporada') },
  /* desmarcar devolve o nível que estava antes de marcar, ou o que o jogo contou */
  nigFeita: id => { const nivel = 'nivel-' + id, antes = 'antes-' + id; if (quanto(id)) { anotar(id, 0, 'temporada'); return anotar(nivel, quanto(antes) || (leituraSem().L[nivel] || {n: 0}).n, 'sempre') } anotar(antes, quanto(nivel), 'sempre'); anotar(id, 1, 'temporada'); anotar(nivel, 10, 'sempre') },
};
/* quem escreve o número também marca o dia dele, para a conta somar daqui em diante */
document.addEventListener('change', e => { if ((e.target.dataset || {}).tenho == 'nightmare-guardadas') guardaNig(lerQuanto(e.target.value)) });
