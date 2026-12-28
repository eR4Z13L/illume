'use strict';
/* ---------- as Arcanas da pessoa, equipadas e guardadas: em qual vale investir ---------- */
/* O medidor lê as cartas do jogo. Aqui cada uma é comparada pelo que rende no máximo, e não pelo que é hoje: as guardadas estão quase sempre no +0.
   Cada + soma 1 nível em uma das skills da carta, sorteada; por isso a conta usa a média (dois + em quatro skills = meio nível em cada).
   EXP de cada + e a passagem da EXP de uma carta para outra: metabot.gg, 22/12/2026. O atributo por + foi conferido com as cartas de um personagem do Global */
const EXP_CARTA = {4: [3000, 6000, 12000, 24000, 48000], 3: [1200, 2400, 4800, 9600], 2: [600, 1200, 2400], 1: [300, 600]}; // pela quantidade de skills com que a carta nasce
const SEASON2 = ['Punishment', 'Protection', 'Indomitability'], EXP_SUPERIOR = 1500; // as cartas da Season 2 custam o dobro e dão 2 de atributo por +, em vez de 1
/* a régua é a das missões: um nível que a meta pede vale 25. No simulador do Assassin ele rende perto de 0,42% de dano, então 1% de dano vale 60 */
const PESO_PCT = 60, PASSOU_META = 15, PESO_FORA = 8, FORA_FRACO = 2; // nível além da meta; de skill que os melhores sobem; de skill que quase ninguém sobe
const PCT_ATAQUE = .016, PCT_CHEFE = 1.12, OUTRO_BONUS = 10; // % de dano de cada ponto de PvE Attack e de cada 1% de Boss Damage Boost, medidos no simulador; e os bônus que não dão dano
const ANDADO = .25;                     // o quanto conta uma carta do conjunto da build enquanto o bônus ainda não ligou
const MARGEM = 45;                      // perto de 0,75% de dano: por menos do que isso não vale trocar de carta, nem gastar uma guardada, que não tem volta
const MARGEM_CP = 30;                   // com foco em CP: 300 pontos. Uma carta cheia da Season 2 no lugar de uma cheia da Season 1 dá 190, pouco para a EXP que custa e para o bônus de conjunto que pode desligar
const nasceCom = c => ({Unique: 4, Legend: 3})[c.grau] || Math.max(1, c.skills.length - c.mais), maxCarta = c => nasceCom(c) + 1;
const expPara = (c, ate) => Math.max(0, soma(EXP_CARTA[nasceCom(c)].slice(c.mais, ate)) * (SEASON2.includes(c.conj) ? 2 : 1) - (ate > c.mais ? c.exp : 0));
const nomeCor = c => ({Unique: 'dourada', Legend: 'azul'})[c.grau] || '';

/* como a carta fica, em média, no + pedido */
function cartaNo(c, ate) {
  const v = Object.fromEntries(c.skills.map(s => [s.n, s.v])), sobe = Math.max(0, ate - c.mais); let linhas = c.skills.length, nova = 0;
  for (let i = 0; i < sobe; i++) {
    if (linhas < 4) { linhas++; nova++; continue } // com menos de quatro skills, o + traz uma nova
    const cabem = Object.keys(v).filter(n => v[n] < MAX_CARTA), q = 1 / (cabem.length + (nova ? 1 : 0) || 1); cabem.forEach(n => v[n] = Math.min(MAX_CARTA, v[n] + q)); if (nova) nova += q;
  }
  if (nova) { const podem = skillsDaCarta(classe(), c.slot).filter(n => !(n in v)); podem.forEach(n => v[n] = nova / podem.length) }
  const d = Object.keys(c.deus), porMais = (SEASON2.includes(c.conj) ? 2 : 1) / (d.length || 1);
  return {conj: c.conj, v, deus: Object.fromEntries(d.map(g => [g, c.deus[g] + porMais * sobe]))};
}
/* quanto vale cada bônus de conjunto, na mesma régua das missões */
const pctBonus = texto => { const n = re => +((texto.match(re) || [])[1] || '0').replace(',', ''); const W = danoGeral(), [ataque, chefe] = W ? [W.campo.pveAtk, W.campo.boss] : [PCT_ATAQUE, PCT_CHEFE]; return ataque * n(/\+([\d,]+) PvE Attack/) + chefe * n(/\+([\d.]+)% Boss Damage/) };
const valorBonus = texto => PESO_PCT * pctBonus(texto) || (/PvP/.test(texto) ? 2 : OUTRO_BONUS);
const bonusLigados = l => contar(l.map(c => c.conj).filter(Boolean)).flatMap(([n, q]) => (JOGO.conjuntos[n] || []).filter(b => q >= b[0]).map(b => ({n, q: b[0], t: b[1]})));
/* % de dano de cada nível de skill, para quem tem simulador. Ele olha 2 níveis para cada lado, porque uma conta sozinha oscila com o ritmo da luta.
   São uns 2 segundos de conta: vai aos poucos, sem travar a página, e fica guardada até os níveis mudarem */
let pctSk = {de: '', pct: null, fazendo: ''};
function pctNivel() {
  const W = danoGeral(); if (W) return W.nivel;
  const o = usaDps(), de = JSON.stringify([classe(), D.skills.map(s => s.v), o.alvo, Object.keys(barra).length > 0]); if (pctSk.de == de || pctSk.fazendo == de) return pctSk.pct;
  const g = ler('pctSk', null); if (g && g.de == de) { pctSk = {...g, fazendo: ''}; return g.pct }
  pctSk.fazendo = de; const m = montagem(), teclas = teclasDe(), espec = especs(), dps = nivel => contar1({f: m.f, nivel}, teclas, o.alvo, espec).dps, pct = {}, fila = (SORTEIO.skills[classe()] || []).filter(n => n in m.nivel); let zero = 0;
  const passo = () => {
    if (pctSk.fazendo != de) return; const n = fila.shift(); zero ||= dps(m.nivel);
    if (n && zero) { const a = Math.max(0, m.nivel[n] - 2), b = Math.min(MAX_NIVEL, m.nivel[n] + 2); pct[n] = Math.max(0, 100 * (dps({...m.nivel, [n]: b}) - dps({...m.nivel, [n]: a})) / zero / (b - a)); setTimeout(passo); return }
    pctSk = {de, pct, fazendo: ''}; if (!perfil || !D) return; if (zero) gravar('pctSk', {de, pct}); desenhar();
  };
  setTimeout(passo); return pctSk.pct;
}
/* quanto vale um nível de cada skill: [enquanto a meta pede, depois dela]. Com simulador, manda o dano medido, e a meta desempata */
function pesoNivel(n, pct) {
  const falta = PESO_SKILL, alem = metas[n] ? PASSOU_META : mediana(n) >= META_MINIMA ? PESO_FORA : FORA_FRACO, d = pct && PESO_PCT * (pct[n] || 0);
  if (pct && !(n in pct)) return [falta / 2, alem / 2]; // cura e defesa: a estimativa geral não mede, e a meta diz que servem
  return pct ? [(falta + 3 * d) / 4, (alem + 3 * d) / 4] : [falta, alem];
}
/* o conjunto da build que ainda não fechou: cada carta dele já conta uma parte, para não gastar numa troca que afasta do bônus */
const caminhoConjunto = l => { const tem = contar(l.map(c => c.conj)); return soma(contar(Object.values(conjuntoMeta())).flatMap(([n, q]) => (JOGO.conjuntos[n] || []).filter(b => b[0] <= q && b[0] > uso(tem, n)).map(b => ANDADO * valorBonus(b[1]) * uso(tem, n) / b[0]))) };
/* quanto rende um jogo de cartas: níveis que as metas ainda pedem, os outros níveis, os atributos e os bônus de conjunto */
function valorCartas(l, quer, peso) {
  const tem = {}; let r = soma(bonusLigados(l).map(b => valorBonus(b.t))) + caminhoConjunto(l);
  for (const c of l) { for (const n in c.v) tem[n] = (tem[n] || 0) + c.v[n]; r += PESO_PCT * valorPan(c.deus) }
  for (const n in tem) { const util = Math.min(quer[n] || 0, tem[n]), [falta, alem] = peso[n] || [0, 0]; r += falta * util + alem * (tem[n] - util) }
  return r;
}
/* o mesmo, só em % de dano, sem as metas nem o caminho para o conjunto */
const pctCartas = (l, pct) => soma(l.map(c => valorPan(c.deus) + soma(Object.entries(c.v).map(([n, v]) => v * (pct[n] || 0))))) + soma(bonusLigados(l).map(b => pctBonus(b.t)));

/* o site oficial já mostra esta carta na peça: o medidor estava fechado quando ela foi equipada */
const jaEquipou = c => { const x = item(c.slot); return !!x && familia(x.nome) == c.conj && x.skills.length == c.skills.length && c.skills.every(s => x.skills.some(y => y.n == s.n)) };

let contaArc = {de: ''};
/* o melhor jogo com as cartas que a pessoa tem, a ordem de investir e o que fazer com as outras; null sem a leitura do medidor */
function minhasArcanas() {
  const lido = medidor.r && medidor.r.arcanas; if (!lido || !D || visita() || semComparar()) return null;
  const F = focoCp(), cp = F == 'cp', margem = cp ? MARGEM_CP : MARGEM, pct = temDano() ? pctNivel() : null; if (temDano() && !pct && !cp) return null; // a conta ainda está sendo feita
  const de = JSON.stringify([lido, metas, base, quando, pct, F]); if (contaArc.de == de) return contaArc.r;
  const daPeca = n => soma(D.itens.filter(x => x.slot < 40).map(x => doItem(x, n))), quer = Object.fromEntries(Object.keys(metas).filter(sk).map(n => [n, Math.max(0, precisa(n) - daPeca(n))]));
  const peso = Object.fromEntries((SORTEIO.skills[classe()] || []).map(n => [n, pesoNivel(n, pct)])), valor = cp ? l => soma(l.map(cpCartaPronta)) / 10 : l => valorCartas(l, quer, peso);
  const todas = lido.lista.map((c, i) => ({...c, i, max: maxCarta(c), usa: c.onde == 'equipped'})); todas.forEach(c => { c.hoje = cartaNo(c, c.mais); c.cheia = cartaNo(c, c.max); c.so = valor([c.cheia]) });
  const slots = SLOTS_CARTA.filter(s => todas.some(c => c.slot == s)), em = Object.fromEntries(slots.map(s => [s, todas.find(c => c.slot == s && c.usa)]));
  /* em cada peça entram na disputa a equipada, a melhor de cada conjunto e, até cinco, as outras melhores */
  const serve = c => F != 'danocp' || c.usa || !em[c.slot] || cpCartaPronta(c.cheia) >= cpCartaPronta(em[c.slot].hoje); // sem perder CP: a que fica abaixo da equipada nem cheia entra na disputa
  const disputa = slots.map(s => { const l = todas.filter(c => c.slot == s && serve(c)).sort((a, b) => b.so - a.so), r = l.filter((c, i) => c.usa || l.findIndex(x => x.conj == c.conj) == i); return [...r, ...l.filter(c => !r.includes(c))].slice(0, Math.max(5, r.length)) });
  let melhor = null;
  (function monta(i, l) {
    if (i < slots.length) { for (const c of disputa[i]) monta(i + 1, [...l, c]); return }
    const v = valor(l.map(c => c.cheia)) - margem * l.filter(c => em[c.slot] && !c.usa).length; if (!melhor || v > melhor.v) melhor = {v, l};
  })(0, []);
  const jogo = melhor.l, cheio = jogo.map(c => c.cheia), total = valor(cheio), trocada = (s, x) => jogo.map((c, i) => c.slot == s ? x : cheio[i]).filter(Boolean), com = (s, x) => valor(trocada(s, x)), quero = contar(Object.values(conjuntoMeta())), grande = (quero.find(x => x[1] >= 4) || [''])[0];
  const investir = jogo.map(c => {
    const antes = em[c.slot], nova = !c.usa, sem = com(c.slot, antes && antes.hoje); let passa = c.mais; while (nova && passa < c.max && com(c.slot, cartaNo(c, passa)) < sem) passa++;
    const cpDe = x => x ? cpCartaPronta(x) : 0, cpHoje = antes && faixaCp() ? cpDe(antes.hoje) : 0; let passaCp = c.mais; while (nova && faixaCp() && passaCp <= c.max && cpDe(cartaNo(c, passaCp)) < cpHoje - 5) passaCp++; // acima do máximo: nem cheia ela passa no CP
    return {c, antes, nova, passa, passaCp, cp: faixaCp() ? cpDe(c.cheia) - cpHoje : 0, dano: pct && pctCartas(cheio, pct) - pctCartas(trocada(c.slot, antes && antes.hoje), pct), ganho: total - sem, exp: expPara(c, c.max), bonus: bonusLigados(cheio).filter(b => b.n == c.conj)};
  }).filter(x => x.nova || x.exp).sort((a, b) => b.ganho - a.ganho || a.exp - b.exp);
  for (const c of todas) {
    const x = investir.find(y => y.c == c), perde = total - com(c.slot, c.cheia);
    c.fim = x ? ['investir', 'Invista'] : jogo.includes(c) ? ['manter', 'Pronta'] : c.usa ? conjuntoMeta()[c.slot] == c.conj ? ['guardar', 'Guarde', `sai do lugar, mas é ${c.conj}, do conjunto da sua build`] : ['trocar', 'Sai', 'pode virar material da nova'] : jogo.find(y => y.slot == c.slot).conj == c.conj && perde >= 0 ? ['material', 'Material', 'você já tem uma melhor do mesmo conjunto'] : perde <= margem ? ['guardar', 'Guarde', 'quase igual à melhor'] : em[c.slot] && com(c.slot, em[c.slot].cheia) < com(c.slot, c.cheia) ? ['guardar', 'Guarde', 'a segunda melhor: também passa a que você usa'] : [grande, conjuntoMeta()[c.slot]].includes(c.conj) ? ['guardar', 'Guarde', `é ${c.conj}, do conjunto da sua build`] : ['material', 'Material', 'nem no máximo passa a melhor desta peça'];
  }
  contaArc = {de, r: {todas, jogo, investir, quer, slots, quando: lido.quando, bonus: bonusLigados(cheio)}}; return contaArc.r;
}

/* ---------- tela ---------- */
const nivelTxt = v => v >= 9.95 || Math.abs(v - Math.round(v)) < .05 ? String(Math.round(v)) : num(v);
const skillsArc = c => `<span class="sk-arc">${c.skills.map(s => { const i = (sk(s.n) || {}).i; return `<span class="${metas[s.n] ? 'meta' : ''}" title="${esc(s.n)} +${s.v}${metas[s.n] ? ' · das suas metas' : ''}">${i ? `<img src="${esc(i)}" alt="${esc(s.n)}">` : ''}<b>${s.v}</b></span>` }).join('')}</span>`;
const deusArc = c => Object.entries(c.deus).map(([g, v]) => `${g} +${nivelTxt(v)}`).join(' · ');
const nomeArc = c => `${PECA[c.slot]} ${c.conj}`, arteArc = c => ARTE_DE[c.conj] ? `<img src="${esc(imgCarta(c.slot, c.conj))}" alt="">` : '<i class="sem-arte"></i>';
const expTxt = v => v >= 1000 ? num(v / 1000) + ' mil' : num(v);
function porQue(x, seta, sai) { // sai: as peças que a build pede com outra carta
  const {c, antes, nova, passa, passaCp} = x, uteis = c.skills.filter(s => metas[s.n]).length, l = [];
  l.push(`${uteis ? `${uteis} de ${c.skills.length} skills são das suas metas` : 'nenhuma skill das suas metas'}`);
  if (nova && antes) l.push(`${passa <= c.mais ? 'já passa' : `no +${passa} já passa`} a sua ${antes.conj} +${antes.mais}${focoCp() == 'cp' ? ' no CP' : passaCp > c.max ? ', mas o CP fica menor' : passaCp > passa ? `, e no CP só no +${passaCp}` : ''}`);
  const b = x.bonus.filter(b => !/PvP/.test(b.t)).pop(); if (b) l.push(`${nova ? 'liga' : 'mantém'} o bônus de ${b.q} ${c.conj}`);
  if (nova && antes && seta[c.slot] == antes.conj) l.push(`guarde a ${antes.conj} que sai, ela é do conjunto da build`);
  else if (seta[c.slot] && seta[c.slot] != c.conj) l.push(`a build pede ${seta[c.slot]} aqui: quando vier uma, use esta de material nela`);
  else if (sai.includes(c.slot)) l.push('a build pede esta carta com outras skills: quando vier uma, use esta de material nela');
  return l.join(' · ');
}
function linhaInvestir(x, i, M, seta, sai) {
  const c = x.c, dano = x.dano > .1 ? `<b class="bom" title="Estimativa do simulador do Assassin, com a carta no máximo">≈ +${num(x.dano)}% de dano</b>` : '', selo1 = faixaCp() ? seloCp({v: x.cp, fora: [], det: `No +${c.max}, ${x.nova ? 'perto da que você usa hoje' : 'perto de como ela está'}`}) : '';
  return `<div class="inv g-${esc(c.grau)} ${i ? '' : 'primeira'}"><div class="figura">${arteArc(c)}<em>${i + 1}</em></div>
    <div class="quem"><b>${esc(nomeArc(c))} <span class="ate-mais">+${c.mais}${c.max > c.mais ? ` → +${c.max}` : ''}</span></b><small><span class="situa ${x.nova ? 'guardada' : ''}">${x.nova ? 'guardada' : 'equipada'}</span> ${nomeCor(c)} · ${esc(deusArc(c))}</small></div>
    ${skillsArc(c)}<div class="peso">${focoCp() == 'cp' ? selo1 + (dano && `<small>${dano}</small>`) : (dano || barrasGanho(x.ganho)) + selo1}<small>${x.exp ? `faltam ${expTxt(x.exp)} de EXP` : 'já está no máximo'}</small></div>
    <small class="porque">${esc(porQue(x, seta, sai))}.</small></div>`;
}
const linhaCopia = c => `<div class="copia g-${esc(c.grau)}">${arteArc(c)}<span class="quem">${esc(c.conj || 'Outra')} +${c.mais}<br><small>${c.usa ? '<b>equipada</b>' : nomeCor(c)} · ${esc(deusArc(c))}${c.fim[0] == 'guardar' ? ` · ${esc(c.fim[2])}` : ''}</small></span>${skillsArc(c)}<span class="tag ${c.fim[0]}" ${c.fim[2] ? `title="${esc(c.fim[2])}"` : ''}>${c.fim[1]}</span></div>`;
function telaInvestir(sai) {
  const M = minhasArcanas();
  if (!M && pctSk.fazendo && medidor.r && medidor.r.arcanas) return '<div class="painel"><h2>Em qual vale investir</h2><p class="nota" role="status">Comparando as suas Arcanas…</p></div>';
  if (!M) return medidor.leu && medidor.r && !medidor.r.arcanas && !visita() && !window.PEDIDOS /* demonstração */ ? '<div class="painel"><h2>Em qual vale investir</h2><p class="nota">Aqui o Illume compara todas as suas Arcanas, inclusive as guardadas. O Aion2Dps instalado ainda não leu as suas: com a versão que lê Arcanas aberta, volte à seleção de personagem e entre de novo.</p></div>' : '';
  const seta = conjuntoMeta(), l = M.investir, guardadas = M.todas.filter(c => !c.usa).length, material = M.todas.filter(c => c.fim[0] == 'material').length, novas = l.filter(x => x.nova).length;
  const resumo = !l.length ? 'As que você usa já são as melhores que você tem, e todas estão no máximo.' : novas ? `${novas > 1 ? `${novas} guardadas valem` : '1 guardada vale'} mais do que a que você usa.` : 'Nenhuma guardada passa as que você usa. Invista nas equipadas.';
  const ver = `<details class="copias"><summary>Ver todas, peça por peça</summary>${M.slots.map(s => `<div class="copias-de"><h4>${PECA[s]}</h4>${M.todas.filter(c => c.slot == s).sort((a, b) => M.jogo.includes(b) - M.jogo.includes(a) || b.usa - a.usa || b.so - a.so).map(linhaCopia).join('')}</div>`).join('')}
    <p class="nota"><b>Material</b>: nem no máximo ela passa a melhor da peça. <b>Guarde</b>: rende quase igual, ou é do conjunto da sua build. O número em cada skill é o nível que a carta dá; em verde, as das suas metas.</p></details>`;
  return `<div class="painel investir"><div class="titulo"><h2>Em qual vale investir</h2><small>${M.todas.length} Arcanas lidas do jogo${M.quando ? ` em ${hora(M.quando)}` : ''}</small></div>
    <p class="resumo"><b>${resumo}</b> ${material ? `Das ${guardadas} guardadas, ${material} ${material > 1 ? 'podem' : 'pode'} virar material.` : ''}</p>
    ${l.map((x, i) => linhaInvestir(x, i, M, seta, sai)).join('')}${ver}
    <details><summary>Como a conta é feita</summary><ul>${focoCp() == 'cp' ? '<li>Com a meta em Combat Power, cada carta é comparada pelo CP que dá <b>no máximo</b>: os níveis de skill, em que uma passiva vale mais do que uma ativa, e os pontos de deus. O bônus de conjunto não entra, porque o CP dele não foi medido.</li>' : '<li>Cada carta é comparada pelo que rende <b>no máximo</b>: os níveis que as suas metas pedem, o atributo do deus e o bônus de conjunto.</li>'}<li>Cada + sobe uma skill da carta por sorteio, então a conta usa a média.${temDano() ? ` O quanto cada nível rende vem ${temDps() ? 'do simulador de dano' : 'da estimativa de dano da página Skills'}.` : ''}</li><li>Uma guardada só entra se render bem mais do que a sua, perto de ${focoCp() == 'cp' ? `${10 * MARGEM_CP} de CP` : '0,75% de dano'}. Por menos, não compensa a EXP.</li><li>Usada de material, uma carta passa a EXP que tem para a outra, e cada Superior Training Arcana dá ${num(EXP_SUPERIOR)}. Estes números e a EXP de cada + são do guia MetaBot: confira no jogo antes de gastar.</li></ul></details></div>`;
}
/* como a guardada pode ficar, com os + caindo nas skills das metas; é o que a página mostra em "Como deve ficar" */
function guardadaCheia(c, quer) {
  const v = Object.fromEntries(c.skills.map(s => [s.n, s.v])); let r = c.max - c.mais;
  for (const n of Object.keys(v).sort((a, b) => (quer[b] || 0) - (quer[a] || 0))) while (r > 0 && v[n] < Math.min(MAX_CARTA, quer[n] || 0)) { v[n]++; r-- }
  return v;
}
