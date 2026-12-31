/* A semana do jogo: o que a pessoa já fez e as peças que Season, Abismo, Arena, Nightmare e Growth usam juntas.
   A mesma marca vale em todas as páginas, porque o id é o mesmo. Cada uma guarda até quando vale e some sozinha quando o dia, a semana ou a temporada vira.
   O que o Aion2Dps leu do jogo entra no lugar da marca, e entre os dois vale o mais novo */
let SEMANA = {};
const COR_SEM = {Season: '#ecc987', Abismo: '#a68bff', Arena: '#ff8f8f', Nightmare: '#cf6bff', Growth: '#3cc8a0'};
const acabouSem = (agora = Date.now()) => agora >= Date.parse(SEMANA.season.fim);
/* 0: não zera. Com a temporada acabada e a nova ainda sem números, a marca dela dura um mês */
const viraEm = (periodo, agora = Date.now()) => VIRADAS[periodo] ? proximaVez(VIRADAS[periodo], agora).t : periodo == 'temporada' ? acabouSem(agora) ? agora + 30 * DIA : Date.parse(SEMANA.season.fim) : 0;
/* as entradas que o jogo conta por servidor valem para todos os personagens que a pessoa tem lá; o resto é de cada um */
const porServidor = id => (SEMANA.doServidor ||= new Set(['abismo', 'arena', 'nightmare', 'growth'].flatMap(p => (SEMANA[p].limites || []).filter(x => x.por == 'servidor').map(x => x.id)))).has(id);
const gavetaSem = id => porServidor(id) ? ['semanaServidor', `${perfil.r}:${perfil.s}:${id}`] : ['semana', id];
/* só o que ainda vale e está inteiro: [até quando, quantos, a hora da marca] */
const marcasDe = (g, agora = Date.now()) => Object.fromEntries(Object.entries(ler(g, null) || {}).filter(([, v]) => Array.isArray(v) && v[1] >= 0 && Number.isFinite(v[1]) && (!v[0] || v[0] > agora)));
/* a marca feita depois da leitura vale mais que ela: a pessoa sabe de algo que o jogo ainda não contou */
const doJogoSem = (id, marca) => { const j = leituraSem().L[id]; return j && !(marca && marca[2] > j.t) ? j : null };
const quanto = id => { const [g, k] = gavetaSem(id), m = marcasDe(g)[k], j = doJogoSem(id, m); return j ? j.n : m ? m[1] : 0 };
function anotar(id, n, periodo = 'semana') {
  const agora = Date.now(), [g, k] = gavetaSem(id), l = marcasDe(g, agora); delete l[k];
  /* o zero só fica guardado quando corrige o que veio do jogo */
  if (n > 0 || leituraSem().L[id]) l[k] = [viraEm(periodo, agora), n, agora]; gravar(g, l);
}

/* ---------- o que o jogo já conta ---------- */
/* os códigos do jogo. Os cubos e a hora grátis do Abismo são o que ainda resta */
const MOEDAS_SEM = {'oath-coins': 930100029, 'abyss-points': 930100003}, CUBOS_SEM = 60000009, ODYLE_SEM = 60000001, ABISMO_SEM = 3;
let lidoSem = {};
/* L: {id: {n: quantas vezes, t: a hora da leitura, fez: o quanto anda uma missão começada}}. O da semana só entra se foi lido depois da virada */
function leituraSem(agora = Date.now()) {
  const r = !visita() && medidor.r && medidor.r.semana || null; if (lidoSem.r === r && lidoSem.de === SEMANA && agora < lidoSem.ate) return lidoSem;
  const vira = viraEm('semana', agora), virou = vira - 7 * DIA, fim = Date.parse(SEMANA.season.fim), acabou = agora >= fim, L = {}, parte = k => r && r[k] ? {t: Date.parse(r[k].quando), v: r[k].v} : null;
  const S = parte('season'), M = parte('currencies'), E = parte('entries'), daSemana = E && E.t >= virou ? E : null;
  if (S && !acabou) for (const m of SEMANA.season.missoes) if (S.v[m.cod] && (m.periodo != 'semana' || S.t >= virou)) {
    /* com o jogo aberto na virada, a missão que não mudou ainda chega com o número da semana passada */
    const atual = cod => { const [v, em] = S.v[cod] || [0]; return m.periodo == 'semana' && Date.parse(em) < virou ? 0 : v }, v = atual(m.cod);
    L[m.id] = {t: S.t, ...contaSem(m, v, m.conta ? atual(m.conta) : 0)};
    /* nos chefes de Nightmare o jogo conta os níveis do 1 ao 10 e, por último, o 10 no tempo; nos mais fáceis, só o 10 duas vezes */
    if (m.onde == 'nightmare' && m.periodo == 'temporada' && (v || m.alvo > 2)) L['nivel-' + m.id] = {t: S.t, n: m.alvo > 2 ? Math.min(10, v) : 10};
  }
  if (M) for (const [id, cod] of Object.entries(MOEDAS_SEM)) if (cod in M.v && !(acabou && id == 'oath-coins')) L[id] = {t: M.t, n: M.v[cod]};
  /* os cubos somam os personagens do servidor: vale a leitura mais nova entre eles */
  const C = parte('servidor'), cubos = C && C.t >= virou && C.v[CUBOS_SEM], max = limiteSem('growth', 'conquest-transcendence-cubos'); if (cubos && max) L[max.id] = {t: C.t, n: Math.max(0, max.valor - cubos[1])};
  const livre = daSemana && daSemana.v[ABISMO_SEM], odyle = E && E.v[ODYLE_SEM];
  return lidoSem = {r, de: SEMANA, ate: acabou ? vira : Math.min(vira, fim), L, quando: {season: S && !acabou ? S.t : 0, entries: E ? E.t : 0}, virou, livre: livre && {t: E.t, ms: livre[0] || 0}, odyle: odyle && {t: E.t, base: odyle[1] || 0, extra: odyle[2] || 0}};
}
/* o jogo conta em minutos, monstros ou etapas; o site, em vezes. conta: nas Arcanas, as extrações ficam num contador à parte, e só a transmutação fecha a missão */
function contaSem(m, v, conta) {
  const feita = v >= m.alvo, q = m.quantidade > 1 ? m.quantidade : m.alvo, k = Math.floor(v * q / m.alvo);
  if (m.conta) return {n: feita ? m.vezes : Math.min(m.vezes - 1, v ? m.vezes : conta), fez: v && !feita ? 'Falta só a transmutação' : ''};
  return {n: feita ? m.vezes : m.vezes > 1 ? Math.floor(v * m.vezes / m.alvo) : 0, fez: !feita && k && q > m.vezes ? `Fez ${num(k)} de ${num(q)}${m.un ? ' ' + m.un : ''}` : ''};
}
/* o aviso de cada página: o que já vem do jogo e o que ainda é com a pessoa. parte: a leitura de que a página depende */
function avisoSem(parte, vem, resto) {
  const J = leituraSem(), t = J.quando[parte]; if (!t) return '';
  return t < J.virou ? '<p class="aviso-jogo aviso-sem"><span>A semana virou depois da última leitura. <small>Entre no jogo com o Aion2Dps aberto para o Illume marcar sozinho.</small></span></p>'
    : `<p class="aviso-jogo igual aviso-sem"><span><b>✔ Direto do jogo</b> <small>em ${hora(t)}: ${vem}. ${resto}</small></span></p>`;
}
/* "6 dias e 13 h", para os prazos. No último dia, as horas e os minutos */
function prazo(t, agora = Date.now()) {
  const h = Math.max(0, Math.ceil((t - agora) / 36e5)), d = Math.floor(h / 24), r = h % 24;
  return d > 13 ? `${d} dias` : d ? `${d} dia${d > 1 ? 's' : ''}${r ? ` e ${r} h` : ''}` : emQuanto(Math.max(0, t - agora));
}
const parteDe = (n, max) => max ? Math.min(1, n / max) : 0;
/* as asas que a pessoa tem, pelo jogo; null quando não se sabe */
const asasSem = () => !visita() && medidor.r && medidor.r.asas || null;
const limiteSem = (pagina, id) => (SEMANA[pagina].limites || []).find(x => x.id == id);
/* quanto uma missão ainda paga: as que pagam por etapa já deram uma parte */
const faltaSem = m => { const n = quanto(m.id); return n >= m.vezes ? 0 : m.paga - soma((m.etapas || []).filter(([q]) => n >= q).map(([, v]) => v)) };
/* "200.000", "200k", "1,5 mil", "1kk" e "2 milhões" */
function lerQuanto(texto) {
  const m = /^\s*([\d.,]+)\s*(kk|k|milh[aã]o|milh[oõ]es|mil|mi|m)(?![a-zà-ú])/i.exec(texto), n = m ? parseFloat(m[1].replace(',', '.')) * (/^(k|mil)$/i.test(m[2]) ? 1e3 : 1e6) : +texto.replace(/\D/g, '');
  return Math.min(1e9, Math.round(n) || 0);
}

/* ---------- peças de tela ---------- */
const DESENHO_SEM = {estigma: 'M12 2l7 6-7 14L5 8zM5 8h14M12 2v20', pedra: 'M7 4h10l4 6-9 11L3 10zM3 10h18M9 10l3 11 3-11', cristal: 'M12 2l4 7-4 13-4-13zM4 9h4M16 9h4M5 17l4-3M19 17l-4-3', teo: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7l4 5-4 5-4-5z', rolo: 'M6 4h11v13a3 3 0 003 3H9a3 3 0 01-3-3zM9 9h5M9 13h5',
  asa: 'M3 5c7 0 10 4 11 14M3 5c0 7 3 11 11 14M14 19c0-5 2-10 7-13-1 6-3 10-7 13', roupa: 'M8 3l4 2 4-2 5 4-3 4v10H6V11L3 7z', livro: 'M4 5c4-1 6 0 8 2 2-2 4-3 8-2v14c-4-1-6 0-8 2-2-2-4-3-8-2zM12 7v14', runa: 'M12 2l8 5v10l-8 5-8-5V7zM12 7v10M8 10l4-3 4 3', carta: 'M6 3h12v18H6zM12 8l3 4-3 4-3-4z', moeda: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 8v8M9 10h6', bau: 'M4 10h16v9H4zM4 10l2-5h12l2 5M12 10v4'};
const figuraSem = (d, cor = '#5cc3ff') => `<span class="fig-sem" style="--k:${cor}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${DESENHO_SEM[d] || DESENHO_SEM.bau}"/></svg></span>`;
const etiqueta = (texto, cor = '#5fd79a') => `<span class="etq" style="--k:${cor}">${texto}</span>`;
/* o alto da página: o nome, para que serve e, à direita, o número que manda na decisão */
const altoSem = (titulo, diz, grande, pequeno) => `<div class="alto-sem"><div><h1>${titulo}</h1><p>${diz}</p></div>${grande ? `<div class="alto-num"><b>${grande}</b><small>${pequeno}</small></div>` : ''}</div>`;
/* uma tarefa para marcar. max é quantas vezes: com 1 é uma caixinha; com mais, tem menos e mais, e clicar no nome completa ou zera. vale é o que ela paga, já em texto */
function marca({id, nome, diz = '', max = 1, vale = '', periodo = 'semana'}) {
  const n = Math.min(max, quanto(id)), feita = n >= max, passo = (d, t, rot) => bt('semPasso', `${id}|${max}|${periodo}|${d}`, t, 'mini fraco', `aria-label="${rot}: ${esc(nome)}" ${d < 0 ? n ? '' : 'disabled' : feita ? 'disabled' : ''}`);
  return `<li class="${feita ? 'feita' : ''}">${bt('semMarca', `${id}|${max}|${periodo}`, `<i class="cx" aria-hidden="true"></i><span>${esc(nome)}${diz ? `<small>${esc(diz)}</small>` : ''}</span>`, 'marca', `role="checkbox" aria-checked="${feita ? 'true' : n ? 'mixed' : 'false'}"`)}${max > 1 ? `<span class="passos">${passo(-1, '−', 'Tirar uma')}<b>${num(n)} de ${num(max)}</b>${passo(1, '+', 'Somar uma')}</span>` : ''}${vale ? `<b class="vale">${vale}</b>` : ''}</li>`;
}
/* uma missão da Season, igual em toda página onde ela aparece. Quem vence mais rápido já cumpre os prazos maiores */
const fezSem = id => { const [g, k] = gavetaSem(id), j = doJogoSem(id, marcasDe(g)[k]); return j && j.fez || '' };
const missaoSem = m => ({id: m.id, nome: m.nome, diz: [m.faz, fezSem(m.id)].filter(Boolean).join('. '), max: m.vezes, vale: num(m.paga), periodo: m.periodo});
const JUNTO_SEM = {'eternal-rest': ['nightmare-buster', '3-minutes-of-nightmare'], 'nightmare-buster': ['3-minutes-of-nightmare']};
const marcas = l => `<ul class="marcas">${l.map(marca).join('')}</ul>`;
/* a lista de compras, na ordem: {desenho, cor, nome, diz, preco, limite, id}. Com id e max, dá para contar o que já comprou */
const compras = l => `<ol class="compras">${l.map((x, i) => `<li class="${x.fora ? 'fora' : ''}"><em>${i + 1}</em>${figuraSem(x.desenho, x.cor)}<div><b>${esc(x.nome)}</b><small>${x.diz}</small></div><div class="preco"><b>${x.preco}</b><small>${x.limite || ''}</small></div></li>`).join('')}</ol>`;
const barraSem = (nome, n, max, diz, cor = '') => `<div class="barra-sem"><p><span>${esc(nome)}</span><b>${diz ?? `${num(n)} de ${num(max)}`}</b></p><div class="barra" ${cor ? `style="--b:${cor}"` : ''}><i style="width:${100 * parteDe(n, max)}%"></i></div></div>`;
/* quanto a pessoa tem de uma moeda, escrito por ela */
const tenho = (id, rotulo, depois = '', periodo = 'sempre') => `<div class="tenho"><label for="sem-${id}">${rotulo}</label><input id="sem-${id}" data-tenho="${id}" data-periodo="${periodo}" inputmode="numeric" autocomplete="off" placeholder="0" value="${quanto(id) ? num(quanto(id)) : ''}">${depois ? `<span>${depois}</span>` : ''}</div>`;
/* um evento do relógio do jogo, com a próxima hora dele aqui */
function eventoSem(id, nome = '', diz = '') {
  const e = EVENTOS.find(x => x.id == id), agora = Date.now(), {t, fecha} = proximaVez(e, agora);
  return `<li>${figuraEvento(e)}<div><b>${esc(nome || e.nome)}</b>${diz ? `<small>${esc(diz)}</small>` : ''}</div><b class="${fecha ? 'bom' : ''}">${fecha ? 'agora, ' + ateHora(fecha, agora) : horaLocal(t, agora)}</b></li>`;
}
const eventosSem = l => `<ul class="eventos-sem">${l.map(x => eventoSem(...[].concat(x))).join('')}</ul>`;
const viraSem = () => `quarta, às ${new Date(viraEm('semana')).toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'})}`;
/* de onde vêm os números, e os que só um guia diz */
const fontesSem = parte => `<details class="nota fontes-sem"><summary>De onde vêm os números</summary><p>De guias de jogadores, lidos em ${dia(SEMANA.lido)}. A NC não publica estes valores, e eles podem mudar numa atualização.</p>${(SEMANA[parte].fontes || []).map(f => `<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.nome)}</a>`).join(' · ')}</details>`;

/* ---------- Sua semana, no Início ---------- */
/* cada página conta como está em resumo<Página>(): {parte, diz, primeiro: [[evento, o que falta nele]]} */
const RESUMOS = {Season: () => resumoSeason(), Abismo: () => resumoAbismo(), Arena: () => resumoArena(), Nightmare: () => resumoNightmare(), Growth: () => resumoGrowth()};
const resumosSem = () => Object.entries(RESUMOS).flatMap(([t, f]) => { try { return [{t, ...f()}] } catch (e) { console.error('semana', t, e); return [] } });
const anelSem = ({t, parte, diz}) => bt('aba', t, `<span class="roda-sem" style="--c:${COR_SEM[t]};--p:${parte.toFixed(3)}"><b>${Math.round(100 * parte)}%</b></span><b>${NOME_ABA[t] || t}</b><small>${esc(diz)}</small>`, 'fraco', `aria-label="${NOME_ABA[t] || t}: ${Math.round(100 * parte)}% da semana, ${esc(diz)}. Abrir"`);
function telaSemana() {
  if (!abasVisiveis().includes('Season')) return '';
  const l = resumosSem(), agora = Date.now(), vistos = new Set(), primeiro = l.flatMap(x => x.primeiro || []).filter(([id]) => !vistos.has(id) && vistos.add(id)).map(([id, diz]) => { const v = proximaVez(EVENTOS.find(e => e.id == id), agora); return {id, diz, t: v.fecha ? 0 : v.t} }).sort((a, b) => a.t - b.t).slice(0, 3);
  return `<section class="painel sua-semana"><div class="titulo"><div><h2>Sua semana</h2><small>${leituraSem().quando.season >= leituraSem().virou ? `As missões vêm do jogo, lidas em ${hora(leituraSem().quando.season)}. O resto você marca nas páginas.` : 'Marque nas páginas o que você já fez.'} Zera sozinho na ${viraSem()}.</small></div><small>faltam <b>${prazo(viraEm('semana'))}</b></small></div><div class="aneis">${l.map(anelSem).join('')}</div>${primeiro.length ? `<h4>Faça primeiro</h4>${eventosSem(primeiro.map(x => [x.id, '', x.diz]))}` : ''}</section>`;
}
const ACOES_SEM = {
  semMarca: v => { const [id, max, periodo] = v.split('|'); const feita = quanto(id) >= +max; anotar(id, feita ? 0 : +max, periodo); (JUNTO_SEM[id] || []).forEach(x => anotar(x, feita ? 0 : 1, periodo)) },
  semPasso: v => { const [id, max, periodo, d] = v.split('|'); anotar(id, Math.max(0, Math.min(+max, quanto(id) + +d)), periodo) },
};
/* o campo muda quando a pessoa sai dele. Se saiu apertando um botão, a página só é refeita depois do clique, senão ele se perderia. No toque, o dedo já saiu quando o campo muda, e o clique vem logo atrás */
let apertado = false; for (const [ev, v] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false]]) document.addEventListener(ev, () => { apertado = v }, true);
document.addEventListener('change', e => {
  const {tenho: id, periodo} = e.target.dataset || {}; if (!id) return; anotar(id, lerQuanto(e.target.value), periodo);
  const refaz = () => { desenhar(); const i = $('sem-' + id); if (i) i.value = quanto(id) ? num(quanto(id)) : '' };
  if (apertado) document.addEventListener('pointerup', () => setTimeout(refaz), {once: true}); else setTimeout(refaz);
});
/* a página aberta na hora da virada se refaz, para nada continuar marcado */
let viradaSem = 0;
function virarSem() { const agora = Date.now(); if (!viradaSem) viradaSem = viraEm('dia', agora); else if (agora >= viradaSem) { viradaSem = 0; if (SEMANA.season && D) desenhar() } }
