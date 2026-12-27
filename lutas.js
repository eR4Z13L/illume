/* página Lutas: o que o medidor gravou, chefe por chefe. O que pesa é comparar com quem estava na mesma luta: há chefe em que ninguém consegue bater o tempo todo.
   Conferido em 124 lutas (27/12/2026): de uma luta para outra no mesmo chefe, o tempo parado explica perto de 80% da mudança no DPS, e cada morte custa perto de 6%, quase tudo por ficar parado */
'use strict';
let lutas = {de: '', l: null, falta: 0, vez: 0, lendo: false, erro: ''};
const PERIODOS = [[7, '7 dias'], [30, '30 dias'], [0, 'Tudo']], ORDENS_LUTA = {ganho: ['Onde dá para ganhar', 'primeiro os chefes em que você para mais do que o grupo'], recente: ['Mais recentes', 'primeiro os chefes que você enfrentou por último']}, FIM_LUTA = {Kill: 'venceu', Wipe: 'perdeu', Timeout: 'não acabou', ZoneChange: 'saiu'};
const PARA_MAIS = .03, POUCAS = 3; // diferença de tempo parado que já conta, e quantas lutas um chefe precisa ter para a conta de ganho
const temLutas = () => !visita() && !coreano() && ler('temLutas', false);

/* o programa lê as lutas novas aos poucos: a primeira vez leva alguns segundos, e a página pede de novo até acabar */
async function pedirLutas() {
  if (!D || !temLutas() || lutas.lendo) return;
  const de = perfil.c, vez = medidor.vez; if (lutas.de == de && lutas.vez == vez) return;
  if (lutas.de != de) lutas = {de, l: null, falta: 0, vez, lendo: true, erro: ''}; else Object.assign(lutas, {vez, lendo: true});
  const minha = lutas;
  try {
    do { const r = await json('api/lutas', {n: D.perfil.nome, classe: classe()}); if (lutas != minha) return; Object.assign(minha, {l: r ? r.lutas : [], falta: r ? r.falta : 0, erro: ''}); if (aba == 'Lutas') desenhar() } while (minha.falta);
  } catch (e) { minha.erro = e.message; minha.falta = 0 }
  minha.lendo = false; if (aba == 'Lutas') desenhar();
}

const mediaDe = l => { const v = l.filter(x => x != null); return v.length ? soma(v) / v.length : null };
const meioDe = l => { const v = [...l].sort((a, b) => a - b), m = v.length >> 1; return !v.length ? null : v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2 };
const emParte = x => x == null ? '—' : Math.round(100 * x) + '%', umaCasa = x => x == null ? '—' : x.toLocaleString('pt-BR', {minimumFractionDigits: 1, maximumFractionDigits: 1});
/* os números de um conjunto de lutas; parado e mortes do grupo vêm só das lutas em que havia grupo */
function contaLutas(l) {
  const g = l.filter(x => x.gParado != null && x.parado != null), eu = mediaDe(g.map(x => x.parado)), deles = mediaDe(g.map(x => x.gParado)), mais = eu != null && eu - deles >= PARA_MAIS;
  return {l, n: l.length, venceu: l.filter(x => x.fim == 'Kill').length, dps: meioDe(l.map(x => x.dps)), melhor: l.reduce((a, b) => b.dps > a.dps ? b : a), parado: g.length ? eu : mediaDe(l.map(x => x.parado)), gParado: deles, mais, costas: mediaDe(l.map(x => x.costas)), mortes: mediaDe(l.map(x => x.mortes)), gMortes: mediaDe(l.map(x => x.gMortes)),
    ganho: mais && g.length >= POUCAS ? 100 * ((1 - deles) / (1 - eu) - 1) : 0};
}
function porChefe(l) {
  const G = {}; for (const x of l) (G[x.nome + x.mapa] ??= []).push(x); // cada nível do Nightmare tem outro número, mas é o mesmo chefe
  return Object.values(G).map(l => ({...contaLutas(l), nome: l[0].nome, lugar: [l[0].lugar, l[0].nivel].filter(Boolean).join(' · '), t: l[0].t}));
}

/* uma coluna por luta, da mais velha para a mais nova */
function colunasDps(l) {
  const v = l.slice(0, 14).reverse(), topo = Math.max(...v.map(x => x.dps)), A = 30, L = 7, dica = x => `${hora(x.t)}: ${mil(x.dps)} de DPS, ${FIM_LUTA[x.fim] || x.fim}, parado ${emParte(x.parado)}, ${x.mortes} morte${x.mortes == 1 ? '' : 's'}`;
  return `<svg class="colunas-dps" style="width:${v.length * (L + 2) - 2}px;height:${A}px" role="img" aria-label="DPS das últimas ${v.length} lutas, da mais antiga para a mais nova: ${v.map(x => mil(x.dps)).join(', ')}">${v.map((x, i) => { const h = Math.max(3, A * x.dps / topo), y = A - h; return `<g><title>${esc(dica(x))}</title><rect class="lt-alvo" x="${i * (L + 2) - 1}" y="0" width="${L + 2}" height="${A}"/><path d="M${i * (L + 2)} ${A}V${(y + 2.5).toFixed(1)}q0-2.500 2.500-2.500h2q2.500 0 2.500 2.500V${A}z"/></g>` }).join('')}</svg>`;
}
const medidorParado = (eu, g, mais) => `<div class="lt-parado ${mais ? 'acima' : ''}" role="img" aria-label="Você ${emParte(eu)}${g == null ? '' : `, grupo ${emParte(g)}`}"><i style="width:${(100 * (eu || 0)).toFixed(1)}%"></i>${g == null ? '' : `<u style="left:${(100 * g).toFixed(1)}%"></u>`}</div>`;
/* o que dizer deste chefe, do que mais pesa para o que menos pesa */
function recadosLuta(c, normal) {
  const r = [], sem = c.l.filter(x => !x.mortes), com = c.l.filter(x => x.mortes), a = meioDe(sem.map(x => x.dps)), b = meioDe(com.map(x => x.dps)), m = c.melhor;
  if (c.gParado == null) r.push('Você luta sozinho aqui, então não há com quem comparar o tempo parado.');
  else if (c.mais) r.push(`Você fica parado <b>${emParte(c.parado)}</b> da luta; quem bate no grupo, <b>${emParte(c.gParado)}</b>.${c.ganho ? ` Parando só o que eles param, seria <b class="bom">≈ +${Math.round(c.ganho)}% de dano</b>.` : ''}`);
  else r.push(`Você está no ritmo do grupo: parado <b>${emParte(c.parado)}</b>, e eles <b>${emParte(c.gParado)}</b>.`);
  if (c.n >= POUCAS && m.parado != null && c.parado - m.parado > .05) r.push(`Na sua melhor luta, <b>${mil(m.dps)}</b>, você ficou parado só <b>${emParte(m.parado)}</b>${m.mortes ? '' : ' e não morreu'}.`);
  if (sem.length > 1 && com.length > 1 && a > 1.03 * b) r.push(`Sem morrer você faz <b>${mil(a)}</b>; morrendo, <b>${mil(b)}</b>.`);
  if (c.costas != null && normal - c.costas > .07) r.push(`Só <b>${emParte(c.costas)}</b> dos golpes pelas costas; o seu normal é ${emParte(normal)}.`);
  return r;
}
function linhaChefe(c, normal) {
  const vs = (eu, g, ruim) => `<b class="${ruim ? 'falta' : ''}">${eu}</b>${g == null ? '' : `<small>grupo ${g}</small>`}`;
  return `<details class="lt"><summary><span class="lt-quem"><b>${esc(c.nome)}</b><small>${esc(c.lugar)}</small><small>${c.n} luta${c.n > 1 ? 's' : ''}, venceu ${c.venceu}</small></span>
      <span class="lt-dps"><span><b>${mil(c.dps)}</b><small>melhor ${mil(c.melhor.dps)}</small></span>${colunasDps(c.l)}</span>
      <span class="lt-tempo"><span>${vs(emParte(c.parado), c.gParado == null ? null : emParte(c.gParado), c.mais)}</span>${c.parado == null ? '' : medidorParado(c.parado, c.gParado, c.mais)}</span>
      <span class="lt-cel" data-r="Costas">${vs(emParte(c.costas), null, c.costas != null && normal - c.costas > .07)}</span><span class="lt-cel" data-r="Mortes por luta">${vs(umaCasa(c.mortes), c.gMortes == null ? null : umaCasa(c.gMortes), c.gMortes != null && c.mortes - c.gMortes >= .5)}</span>
      <span class="lt-ganho">${c.ganho ? `<b class="bom">≈ +${Math.round(c.ganho)}%</b><small>parando como o grupo</small>` : c.gParado == null ? '<small>luta sozinho</small>' : c.mais ? '<small>poucas lutas para dizer</small>' : '<small>no ritmo do grupo</small>'}</span></summary>
    <div class="por-dentro"><ul>${recadosLuta(c, normal).map(x => `<li>${x}</li>`).join('')}</ul>
      <div class="rola"><table class="dps-tab lutas-tab"><tr><th>Quando</th><th>Resultado</th><th>Duração</th><th>DPS</th><th>Parado</th><th>Grupo</th><th>Costas</th><th>Mortes</th><th>No dano</th></tr>${c.l.slice(0, 20).map(x => `<tr class="${x == c.melhor ? 'lt-melhor' : ''}"><td>${hora(x.t)}</td><td>${FIM_LUTA[x.fim] || esc(x.fim)}</td><td>${Math.floor(x.dur / 60)}:${String(x.dur % 60).padStart(2, '0')}</td><td><b>${mil(x.dps)}</b>${x == c.melhor && c.n > 1 ? ' <small class="bom">melhor</small>' : ''}</td><td>${emParte(x.parado)}</td><td>${emParte(x.gParado)}</td><td>${emParte(x.costas)}</td><td>${x.mortes}</td><td>${x.de > 1 ? `${x.posto}º de ${x.de}` : '—'}</td></tr>`).join('')}</table></div>${c.n > 20 ? `<small>As 20 mais novas de ${c.n}.</small>` : ''}</div></details>`;
}
function telaLutas() {
  pedirLutas();
  if (!lutas.l || !lutas.l.length && lutas.lendo) return lutas.erro ? `<div class="painel"><h2>Suas lutas por chefe</h2><p class="falta">Não consegui ler as lutas gravadas: ${esc(lutas.erro)}</p><p class="nota">O Illume tenta de novo quando você volta para esta janela.</p></div>` : '<div class="painel"><h2>Suas lutas por chefe</h2><p class="nota" role="status">Lendo as lutas que o medidor gravou neste PC…</p></div>' + ESQUELETO;
  const dias = ler('lutasDias', 30), de = +dias ? Date.now() - dias * 864e5 : 0, l = lutas.l.filter(x => x.t >= de), ordemL = ler('lutasOrdem', 'ganho');
  const botoes = (acao, op, qual, nome) => `<div class="troca" role="group" aria-label="${nome}">${op.map(([k, n]) => bt(acao, k, [].concat(n)[0], k == qual ? 'sel' : '', `aria-pressed="${k == qual}" ${Array.isArray(n) ? `title="${n[1]}"` : ''}`)).join('')}</div>`;
  const cab = `<div class="titulo"><div><h2>Suas lutas por chefe</h2><small>${lutas.falta ? `Lendo as lutas gravadas: faltam ${lutas.falta}` : 'as lutas de chefe com mais de 1 minuto que o medidor gravou neste PC'}</small></div>${botoes('lutasDias', PERIODOS, dias, 'Período')}</div>`;
  if (!l.length) return `<div class="painel lutas">${cab}<p>Nenhuma luta de chefe ${+dias ? `nos últimos ${dias} dias` : 'gravada ainda'}.${+dias && lutas.l.length ? ' Escolha um período maior para ver as antigas.' : ''}</p></div>`;
  const T = contaLutas(l), posto = meioDe(l.filter(x => x.de > 1).map(x => x.posto)), chefes = porChefe(l), topo = [...chefes].sort((a, b) => b.ganho - a.ganho)[0];
  chefes.sort(ordemL == 'ganho' ? (a, b) => b.ganho - a.ganho || b.n - a.n : (a, b) => b.t - a.t);
  const ladrilho = (nome, v, sub, ruim) => `<div><small>${nome}</small><b class="${ruim ? 'falta' : ''}">${v}</b><small>${sub}</small></div>`;
  return `<div class="painel lutas">${cab}
    <div class="ladrilhos">${ladrilho('Parado', emParte(T.parado), T.gParado == null ? 'do tempo de luta' : `o grupo, ${emParte(T.gParado)}`, T.mais)}${ladrilho('Golpes pelas costas', emParte(T.costas), 'de todos os golpes')}${ladrilho('Mortes por luta', umaCasa(T.mortes), T.gMortes == null ? 'nas suas lutas' : `o grupo, ${umaCasa(T.gMortes)}`, T.gMortes != null && T.mortes - T.gMortes >= .5)}${ladrilho('Seu lugar no dano', posto == null ? '—' : Math.round(posto) + 'º', posto == null ? 'só lutas sozinho' : 'do grupo, no mais comum')}</div>
    <p class="destaque-luta">${topo.ganho ? `Onde mais dá para ganhar: <b>${esc(topo.nome)}</b>. Parando só o que o grupo para, seria <b class="bom">≈ +${Math.round(topo.ganho)}% de dano</b>.${topo.gMortes != null && topo.mortes - topo.gMortes >= .5 ? ` Você morre ${umaCasa(topo.mortes)} vezes por luta ali; o grupo, ${umaCasa(topo.gMortes)}.` : ''}` : 'Em nenhum chefe com 3 lutas ou mais você para bem mais do que o grupo.'}</p></div>
    <div class="painel lutas"><div class="titulo"><h2>Chefe por chefe</h2>${botoes('lutasOrdem', Object.entries(ORDENS_LUTA), ordemL, 'Ordem')}</div>
    <div class="lt lt-cabeca" aria-hidden="true"><span>Chefe</span><span>DPS, luta a luta</span><span>Parado <small>o traço é o grupo</small></span><span>Costas</span><span>Mortes por luta</span><span>Dá para ganhar</span></div>${chefes.map(c => linhaChefe(c, T.costas)).join('')}
    <details><summary>Como a conta é feita</summary><ul><li><b>DPS:</b> o valor do meio das suas lutas, para uma muito boa ou muito ruim não enganar.</li><li><b>Parado:</b> a soma das pausas de mais de 1 segundo sem acertar o chefe, contando o tempo morto e as fases em que ninguém bate.</li><li><b>Grupo:</b> no tempo parado, só quem fez pelo menos 30% do seu dano. Nas mortes, todo mundo.</li><li><b>Dá para ganhar:</b> o seu dano no tempo extra que o grupo passa batendo. Aparece com 3 lutas ou mais, quando você para pelo menos 3 pontos a mais. É estimativa.</li><li>Em 124 lutas usadas para conferir, o tempo parado explicou perto de 80% da mudança de DPS de uma luta para outra no mesmo chefe. Cada morte custou perto de 6%, quase tudo pelo tempo parado.</li><li>Chefe de campo fica de fora: o medidor não vê todo mundo que está batendo.</li></ul></details></div>`;
}
const ACOES_LUTAS = {lutasDias: v => gravar('lutasDias', +v), lutasOrdem: v => gravar('lutasOrdem', v)};
