'use strict';
/* ---------- constantes ---------- */
const PECA = {1:'Arma',2:'Secundária',3:'Elmo',4:'Ombreiras',5:'Peitoral',6:'Calças',7:'Luvas',8:'Botas',10:'Colar',11:'Brinco 1',12:'Brinco 2',13:'Anel 1',14:'Anel 2',15:'Bracelete 1',16:'Bracelete 2',17:'Cinto',19:'Capa',22:'Amuleto',23:'Runa 1',24:'Runa 2',41:'Cálice',42:'Pergaminho',43:'Bússola',44:'Sino',45:'Espelho',46:'Balança',
  9:'Pingente',18:'Broche 1',20:'Broche 2',25:'Selo 1',26:'Selo 2',47:'Chave',48:'Ampulheta',49:'Dado',50:'Lanterna'}; // segunda linha: peças que só existem na Coreia
const ORDEM_PECAS = [1,2,10,11,12,13,14,5,6,3,4,7,8,19,15,16,17,22,23,24]; // prioridade nos objetivos
const CATEGORIAS = {Skills:['sk'],Arcanas:['us','en','tr','rol','cj'],Equipamento:['tp','ap','am','sb','pc','mg'],Pantheon:['pan'],Daevanion:['dae'],Títulos:['tit'],Genus:['gen']}; // tipos na ordem de prioridade
const MISSOES = 10, PRINCIPAIS = 4;     // missões na tela antes de "mostrar todas"; as primeiras trazem uma de cada área
const ORDENS = {recomendada:'Recomendada',ganho:'Maior ganho',cp:'Maior CP',facil:'Mais fácil',peca:'Por peça',minha:'Minha ordem'};
const PONTOS_CARTA = 9, MAX_CARTA = 4;  // Arcana Unique +5: 4 skills no nível 1 e mais 5 aprimoramentos; cada skill vai até 4
const MAX_PONTOS = 10;                  // nível que os pontos alcançam; acima disso só Daevanion e itens
const META_MINIMA = 16;                 // nível a partir do qual a skill de outro jogador vira meta
const USO_BOM = 50, USO_RUIM = 20;      // % dos melhores jogadores que usam o atributo
const PEDRA_BOA = 1.2, PEDRA_RUIM = 0.8; // uso dos melhores dividido pela chance de a pedra sair
/* quanto cada coisa vale perto de uma linha de soul bind que todos os melhores usam (100); só para ordenar. No simulador do Assassino
   uma boa linha rende de 3% a 5% de dano, um nível das skills principais perto de 1% e o bônus de 4 cartas perto de 9% */
const PESO_SKILL = 25, PESO_CONJUNTO = 200, PESO_PEDRA = 20, PESO_NIVEL = {1: 8, 2: 8}; // o último: cada nível de aprimoramento (4 nas outras peças)
const CADA = 120, ESPERA_LIMITE = 600;  // segundos entre leituras; pausa quando o site oficial limita

/* ---------- utilidades ---------- */
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[<>&"']/g, c => '&#' + c.charCodeAt(0) + ';');
const num = x => Number(x).toLocaleString('pt-BR', {maximumFractionDigits: 1});
const ou = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' ou ' + a[a.length - 1] : a[0] || '';
const soma = a => a.reduce((t, x) => t + x, 0);
const bt = (acao, valor, texto, classe = '', extra = '') => `<button type="button" data-a="${acao}" data-v="${esc(valor)}" class="${classe}" ${extra}>${texto}</button>`;
async function json(url, args = {}) {
  const r = await fetch(url + '?' + new URLSearchParams(args), {signal: AbortSignal.timeout(90000)}).catch(e => { throw new Error(e.name == 'TimeoutError' ? 'A página oficial demorou demais. Tente de novo.' : 'O Illume está desligado. Abra o programa de novo.') }), j = await r.json().catch(() => { throw new Error('Um arquivo do Illume não carregou.') });
  if (j && j.erro) { if (j.detalhe) console.error(url, j.detalhe); throw Object.assign(new Error(j.erro), {limite: j.limite}) }
  return j;
}

/* ---------- dados guardados no navegador ---------- */
const GERAIS = ['perfil','principal','recentesEu','recentesAlvo','presets','teclas','atalhos','trocas','ordem','melhores','auto','entrou','mapa','cubos','rotas','feitos','colhidos','petsTenho','menu','fonte','semanaServidor']; // o resto é por personagem
const chave = k => GERAIS.includes(k) ? k : `p:${perfil ? perfil.c : ''}:${k}`;
const ler = (k, padrao) => { try { return JSON.parse(localStorage.getItem(chave(k))) ?? padrao } catch { return padrao } };
const gravar = (k, v) => localStorage.setItem(chave(k), JSON.stringify(v));
const apagar = k => localStorage.removeItem(chave(k));

/* ---------- estado ---------- */
let CLASSES = {}, COREIA = {classes: {}}, SORTEIO = {}, JOGO = {};
let perfil = null, D = null, base = 'padrao', jogador = null, alvo = null, plano = null, // alvo: o jogador, só enquanto é ele a base
  metas = {}, barra = {}, teclas = TECLAS, trocas = 6, ordem = 'recomendada', concluidas = [], melhores = 'coreia';
let aba = 'Início', peca = 1, carta = 42, skill = '', tabu = '1', no = null, cat = null, todas = false, aviso = '', arrasto = null;
let achados = {eu: [], alvo: []}, lendo = false, erro = '', quando = 0, proxima = 0;

const classe = () => D && D.perfil.classe;
const coreano = () => !!perfil && perfil.r == 'kr';             // perfil da Coreia: só para ver, as regras de lá são outras
const visita = () => { const pr = ler('principal', null); return !!perfil && !!pr && pr.c != perfil.c };
const semComparar = () => base == 'ninguem' || coreano();    // só uma visão geral do personagem, sem metas nem referência
const daClasse = (cl = classe()) => CLASSES.classes && CLASSES.classes[cl];
const mediana = n => ((daClasse() || {skills: {}}).skills)[n] || 0;
const sk = n => D.skills.find(s => s.n == n), item = s => D.itens.find(x => x.slot == s);
const doItem = (it, n) => ((it && it.skills.find(s => s.n == n)) || {v: 0}).v;

/* ---------- regras do jogo ---------- */
/* nível = o dos pontos (até 10) + nós do Daevanion + itens */
const deItens = n => soma(D.itens.map(x => doItem(x, n)));
let nosPorSkill = {de: null}; // índice refeito a cada leitura
function nosDe(n) {
  if (nosPorSkill.de != D) { nosPorSkill = {de: D, l: {}}; for (const x of Object.values(D.dae || {}).flat()) if (x.t == 'SkillLevel') (nosPorSkill.l[x.ef[0]] ||= []).push(x) }
  return nosPorSkill.l[n + ' +1'] || [];
}
const nosAbertos = n => nosDe(n).filter(x => x.o).length;
const semItens = n => Math.max(0, (sk(n) || {v: 0}).v - deItens(n));
const pontosDe = n => Math.max(0, semItens(n) - nosAbertos(n));
const teto = n => MAX_PONTOS + (nosDe(n).length || 4);
const cumprida = n => !!metas[n] && (sk(n) || {v: 0}).v >= metas[n];
/* pontos de item que a meta exige; se já foi cumprida, guarda os que a sustentam */
const precisa = n => Math.max(0, (metas[n] || 0) - (cumprida(n) ? semItens(n) : teto(n)));
/* quanto cada peça pode dar de uma skill: Cálice e Balança aceitam todas; as outras cartas, um grupo fixo da classe */
const GRUPO_CARTA = {41:[0,22],46:[0,22],42:[0,6],43:[6,12],44:[12,17],45:[17,22]};
function limiteItem(slot, n) {
  const i = (SORTEIO.skills[classe()] || []).indexOf(n), ja = doItem(item(slot), n), S = SORTEIO.skills_soul;
  if (i < 0) return ja;
  const grupo = GRUPO_CARTA[slot];
  if (grupo) return i >= grupo[0] && i < grupo[1] ? MAX_CARTA : ja;
  return (i < 12 ? S.ativas : S.passivas).includes(slot) ? Math.max(1, ja) : ja;
}

/* ---------- pontos de skill ---------- */
/* Ativas e passivas usam os mesmos pontos, e cada nível custa mais que o anterior: 1 ponto até o 4, 2 do 5 ao 7 e 4 do 8 ao 10.
   No nível 45 o total é 405, contando o nível 1 de cada skill: em 159 fichas do Global, 140 somam exatamente isso e nenhuma passa (01/01/2027). Antes do 45 vale o maior total já lido */
const PRECO_NIVEL = [0, 1, 1, 1, 1, 2, 2, 2, 4, 4, 4], PONTOS_45 = 405;
const custoPontos = v => soma(PRECO_NIVEL.slice(0, v + 1));
const comPontos = () => D.skills.filter(s => s.c != 'Dp');
function orcamento() {
  const g = soma(comPontos().map(s => custoPontos(pontosDe(s.n)))); if (D.perfil.nivel >= 45 && !coreano()) return {total: PONTOS_45, livres: Math.max(0, PONTOS_45 - g)};
  const v = Math.max(g, ler('pts', 0)); gravar('pts', v); return {total: v, livres: v - g};
}
const querPontos = n => cumprida(n) ? pontosDe(n) : Math.max(1, Math.min(MAX_PONTOS, metas[n] - nosDe(n).length));
function pontos() {
  const l = comPontos(), {total, livres} = orcamento(), pedem = soma(l.map(s => custoPontos(metas[s.n] ? querPontos(s.n) : 1)));
  // tira primeiro das skills que os melhores da classe menos sobem, um nível por vez
  const doam = l.filter(s => !metas[s.n]).sort((a, b) => mediana(a.n) - mediana(b.n)).map(s => [s.n, pontosDe(s.n)]);
  let sobra = livres, soltos = livres; const passos = [];
  for (const n of Object.keys(metas).filter(n => l.some(s => s.n == n))) {
    const de = pontosDe(n), ate = querPontos(n); if (ate <= de) continue;
    const tira = {}; let v = de, custo = 0;
    for (; v < ate; v++) {
      const k = PRECO_NIVEL[v + 1]; if (sobra + soma(doam.map(d => Math.max(0, custoPontos(d[1]) - 1))) < k) break;
      while (sobra < k) { const d = doam.find(d => d[1] > 1); sobra += PRECO_NIVEL[d[1]--]; tira[d[0]] = (tira[d[0]] || 0) + 1 }
      sobra -= k; custo += k;
    }
    const usa = Math.min(soltos, custo); soltos -= usa;
    passos.push({n, sobe: ate - de, livres: usa, tira: Object.entries(tira), falta: ate - v});
  }
  const barato = Math.min(...l.map(s => PRECO_NIVEL[pontosDe(s.n) + 1] || Infinity)); // sobra que não paga nível nenhum não é ponto livre
  return {total, livres: livres >= barato ? livres : 0, passou: Math.max(0, pedem - total), passos};
}
/* a melhor forma de gastar a verba pelo CP, a partir de {skill: nível dos pontos}. Testa todas: o CP pula nos níveis que abrem especialização, então ir pelo que rende mais agora erra.
   No empate, ganham as skills que os melhores da classe mais sobem */
function gastarCp(de, verba) {
  let m = new Float64Array(verba + 1); const nomes = Object.keys(de), volta = [];
  for (const n of nomes) {
    const bonus = sk(n).v - pontosDe(n), op = [], novo = new Float64Array(verba + 1).fill(-1), fica = new Uint8Array(verba + 1);
    for (let v = de[n]; v <= MAX_PONTOS; v++) op.push([custoPontos(v) - custoPontos(de[n]), cpDeSkill(n, v + bonus) + (mediana(n) || 1) * v / 100, v]);
    for (let g = 0; g <= verba; g++) for (const [k, x, v] of op) if (k <= g && m[g - k] + x > novo[g]) { novo[g] = m[g - k] + x; fica[g] = v }
    m = novo; volta.push(fica);
  }
  const r = {}; for (let i = nomes.length - 1, g = verba; i >= 0; i--) { const n = nomes[i]; r[n] = volta[i][g]; g -= custoPontos(r[n]) - custoPontos(de[n]) }
  return r;
}
/* a divisão que mais soma CP com esse total de pontos. l: [skill, nível dos pontos hoje, nível novo]. No empate, fica a que não precisa zerar nada e, antes dela, a de hoje */
let contaDiv = {};
function divisaoCp(total = orcamento().total) {
  const de = JSON.stringify([perfil.c, total, comPontos().map(s => [s.n, s.v, pontosDe(s.n), mediana(s.n)])]); if (contaDiv.de == de) return contaDiv.r;
  const hoje = Object.fromEntries(comPontos().filter(s => pontosDe(s.n)).map(s => [s.n, pontosDe(s.n)])), nomes = Object.keys(hoje), cp = v => cpSeMudar(Object.fromEntries(nomes.map(n => [n, v[n] - hoje[n]]))), sobra = total - soma(nomes.map(n => custoPontos(hoje[n])));
  let v = gastarCp(Object.fromEntries(nomes.map(n => [n, 1])), Math.max(0, total - nomes.length)); if (sobra >= 0) for (const x of [gastarCp(hoje, sobra), hoje]) if (cp(x) > cp(v) - 1) v = x;
  contaDiv = {de, r: {l: nomes.map(n => [n, hoje[n], v[n]]), cp: cp(v)}}; return contaDiv.r;
}

/* ---------- cristais do Daevanion ---------- */
/* os quatro primeiros tabuleiros dividem os cristais, e o site oficial só mostra os que estão em nós abertos: quem fecha tudo pareceria não ter nenhum. O total é o maior já visto, ou o que a pessoa escreveu.
   Quem aparece pela primeira vez com os tabuleiros quase vazios fica com o de quem está no nível 45: em 81 fichas, 64 tinham exatamente 416 e nenhuma passava disso (28/12/2026) */
const CRISTAIS_45 = 416, COMUNS = ['1', '2', '3', '4'];
const usados = () => soma(COMUNS.flatMap(b => (D.dae || {})[b] || []).filter(x => x.o && x.t != 'Start').map(x => CUSTO_NO[x.g] || 0));
function cristais() {
  const u = usados(); let s = ler('cristais', null);
  if (!s || u > s.v || u == s.v && s.de == 'estimado') { s = !s && D.perfil.nivel >= 45 && u < CRISTAIS_45 * .7 ? {v: CRISTAIS_45, de: 'estimado'} : {v: u, de: 'visto'}; gravar('cristais', s) }
  return {usados: u, total: s.v, livres: s.v - u, de: s.de};
}
const cristaisDe = {visto: 'O site oficial não mostra os cristais guardados, então vale o maior total que o Illume já viu em você.', jogo: 'O total veio do jogo.', estimado: 'O site oficial não mostra os cristais guardados. Este total é o que quase todos têm no nível 45.', meu: 'Total que você escreveu.'};
const campoCristais = (b = 0) => { const c = b ? cristaisEm(b) : cristais(); return `<div class="cristais"><label>Cristais: <b>${num(c.usados)}</b> usados de <input type="number" id="cristais" inputmode="numeric" min="${c.usados}" max="999" value="${c.total}"></label>${c.livres ? ` <b class="bom">${num(c.livres)} para gastar</b>` : ''}<small>${c.livres ? `${cristaisDe[c.de]} Se o jogo mostrar outro, corrija aqui.` : 'Tem cristais guardados no jogo? Escreva aqui o total ' + (b ? 'deste tabuleiro.' : 'dos quatro tabuleiros.')}</small></div>` };

/* ---------- planejador: rolar cartas, depois trocar cartas, depois skills nas peças ---------- */
/* se sobrar falta, tenta usar as peças antes das cartas e fica com o plano que fecha mais */
const faltaTotal = P => soma(P.falta.map(x => x[1]));
function planejar() {
  const a = montarPlano(false); if (!a.falta.length) return a;
  const b = montarPlano(true); return faltaTotal(b) < faltaTotal(a) ? b : a;
}
function montarPlano(pecasAntes) {
  const quer = Object.keys(metas).filter(n => sk(n) && precisa(n) > 0), tem = {};
  D.skills.forEach(s => tem[s.n] = deItens(s.n));
  const falta = n => Math.max(0, precisa(n) - (tem[n] || 0)), sobra = n => Math.max(0, (tem[n] || 0) - precisa(n));
  const cartas = D.itens.filter(x => x.slot > 40), fica = {}, tag = {}, rolar = [], trocar = [], pecas = [];
  cartas.forEach(c => { fica[c.slot] = Object.fromEntries(c.skills.map(s => [s.n, s.v])); tag[c.slot] = ['manter', 'Manter'] });
  const usarPecas = () => {
    for (const q of quer)
      for (const x of D.itens.filter(x => x.slot < 40 && !doItem(x, q) && limiteItem(x.slot, q)).sort((a, b) => a.skills.length - b.skills.length)) {
        if (falta(q) <= 0) break;
        pecas.push([x.slot, q]); tem[q]++;
      }
  };
  if (pecasAntes) usarPecas();
  // rolar só passa pontos entre as skills da própria carta e nunca zera uma delas
  const ganho = c => Math.min(soma(c.skills.map(s => quer.includes(s.n) ? Math.min(falta(s.n), Math.max(0, limiteItem(c.slot, s.n) - s.v)) : 0)), soma(c.skills.map(s => Math.min(s.v, sobra(s.n)))));
  const resto = [...cartas];
  while (resto.length) {
    resto.sort((a, b) => ganho(b) - ganho(a)); const c = resto.shift(); if (!ganho(c)) break;
    const a = fica[c.slot]; let mudou = false;
    for (const q of quer) while (q in a && falta(q) > 0 && a[q] < limiteItem(c.slot, q)) {
      const doa = Object.keys(a).filter(n => n != q && a[n] > 1 && sobra(n) > 0).sort((x, y) => sobra(y) - sobra(x))[0];
      if (!doa) break;
      a[doa]--; tem[doa]--; a[q]++; tem[q]++; mudou = true;
    }
    if (mudou) { tag[c.slot] = ['rolar', 'Rolar']; rolar.push(c.slot) }
  }
  while (trocar.length < trocas && quer.some(falta)) {
    let melhor = null;
    for (const c of cartas) {
      if (trocar.includes(c.slot)) continue;
      const perde = soma(c.skills.map(s => Math.min(fica[c.slot][s.n], precisa(s.n)))), novo = {}; let resta = PONTOS_CARTA, linhas = 0;
      for (const q of [...quer].sort((a, b) => falta(b) - falta(a))) {
        const v = Math.min(limiteItem(c.slot, q), falta(q) + Math.min(fica[c.slot][q] || 0, precisa(q)), resta);
        if (v > 0 && linhas < 4) { novo[q] = v; resta -= v; linhas++ }
      }
      const g = soma(Object.values(novo)) - perde;
      if (g > 0 && (!melhor || g > melhor.g)) melhor = {slot: c.slot, novo, g};
    }
    if (!melhor) break;
    const {slot, novo} = melhor;
    for (const n in fica[slot]) tem[n] -= fica[slot][n];
    for (const n in novo) tem[n] = (tem[n] || 0) + novo[n];
    fica[slot] = novo; tag[slot] = ['trocar', 'Trocar']; trocar.push(slot);
    if (rolar.includes(slot)) rolar.splice(rolar.indexOf(slot), 1);
  }
  if (!pecasAntes) usarPecas();
  return {fica, tag, rolar, trocar, pecas, falta: quer.filter(falta).map(n => [n, falta(n)])};
}
/* o bônus de conjunto precisa das cartas certas: as que são de outro conjunto entram nas trocas, começando pelo conjunto maior, até onde a pessoa aceita trocar.
   P.conj: a carta que cada peça deve virar */
function planoArcanas() {
  const P = planejar(), F = focoCp(), seta = P.seta = F == 'cp' ? conjuntosCp() : conjuntoMeta(), conta = contar(Object.values(seta)), comoEsta = s => Object.fromEntries(item(s).skills.map(k => [k.n, k.v])); P.conj = {};
  if (F == 'cp') { P.pensado = P.fica; P.fica = Object.fromEntries(Object.keys(P.fica).map(s => [s, comoEsta(s)])); Object.assign(P, {rolar: [], trocar: [], pecas: []}); for (const s in P.tag) P.tag[s] = item(s).mais < (item(s).max || 5) ? ['investir', 'Aprimorar'] : ['manter', 'Manter'] } // passar níveis de uma skill para outra não muda o CP
  /* em CP, a carta nova é comparada com a de hoje já no máximo */
  const outras = Object.keys(seta).map(Number).filter(s => item(s) && (F != 'cp' ? familia(item(s).nome) != seta[s] : cpCarta(item(s), P.pensado[s], seta[s], 5, true).v - cpCartaMais(item(s), (item(s).max || 5) - item(s).mais).v >= 10 * MARGEM_CP)).sort((a, b) => uso(conta, seta[b]) - uso(conta, seta[a]) || P.trocar.includes(b) - P.trocar.includes(a));
  for (const s of outras) {
    if (!P.trocar.includes(s)) { if (P.trocar.length >= trocas) continue; P.trocar.push(s); P.rolar = P.rolar.filter(x => x != s); P.tag[s] = ['trocar', 'Trocar'] }
    P.conj[s] = seta[s]; if (F == 'cp') P.fica[s] = P.pensado[s];
  }
  if (F == 'danocp') for (const s of [...P.trocar]) { const c = item(s), r = cpCarta(c, P.fica[s], seta[s] || familia(c.nome), 5, true); if (!r || arredonda(r.v) >= 0) continue; P.trocar.splice(P.trocar.indexOf(s), 1); delete P.conj[s]; P.fica[s] = comoEsta(s); P.tag[s] = ['manter', 'Manter'] }
  /* uma guardada melhor do que a equipada vem antes de rolar ou de procurar outra; se ela já é do conjunto da build, não há o que trocar */
  P.minhas = minhasArcanas(); P.usar = {};
  for (const {c, nova} of P.minhas ? P.minhas.investir : []) if (nova && item(c.slot) && !jaEquipou(c)) {
    P.usar[c.slot] = c; P.tag[c.slot] = ['investir', 'Usar a guardada']; P.rolar = P.rolar.filter(x => x != c.slot);
    if (!P.conj[c.slot] || seta[c.slot] == c.conj) { P.trocar = P.trocar.filter(x => x != c.slot); delete P.conj[c.slot]; P.fica[c.slot] = guardadaCheia(c, P.minhas.quer) }
  }
  return P;
}
/* pelo CP só importa a carta ser da Season 2, que dá o dobro de pontos de deus por +: vale o conjunto da build, se for um deles, ou o que a pessoa mais tem */
function conjuntosCp() {
  const meta = conjuntoMeta(), tenho = (conjuntosDe(D.itens).find(x => SEASON2.includes(x[0])) || SEASON2)[0];
  return Object.fromEntries(D.itens.filter(x => x.slot > 40).map(c => { const f = familia(c.nome); return [c.slot, SEASON2.includes(f) ? f : SEASON2.includes(meta[c.slot]) ? meta[c.slot] : tenho] }));
}
/* maior meta que fecha sem atrapalhar as outras; pode ficar abaixo do nível de hoje se elas precisarem desses pontos */
function limite(n) {
  const antes = metas, nomes = n in antes ? Object.keys(antes) : [...Object.keys(antes), n];
  const custo = t => { metas = Object.fromEntries(nomes.filter(x => x != n || t).map(x => [x, x == n ? t : antes[x]])); return [faltaTotal(planejar()), pontos().passou] };
  const sem = custo(0), cabe = t => custo(t).every((x, i) => x <= sem[i]), fim = teto(n) + soma(D.itens.map(x => limiteItem(x.slot, n)));
  let v = [antes[n], sk(n).v].find(t => t && cabe(t));
  if (v) while (v < fim && cabe(v + 1)) v++;
  else for (v = sk(n).v; v > 1 && !cabe(v); v--);
  metas = antes; return v;
}

/* ---------- melhores atributos e chances ---------- */
/* O que é sorteio (soul bind e Manastone) compara sempre com os melhores da classe. As linhas de soul bind podem vir da
   Coreia (centenas de jogadores, alguns patches à frente); as pedras são do Global. Peça, aprimoramento, Theostone e
   Arcanas vêm da build em uso: o jogador escolhido ou, sem ele, os melhores do Global. */
const daCoreia = slot => melhores == 'coreia' && COREIA.classes[classe()] ? (slot ? COREIA.classes[classe()].slots[slot] : COREIA.classes[classe()]) : null;
const origem = slot => daCoreia(slot) ? 'coreia' : 'global';
const selo = de => de ? `<span class="selo ${de}" title="Comparado com os melhores ${de == 'coreia' ? 'da Coreia' : 'do Global'}">${de == 'coreia' ? 'Coreia' : 'Global'}</span>` : '';
const saiNoGlobal = n => Object.values(SORTEIO.soul_chance).some(t => t[n]);
function referencia(slot) {
  if (semComparar()) return null;
  const x = alvo && alvo.itens.find(i => i.slot == slot), g = (daClasse() || {slots: {}}).slots[slot], k = daCoreia(slot), t = SORTEIO.soul_chance[slot];
  const classeR = k ? {...(g || {mais: 0, god: [], pecas: []}), sub: k} : g;
  const R = x ? {...(classeR || {sub: x.sub.map(v => [v[0], 100])}), mais: x.mais, god: x.god.map(g => [g, 100]), pecas: [[x.nome, 100, x.img]]} : classeR;
  // fora: linhas que não saem no sorteio do Global (só da Coreia ou fixas da peça), então não viram objetivo
  return !R ? null : !t ? R : {...R, sub: R.sub.filter(v => t[v[0]]), fora: R.sub.filter(v => !t[v[0]])};
}
/* conjuntos de Arcana: "Bell of Vigor" é da família Vigor; o bônus vem com 2 e com 4 cartas */
const familia = nome => nome.split(' of ').pop();
function contar(l) { const c = {}; l.forEach(x => c[x] = (c[x] || 0) + 1); return Object.entries(c).sort((a, b) => b[1] - a[1]) }
const conjuntosDe = itens => contar(itens.filter(x => x.slot > 40).map(x => familia(x.nome)));
const cartaDaBuild = slot => Object.entries((B && B.cartas[slot]) || {}).sort((x, y) => y[1] - x[1]);
/* o conjunto a buscar é o da build. Os melhores podem usar um de defesa ou de PvP: nos focos de dano ele não tira do lugar o da pessoa, se o dela rende mais dano. Uma build que a própria pessoa montou vale sempre */
const danoConj = m => soma(contar(Object.values(m)).flatMap(([n, q]) => (JOGO.conjuntos[n] || []).filter(b => b[0] <= q).map(b => pctBonus(b[1]))));
let conjDe = {};
function conjuntoMeta() {
  const c = (B && B.conj) || {}, foco = focoCp(); if (!D || !B || B.minha || foco == 'cp' || !temDano()) return c;
  if (conjDe.D == D && conjDe.B == B) return conjDe.r;
  const meu = Object.fromEntries(D.itens.filter(x => x.slot > 40).map(x => [x.slot, familia(x.nome)])), a = danoConj(meu), b = danoConj(c), fica = a > b + .1; // menos de 0,1% não decide nada
  conjDe = {D, B, r: fica ? meu : c, nota: fica && Object.keys(c).length ? `Em ${B.nome} o conjunto é ${nomeConjuntos(contar(Object.values(c)))}. Como o foco é o dano, o seu fica: os bônus dele rendem ≈ ${pct(a)}, contra ${pct(b)}.` : ''}; return conjDe.r;
}
const notaConjunto = () => { conjuntoMeta(); return focoCp() != 'cp' && conjDe.D == D && conjDe.B == B && conjDe.nota || '' };
const linhaConjunto = ([n, q]) => `<div class="li"><span><b>${esc(n)}</b> <small>${q} carta${q > 1 ? 's' : ''}</small><br><small>${(JOGO.conjuntos[n] || []).map(([k, t]) => `<span class="${q >= k ? 'bom' : ''}">${k}: ${esc(t)}</span>`).join('<br>')}</small></span></div>`;
const nomeConjuntos = l => l.map(([n, q]) => `${q} ${n}`).join(' + ');
/* tentativas e custo médios para aprimorar, com o bônus que cada falha soma */
function custoAprimorar(it, ate) {
  const tabela = it.slot == 17 ? 'Belt_' + it.grau : it.slot == 22 ? 'Amulet_' + it.grau : it.slot >= 23 ? 'Rune_PvE_Unique' : `${it.grau}_${it.nivel}`;
  const passos = JOGO.aprimorar[tabela], r = {vezes: 0, kinah: 0}; if (!passos || passos.length < ate) return null;
  for (const [p, porFalha, kinah] of passos.slice(it.mais, ate)) {
    let resta = 1, v = 0; for (let c = p; resta > 0.0001; c = Math.min(100, c + porFalha)) { v += resta; resta *= 1 - c / 100 }
    r.vezes += v; r.kinah += v * kinah;
  }
  return r;
}
const milhoes = k => k >= 1e6 ? num(k / 1e6) + ' mi' : num(k / 1e3) + ' mil';
const uso = (lista, n) => ((lista || []).find(x => x[0] == n) || [n, 0])[1];
const bons = slot => ((referencia(slot) || {}).sub || []).filter(x => x[1] >= USO_BOM).map(x => x[0]);
/* quanto os melhores da classe caçam cada pedra: 1 é o que sairia ao acaso */
const DANO_DIRETO = ['Damage Boost', 'Weapon Damage Boost', 'Critical Damage Boost'], POUCOS = 8; // com poucos jogadores lidos, uma pedra rara não aparece; estas três valem para qualquer classe
function procura(cl = classe()) {
  const T = daClasse(cl);
  return T ? Object.entries(SORTEIO.pedra).map(([n, p]) => [n, Math.max((T.pedras[n] || 0) / p, T.n < POUCOS && DANO_DIRETO.includes(n) ? 2 : 0)]).sort((a, b) => b[1] - a[1]) : [];
}
const corPedra = (P, n) => !P.length ? '' : uso(P, n) >= PEDRA_BOA ? 'bom' : uso(P, n) < PEDRA_RUIM ? 'falta' : '';
/* sintonizar troca uma linha: sai do sorteio tudo o que a peça já tem, e o resto divide os 100% */
function chanceSoul(c, quer, skills = 0) {
  const t = SORTEIO.soul_chance[c.slot]; if (!t) return 0;
  const S = SORTEIO.skills_soul, porSkill = S.chance_total / (S.ativas.includes(c.slot) ? 12 : 10), tem = c.sub.map(x => x[0]);
  const livre = 100 - soma(tem.map(n => t[n] || 0)) - porSkill * c.skills.length;
  return 100 * (soma(quer.filter(n => !tem.includes(n)).map(n => t[n] || 0)) + porSkill * skills) / livre;
}
const chancePedra = quer => soma(quer.map(n => SORTEIO.pedra[n] || 0));
const umEm = p => p ? `1 em ${num(Math.max(1, Math.round(100 / p)))}` : '';
/* a linha que veio da pedra filosofal: sintonizar nunca troca ela */
const ehFixa = (c, n) => (c.fixa || []).includes(n);
/* linhas da peça que os melhores quase não usam */
/* a linha que vale tirar desta peça na meta de agora: a mesma resposta no cartão, na tabela da peça, nos Objetivos e em "Por qual linha começar" */
const trocaDe = c => trocasDaPeca(c, focoCp(), focoCp() == 'cp' ? null : pesosProntos())[0];
/* algumas peças têm linhas fixas (braceletes Ascension, Liberator, Pilgrim): nada do que elas têm está no sorteio. Sintonizar não adianta, tem que trocar a peça */
const trocarPeca = c => { const t = SORTEIO.soul_chance[c.slot] || {}; return c.sub.length > 0 && !c.sub.some(x => t[x[0]]) && bons(c.slot).some(n => t[n]) };
/* pedras que os melhores caçam: [texto, atributos]; os tipos de Damage Boost viram uma linha só */
function pedrasBoas() {
  const l = procura().filter(x => x[1] >= PEDRA_BOA).map(x => x[0]), boost = Object.keys(SORTEIO.pedra).filter(n => n.endsWith('Damage Boost'));
  const fora = boost.filter(n => !l.includes(n)), separadas = l.map(n => [n, [n]]); if (fora.length > 1) return separadas;
  return [...separadas.filter(x => !boost.includes(x[0])), [`Damage Boost (${fora.length ? 'menos ' + fora[0].replace(' Damage Boost', '') : 'qualquer tipo'})`, boost.filter(n => l.includes(n))]];
}

/* ---------- metas ---------- */
function mudouMeta() { gravar('metas', metas); ajustar(metas); desenhar(); pedirPlano() }
function mudarMeta(n, d) {
  aviso = ''; const max = limite(n); let v = (metas[n] || sk(n).v) + d;
  if (d > 0 && v > max) { aviso = `${n}: o máximo, junto com as outras metas, é ${max}.${trocas < 6 ? ' Para ir além, aceite trocar mais Arcanas, na página delas.' : ''}`; v = max }
  metas[n] = Math.max(1, v); mudouMeta();
}

/* ---------- objetivos ---------- */
function mudancas(b) {
  const livre = semComparar() || b > 4 ? null : daeLivre(), ficam = semComparar() || !D.dae || !D.dae[b] ? null : b > 4 ? proprio(b) : focoCp() == 'cp' ? daeCp() : livre !== undefined ? livre : plano && plano.abertos; if (!ficam) return null; // com foco em CP, a montagem é a que mais soma CP com os mesmos cristais
  const abertos = new Set(ficam), l = D.dae[b].filter(x => x.t != 'Start');
  return {fecha: l.filter(x => x.o && !abertos.has(x.id)), abre: l.filter(x => !x.o && abertos.has(x.id))};
}
/* quanto vale um nó, na mesma conta das missões; os atributos seguem o simulador do Assassino. A primeira linha que serve decide */
const VALOR_NO = [[/resist|tolerance/i, 1], [/^damage boost/i, 37], [/combat speed/i, 19], [/critical damage/i, 13], [/multi-hit/i, 5], [/attack|cooldown/i, 4], [/critical hit/i, 1], [/./, 0.5]];
const valorNo = x => { const t = x.ef[0] || x.nome; return x.t != 'SkillLevel' ? VALOR_NO.find(([re]) => re.test(t))[1] : metas[t.replace(/ \+1$/, '')] ? PESO_SKILL : 2 };
/* o que muda em cada tabuleiro e o saldo; como os quatro dividem os cristais, só vale a pena se a soma deles for positiva */
function trocasDae() {
  const l = ['1', '2', '3', '4'].map(b => ({b, ...mudancas(b)})).filter(m => m.fecha && m.fecha.length + m.abre.length);
  const F = focoCp(), cpNo = x => faixaCp() ? cpDosNos([x]).v : 0, vale = F == 'cp' ? cpNo : valorNo, ate = i => cpTrocaNos(l.slice(0, i).flatMap(m => m.abre), l.slice(0, i).flatMap(m => m.fecha)); // a mesma skill tem nós em mais de um tabuleiro: cada um conta o que soma depois dos anteriores
  l.forEach((m, i) => { m.abre.sort((x, y) => vale(y) - vale(x)); m.saldo = soma(m.abre.map(valorNo)) - soma(m.fecha.map(valorNo)); m.cp = faixaCp() ? {v: ate(i + 1) - ate(i), fora: [...new Set(m.abre.flatMap(x => cpDosNos([x]).fora))], det: `${m.abre.length} nós abrem, ${m.fecha.length} fecham`} : null });
  const cp = soma(l.map(m => m.cp ? m.cp.v : 0)), perde = F == 'danocp' && arredonda(cp) < 0;
  return {l, cp, perde, rende: F == 'cp' ? arredonda(cp) > 0 : soma(l.map(m => m.saldo)) > 0 && !perde};
}
const contarNos = l => contar(l.map(x => x.ef[0] || x.nome)).map(([k, v]) => [v > 1 ? `${v}× ${k}` : k, (sk(k.replace(/ \+1$/, '')) || {}).i]);
const resumoNos = l => contarNos(l).map(x => x[0]).join(', ');
function missoes() {
  const P = planoArcanas(), L = [], F = focoCp(), seta = P.seta; if (semComparar()) return {L, P};
  /* onde: o que o passo muda (a skill, a peça, a carta ou o tabuleiro). sai e entra: listas de [texto, imagem].
     ganho e facil (0 a 100) só ordenam; chance é a de cada tentativa, quando há sorteio */
  const add = (id, onde, verbo, sai, entra, {info = '', ganho = 10, facil = 100, de = '', chance = 0, cp = null, abre = 0} = {}) => L.push({id, onde, verbo, sai, entra, info, ganho, facil, chance, cp, abre, de: alvo && ['ap', 'tp'].includes(id.split(':')[0]) ? '' : de,
    acao: `${onde.nome}: ${verbo.toLowerCase()} ${sai.map(x => x[0]).join(', ')}`.trim(), alvo: entra.map(x => x[0]).join(', ') || info});
  const daPeca = c => ({k: 'p:' + c.slot, slot: c.slot, nome: PECA[c.slot], sub: `${c.nome} +${c.mais}`, img: c.img, grau: c.grau});
  const comIcone = (n, v) => [n + (v ? ' ' + v : ''), (sk(n) || {}).i], texto = l => l.map(n => [n]);
  const pts = pontos(), passos = Object.fromEntries(pts.passos.map(x => [x.n, x])), fila = Object.keys(metas), nv = q => `+${q} ${q > 1 ? 'níveis' : 'nível'}`;
  const ondeSk = (n, nivel) => ({k: 'sk:' + n, skill: n, nome: n, sub: sk(n).c == 'Passive' ? 'Passiva' : 'Skill', img: sk(n).i, nivel});
  if (F == 'cp' && faixaCp()) { // usar os pontos livres onde mais somam ou, se render mais, repartir todos de novo
    const ja = Object.fromEntries(comPontos().filter(s => pontosDe(s.n)).map(s => [s.n, pontosDe(s.n)])), v = pts.livres ? gastarCp(ja, pts.livres) : ja, sobe = Object.keys(ja).filter(n => v[n] > ja[n]), V = divisaoCp();
    if (V.cp - cpSeMudar(Object.fromEntries(sobe.map(n => [n, v[n] - ja[n]]))) >= 100) add('sk:cp', {k: 'sk:cp', nome: 'Pontos de skill', sub: 'os mesmos pontos, em outras skills', img: sk(V.l.find(x => x[2] > x[1])[0]).i}, 'Repartir', [], [['de novo']], {info: 'os níveis estão na página Skills', cp: {v: V.cp, fora: [], det: 'mais especializações abertas e níveis altos'}});
    else for (const n of sobe) { const q = v[n] - ja[n]; add('sk:' + n, ondeSk(n, [sk(n).v, sk(n).v + q]), 'Usar pontos livres', [], [[nv(q)]], {info: 'é onde os seus pontos livres mais somam', cp: cpSkill(n, q)}) }
  }
  else if (F != 'cp') for (const n of fila) {
    const s = sk(n); if (!s || cumprida(n)) continue;
    const bonus = Math.max(0, metas[n] - MAX_PONTOS) - nosAbertos(n) - deItens(n), x = passos[n], vez = (fila.length - fila.indexOf(n)) / 10; // empate: a ordem das metas decide
    const falta = bonus > 0 ? `${bonus > 1 ? `os outros ${bonus} vêm` : 'o outro vem'} das Arcanas, das peças ou do Daevanion` : ''; // esses já são missões das cartas e peças: aqui só entram os pontos
    if (x) add('sk:' + n, ondeSk(n, [s.v, metas[n]]), 'Passar pontos', x.tira.map(([d, k]) => comIcone(d, '−' + k)), [[nv(x.sobe)]], {info: [x.livres ? `usa ${x.livres} ponto${x.livres > 1 ? 's' : ''} livre${x.livres > 1 ? 's' : ''}` : '', x.falta ? 'sem pontos sobrando' : '', falta].filter(Boolean).join(' · '), ganho: PESO_SKILL * x.sobe + vez, facil: x.falta ? 30 : 100, cp: cpSkill(n, x.sobe - x.falta, x.tira)});
  }
  const niveis = s => soma(Object.entries(P.fica[s]).map(([n, v]) => metas[n] ? Math.max(0, v - doItem(item(s), n)) : 0)); // os que a carta ganha nas skills das metas
  const quero = contar(Object.values(seta)), tenho = conjuntosDe(D.itens), [forte, quantas] = quero[0] || ['', 0], jaTem = uso(tenho, forte), faltam = quantas - jaTem; // o bônus de 4 vale para a carta que falta
  for (const s of P.rolar) { const c = item(s), a = P.fica[s], k = Object.keys(a); add('rol:' + s, daPeca(c), 'Rolar', k.filter(n => a[n] < doItem(c, n)).map(n => comIcone(n)), k.filter(n => a[n] > doItem(c, n)).map(n => comIcone(n, '+' + a[n])), {info: 'passa níveis de uma skill para outra, na mesma carta', ganho: PESO_SKILL * niveis(s), facil: 60, cp: cpCarta(c, a, familia(c.nome), c.mais)}) }
  for (const s of P.trocar) {
    const c = item(s), nova = seta[s], outra = nova && nova != familia(c.nome), conta = outra && nova == forte && quantas >= 4 && jaTem < 4, sobe = niveis(s);
    const info = F == 'cp' ? (c.grau != 'Unique' ? 'a dourada nasce com mais skills e mais pontos de deus' : 'as da Season 2 dão 2 pontos de deus por +, em vez de 1') : conta ? `conjunto ${forte}: você tem ${jaTem} de ${quantas} cartas` : outra ? `para o conjunto ${nova}` : nova ? `a sua já é ${nova}: o que muda são as skills` : '';
    add('tr:' + s, daPeca(c), 'Trocar a carta', outra ? [[`${familia(c.nome)}`, c.img]] : [], [...(nova ? [[outra ? `Carta ${nova}` : `Outra carta ${nova}`, imgCarta(s, nova)]] : []), ...Object.entries(P.fica[s]).map(([n, v]) => comIcone(n, '+' + v))], {info, ganho: PESO_SKILL * sobe + (conta ? PESO_CONJUNTO / faltam : 0) || 10, facil: 25, cp: cpCarta(c, P.fica[s], nova || familia(c.nome), 5, true)});
  }
  for (const [s, n] of P.pecas) { const p = chanceSoul(item(s), [], 1), c = item(s), [sai] = c.sub.filter(x => !ehFixa(c, x[0])).sort((a, b) => cpLinha(a[0], numero(a[1])) - cpLinha(b[0], numero(b[1]))), cp = cpSkill(n); if (cp && sai) { cp.v -= cpLinha(sai[0], numero(sai[1])); cp.det += `, no lugar da linha que menos soma (${sai[0]})` } add('pc:' + s + n, daPeca(item(s)), 'Sintonizar uma skill', [], [comIcone(n, '+1')], {chance: p, ganho: PESO_SKILL, facil: p, cp}) }
  const procuradas = procura(), boas = pedrasBoas(), chance = chancePedra(boas.flatMap(x => x[1])), W = F == 'cp' ? null : pesosProntos();
  for (const c of D.itens.filter(x => x.slot < 40)) {
    const R = referencia(c.slot), onde = daPeca(c);
    if (trocarPeca(c)) { const [nome, , img] = R.pecas[0] || ['outra do mesmo tipo']; add('tp:' + c.slot, onde, 'Trocar a peça', [], [[nome, img]], {info: `que dê ${bons(c.slot).slice(0, 3).join(', ')}`, ganho: 100, facil: 20, de: origem(c.slot), cp: cpTroca(c, nome)}); continue }
    const r = trocasDaPeca(c, F, W)[0]; // uma linha por peça, a que mais rende por tentativa
    if (r) add('sb:' + c.slot, onde, 'Sintonizar', texto([r.x.n]), texto(r.aceita.slice(0, 4).map(y => y.n)), {info: r.aceita.length > 4 ? `ou mais ${r.aceita.length - 4}` : '', chance: r.p, ganho: W ? PESO_PCT * r.dDano : r.dDano, facil: r.p, de: F == 'cp' ? '' : origem(c.slot), cp: {v: r.dCp, fora: [], det: 'Na média das linhas em que vale parar, todas no valor máximo'}});
    const ate = Math.min(c.max || 0, (R || {}).mais || 0);
    if (ate > c.mais) { const k = custoAprimorar(c, ate), q = ate - c.mais; add('ap:' + c.slot, onde, 'Aprimorar', [['+' + c.mais]], [['+' + ate]], {info: k ? `cerca de ${Math.round(k.vezes)} tentativa${k.vezes >= 1.5 ? 's' : ''}, ${milhoes(k.kinah)} de Kinah` : '', ganho: q * (PESO_NIVEL[c.slot] || 4), facil: k ? 100 * q / k.vezes : 50, de: 'global', cp: cpNivel(c, c.mais, ate)}) }
    if (podeAmplificar(c)) { const a = c.ampl || 0; add('am:' + c.slot, onde, 'Amplificar', [['+' + a]], [['+' + (a + 1)]], {info: `vai até +${c.maxAmpl}`, ganho: GANHO_AMPL(c), facil: 50, cp: cpNivel(c, c.mais + a, c.mais + a + 1)}) }
    const ruins = [...new Set(c.mg.map(x => x[0]).filter(n => boas.length && uso(procuradas, n) < PEDRA_RUIM))], T = trocaPedras(c, F == 'cp' ? null : boas.flatMap(x => x[1])), cpPedras = l => T && {v: soma(l.map(x => T.media - (pesoCp(x[0]) || 0) * numero(x[1]))), fora: [], det: `${l.length} pedra${l.length > 1 ? 's' : ''}, na média das que valem parar, no maior valor`};
    if (F == 'cp') { if (T.sai.length) add('mg:' + c.slot, onde, 'Trocar pedra', T.sai.map(x => [x.n, x.i]), texto(T.boas.map(x => x.n)), {info: T.sai.length > 1 ? 'uma de cada vez' : '', chance: T.p, facil: T.p / T.sai.length, cp: cpPedras(T.sai.map(x => [x.n, x.v]))}) }
    else if (ruins.length) add('mg:' + c.slot, onde, 'Trocar pedra', ruins.map(n => [n, c.mg.find(x => x[0] == n)[2]]), texto(boas.map(x => x[0])), {chance, ganho: PESO_PEDRA * ruins.length, facil: chance, de: 'global', cp: cpPedras(c.mg.filter(x => ruins.includes(x[0])))});
  }
  for (const [s, c] of Object.entries(P.usar)) { const x = P.minhas.investir.find(y => y.c == c), eq = item(s); add('us:' + s, daPeca(eq), 'Usar a guardada', [[familia(eq.nome), eq.img]], [[`${c.conj} +${c.mais}`, imgCarta(+s, c.conj)], ...c.skills.filter(k => metas[k.n]).map(k => comIcone(k.n, '+' + k.v))], {info: (x.passa > c.mais ? `aprimore antes: passa a atual no +${x.passa}` : 'já rende mais do que a atual') + (F == 'cp' || x.passaCp <= x.passa ? '' : x.passaCp > c.max ? ', mas o CP fica menor' : `, e no CP só no +${x.passaCp}`), ganho: x.ganho, facil: 70, cp: faixaCp() ? {v: x.cp, fora: [], det: `A guardada no +${c.max}, perto da que você usa hoje`} : null}) }
  const investe = s => P.minhas && P.minhas.investir.find(x => !x.nova && x.c.slot == s); // com as cartas lidas do jogo, o ganho é o medido entre elas; a EXP não se perde quando a carta vira material
  for (const c of D.itens.filter(x => x.slot > 40 && !P.usar[x.slot] && x.mais < (x.max || 5) && (F == 'cp' || !P.trocar.includes(x.slot) || investe(x.slot)))) add('en:' + c.slot, daPeca(c), 'Aprimorar', [['+' + c.mais]], [['+' + (c.max || 5)]], {info: investe(c.slot) ? 'a que mais vale entre as que você tem' : '', ganho: investe(c.slot) ? investe(c.slot).ganho : PESO_SKILL * ((c.max || 5) - c.mais), facil: 60, cp: cpCartaMais(c, (c.max || 5) - c.mais)});
  const dae = trocasDae(); foraDoFoco = dae.perde ? 1 : 0;
  if (dae.rende && F == 'cp') for (const {b, fecha, abre, cp} of dae.l) add('dae:' + b, {k: 'dae:cp', tabu: dae.l[0].b, nome: 'Daevanion', sub: 'os quatro dividem os cristais'}, D.tabuleiros[b], contarNos(fecha), contarNos(abre), {info: cp.v < 0 ? 'libera cristais para os outros' : '', cp, abre: abre.length});
  else if (dae.rende) for (const {b, fecha, abre, saldo, cp} of dae.l) add('dae:' + b, {k: 'dae:' + b, tabu: b, nome: D.tabuleiros[b], sub: 'Tabuleiro do Daevanion'}, !abre.length ? 'Fechar' : fecha.length ? 'Trocar nós' : 'Abrir', contarNos(fecha), contarNos(abre), {info: !abre.length ? 'libera cristais para os outros tabuleiros' : fecha.length ? '' : 'com cristais livres', ganho: Math.max(5, saldo), facil: 100, cp});
  for (const b of PROPRIOS) { const t = trocaPropria(b); if (t && t.perde) foraDoFoco++; if (t && t.rende) add('dae:' + b, {k: 'dae:' + b, tabu: b, nome: D.tabuleiros[b], sub: 'Tabuleiro do Daevanion, com cristais próprios'}, !t.fecha.length ? 'Abrir' : 'Trocar nós', contarNos(t.fecha), contarNos(t.abre), {info: t.fecha.length ? '' : 'com cristais livres', ganho: Math.max(5, PESO_PCT * t.dano), facil: 100, cp: t.cp, abre: t.abre.length}) }
  missoesPan(add);
  missoesTit(add);
  missoesGen(add);
  return {L: focar(L), P};
}
const tipo = x => x.id.split(':')[0], categoria = x => Object.keys(CATEGORIAS).find(c => CATEGORIAS[c].includes(tipo(x)));
/* uma missão por skill, peça, carta ou tabuleiro, com todos os passos dela; o melhor passo vem primeiro */
function grupos(L) {
  const G = {};
  for (const x of L) (G[x.onde.k] ||= {...x.onde, cat: categoria(x), passos: []}).passos.push(x);
  const antes = x => tipo(x) == 'us' ? 2 : +(x.verbo == 'Aprimorar' && x.onde.slot > 40); // a carta ganha um nível de skill ao aprimorar: rolar vem depois
  return Object.values(G).map(g => { g.passos.sort((a, b) => (porCp() || g.cat == 'Daevanion' && focoCp() == 'cp' ? (b.cp ? b.cp.v : -1e9) - (a.cp ? a.cp.v : -1e9) : 0) || antes(b) - antes(a) || b.ganho * b.facil - a.ganho * a.facil); return g });
}
const porCp = () => ordem == 'cp' && !!faixaCp();
const ganhoDe = g => soma(g.passos.map(x => x.ganho));
const NOTAS = {recomendada: g => Math.max(...g.passos.map(x => x.ganho * x.facil)), ganho: ganhoDe, cp: melhorCp, facil: g => Math.max(...g.passos.map(x => x.facil)),
  peca: g => -100 * Object.keys(CATEGORIAS).indexOf(g.cat) - (g.slot < 40 ? ORDEM_PECAS.indexOf(g.slot) : g.slot || 0)};
/* "Minha ordem" parte da recomendada; a lista guardada tem o nome da missão ou, nas antigas, o de um passo dela */
function ordenar(l) {
  const nota = NOTAS[ordem == 'cp' && !porCp() ? 'recomendada' : ordem] || NOTAS.recomendada, peso = g => { const i = ORDEM_PECAS.indexOf(g.slot); return i < 0 ? 99 : i }, r = [...l].sort((a, b) => nota(b) - nota(a) || peso(a) - peso(b)); if (ordem != 'minha') return r;
  const minha = Object.values(ler('minhaOrdem', [])).flat(), lugar = g => { const i = [g.k, ...g.passos.map(x => x.id)].map(k => minha.indexOf(k)).filter(i => i >= 0); return i.length ? Math.min(...i) : minha.length };
  return r.sort((a, b) => lugar(a) - lugar(b));
}
/* na ordem recomendada, as primeiras são a melhor de cada área; nas outras ordens vale só a lista */
function variar(l) {
  if (ordem != 'recomendada' || focoCp() == 'cp') return l;
  const frente = Object.keys(CATEGORIAS).map(c => l.find(g => g.cat == c)).filter(Boolean).sort((a, b) => l.indexOf(a) - l.indexOf(b)).slice(0, PRINCIPAIS);
  return [...frente, ...l.filter(g => !frente.includes(g))];
}
function mover(k) {
  const l = ordenar(grupos(missoes().L)), t = l.map(g => g.k), vejo = l.filter(g => !cat || g.cat == cat).map(g => g.k), antes = vejo[vejo.indexOf(k) - 1];
  if (antes) { t.splice(t.indexOf(k), 1); t.splice(t.indexOf(antes), 0, k); gravar('minhaOrdem', t) }
}
function verMissao(k) {
  const g = grupos(missoes().L).find(g => g.k == k); if (!g) return;
  irPara(g.cat); if (g.skill) skill = g.skill; else if (g.tabu) tabu = g.tabu; else if (g.pan) panTipo = g.pan; else if (g.slot) ACOES.peca(g.slot);
}
/* depois de cada leitura: o que sumiu e mudou no personagem foi concluído; o que voltou sai da lista. Se foi a build que mudou, não conta */
function conferir(antes, mudou) {
  const agora = new Set(missoes().L.map(x => x.id)), mexidas = new Set(mudou.map(m => m.k));
  concluidas = concluidas.filter(x => !agora.has(x.id));
  for (const {id, acao, alvo, onde} of antes) if (!agora.has(id) && (mexidas.has(onde.k) || mexidas.has(id)) && !concluidas.some(y => y.id == id)) concluidas.unshift({id, acao, alvo});
  concluidas = concluidas.slice(0, 60); gravar('concluidas', concluidas);
}

/* ---------- telas ---------- */
const linha = (n, v, cls = '', img = '', g = '') => `<div class="li">${img ? `<img class="${g}" src="${esc(img)}" alt="">` : ''}<span>${esc(n)}</span><b class="${cls}">${esc(v)}</b></div>`;
const painel = (titulo, corpo) => `<div class="painel"><h2>${titulo}</h2>${corpo}</div>`;
const cartao = (c, sel, tag, extra = '') => `<div class="carta g-${esc(c.grau || '')} ${c.slot == sel ? 'sel' : ''}" data-a="peca" data-v="${c.slot}" data-dica="${c.slot}"><img src="${esc(c.img)}" alt=""><div>${PECA[c.slot] || 'Peça ' + c.slot} +${c.mais}</div>${extra}${tag ? `<span class="tag ${tag[0]}">${tag[1]}</span>` : ''}</div>`;
const porSlot = f => D.itens.filter(f).sort((a, b) => a.slot - b.slot);
const faixaTrocas = () => `<div class="fila"><small>Arcanas que aceito trocar:</small>${[[0, 'nenhuma'], [1, 'uma'], [6, 'várias']].map(([k, t]) => bt('trocas', k, t, 'mini op ' + (trocas == k ? 'sel' : ''))).join('')}</div>`;
const etiquetas = (l, cls, max) => l.slice(0, max).map(([t, i]) => `<span class="at ${cls}">${i ? `<img src="${esc(i)}" alt="">` : ''}${esc(t)}</span>`).join('') + (l.length > max ? `<span class="at" title="${esc(l.slice(max).map(x => x[0]).join(', '))}">mais ${l.length - max}</span>` : '');
const SETA = '<svg class="seta" viewBox="0 0 24 24" aria-label="vira"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';
/* semSelo: o CP já aparece ao lado, no total da missão */
const umPasso = (x, max, chance, semSelo = false) => { const cp = focoCp() == 'cp', diz = [chance && x.chance ? `${num(x.chance)}% por tentativa` : '', x.info, cp && x.cp && ['ap', 'am', 'en', 'us', 'tr'].includes(tipo(x)) ? x.cp.det : ''].filter(Boolean).join(' · '); return `<div class="passo"><b>${esc(x.verbo)}</b>${etiquetas(x.sai, 'sai', max)}${x.sai.length && x.entra.length ? SETA : ''}${etiquetas(x.entra, 'entra', max)}${diz ? `<small>${esc(diz)}</small>` : ''}${semSelo ? '' : seloPasso(x)}${selo(x.de)}</div>` };
/* o que a missão rende: as barrinhas ou, com foco em CP, o total dela */
const pesoMissao = g => focoCp() != 'cp' ? barrasGanho(ganhoDe(g)) : g.passos.some(x => x.cp) ? seloCp({v: somaCp(g), fora: [...new Set(g.passos.flatMap(x => x.cp && x.cp.fora || []))], min: g.passos.length == 1 && g.passos[0].cp.min, det: g.passos.length == 1 ? g.passos[0].cp.det : ''}, 'maior') : seloPasso(g.passos[0]);
const nivelGanho = v => v >= 90 ? 'alto' : v >= 40 ? 'médio' : 'baixo';
const barrasGanho = v => { const n = nivelGanho(v); return `<span class="ganho ${n == 'alto' ? 'bom' : n == 'médio' ? 'meio' : ''}" title="Quanto isto rende perto das outras melhorias"><i></i><i class="${n == 'baixo' ? 'nao' : ''}"></i><i class="${n == 'alto' ? '' : 'nao'}"></i>ganho ${n}</span>` };
const DADO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01"/></svg>';
const sorte = x => x.chance ? `<span class="acaso" title="Chance de cada tentativa dar certo">${DADO}${num(x.chance)}%</span>` : x.facil == 100 ? '<span class="acaso certo" title="Não depende de sorte">✔ sem sorteio</span>' : '';
/* tipo: grande (a principal), lado (as três seguintes) ou linha (o resto) */
function missao(g, i, tipo, sobe) {
  const grande = tipo == 'grande', cabem = grande ? 3 : 1, semSelo = focoCp() == 'cp' && g.passos.length == 1, resto = g.passos.length - cabem;
  return `<div class="missao ${tipo} a-${g.cat}" data-a="ver" data-v="${esc(g.k)}"><div class="figura g-${esc(g.grau || '')}" ${g.slot ? `data-dica="${g.slot}"` : ''}>${g.img ? `<img src="${esc(g.img)}" alt="">` : icone(g.cat)}<em>${i + 1}</em></div>
    <div class="corpo">${tipo == 'linha' ? '' : `<small class="rotulo">${grande ? 'Missão principal · ' : ''}${g.cat}</small>`}<div class="nome"><button type="button" title="Abrir em ${g.cat}">${esc(g.nome)}</button><small>${esc(g.sub)} ${g.slot ? estrelas(item(g.slot)) : ''}</small></div>
      ${g.nivel ? `<div class="nivel"><b>${g.nivel[0]}</b><div class="barra"><i style="width:${Math.min(100, 100 * g.nivel[0] / g.nivel[1])}%"></i></div><b class="bom">${g.nivel[1]}</b></div>` : ''}
      ${g.passos.slice(0, cabem).map(x => umPasso(x, tipo == 'lado' || g.k == 'dae:cp' ? 4 : 6, grande, semSelo)).join('')}${resto > 0 ? `<small>e mais ${resto} ${resto > 1 ? 'ajustes' : 'ajuste'}</small>` : ''}</div>
    <div class="peso">${pesoMissao(g)}${focoCp() == 'cp' && resto > 0 ? `<small>em ${g.passos.length} passos</small>` : sorte(g.passos[0])}${sobe ? bt('mover', g.k, '↑', 'mini fraco', i ? 'title="Subir"' : 'disabled') : ''}</div></div>`;
}
const convite = t => `<div class="painel convite"><p>${t}</p>${bt('janela', 'meta', 'Escolher a meta', 'mini')}</div>`;
function telaObjetivos() {
  if (semComparar()) return convite('Você está vendo só o personagem. Os objetivos aparecem quando há uma meta.');
  const {L, P} = missoes(), F = focoCp(), cp = F == 'cp', tudo = ordenar(grupos(L)), metasSk = Object.keys(metas).filter(sk), l = cat ? tudo.filter(g => g.cat == cat) : variar(tudo), feitas = concluidas.filter(x => !cat || categoria(x) == cat);
  const filtro = (c, t, q) => bt('cat', c, `${t} <small>${q}</small>`, 'mini op ' + ((cat || '') == c ? 'sel' : ''), `aria-pressed="${(cat || '') == c}"`), sobe = ordem == 'minha';
  let h = `<div class="fila ordem">${filtro('', 'Tudo', tudo.length)}${Object.keys(CATEGORIAS).map(c => filtro(c, c, tudo.filter(g => g.cat == c).length)).join('')}<label><small>Ordem</small> <select id="ordem">${Object.entries(ORDENS).filter(([k]) => k == 'cp' ? faixaCp() : k != 'ganho' || !cp).map(([k, t]) => `<option value="${k}" ${ordem == k || cp && ordem == 'ganho' && k == 'cp' ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>`;
  if (cp && !cat) h += resumoCp(tudo);
  if (!metasSk.length && !cp) h += `<div class="painel">Escolha suas metas de skill para montar as missões de Skills, Arcanas e Daevanion. ${bt('aba', 'Skills', 'Escolher metas', 'mini')}</div>`;
  if (P.falta.length && !cp) h += `<div class="painel falta">Estas metas não fecham juntas: ${P.falta.map(([x, v]) => `${esc(x)} (faltam ${v})`).join(', ')}. ${bt('aba', 'Skills', 'Ajustar metas', 'mini')}</div>`;
  if (l.length > PRINCIPAIS && !cat && ordem == 'recomendada') h += `<h2 class="antes">Comece por estas <small>${cp ? 'as que mais sobem o CP, contando a chance de cada uma' : 'a melhor de cada área'}</small></h2>`;
  if (l.length) h += `<div class="topo">${missao(l[0], 0, 'grande', sobe)}${l.length > 1 ? `<div class="lados">${l.slice(1, PRINCIPAIS).map((g, i) => missao(g, i + 1, 'lado', sobe)).join('')}</div>` : ''}</div>`;
  else h += (cat || 'Equipamento') == 'Equipamento' && !daClasse() && !alvo ? '<div class="painel">Ainda não tenho o padrão desta classe. Escolha um jogador como meta.</div>' : `<div class="painel bom">${cp ? 'Nada aqui sobe o Combat Power agora.' : 'Nada pendente.'}</div>`;
  const resto = l.slice(PRINCIPAIS, todas ? undefined : MISSOES);
  if (resto.length) h += `<h2 class="depois">Depois destas <small>contando ${cp ? 'o CP' : 'o ganho'} e o quanto é fácil</small></h2><div class="fileira">${resto.map((g, i) => missao(g, i + PRINCIPAIS, 'linha', sobe)).join('')}</div>`;
  if (l.length > MISSOES) h += `<p>${bt('todas', '', todas ? `Mostrar só as ${MISSOES} primeiras` : `Mostrar todas as ${l.length}`, 'fraco')}</p>`;
  h += notaFora();
  if (feitas.length) h += `<details class="painel"><summary>Concluídas (${feitas.length})</summary>${feitas.map(x => `<div class="obj feito"><span>${esc(x.acao)} <small>→</small> <span class="bom">${esc(x.alvo)}</span></span></div>`).join('')}</details>`;
  return h + `<details class="painel"><summary>Como a ordem é calculada</summary><ul>${cp ? '<li><b>Combat Power:</b> o que cada melhoria soma, na estimativa explicada em "Como o CP é calculado". O que não tem CP medido vai para o fim.</li>' : '<li><b>Ganho:</b> o quanto os melhores usam o que falta em você, ou quantos níveis das suas metas entram.</li>'}<li><b>Chance:</b> a de cada tentativa dar certo. O que não tem sorteio, como passar pontos, vem antes.</li><li><b>Empate:</b> vem primeiro a peça que mais pesa no dano: arma, secundária, colar, brincos e anéis.</li>${cp ? '' : `<li>Na ordem recomendada, as ${PRINCIPAIS} primeiras são a melhor de cada área.</li>`}${F == 'danocp' ? '<li>Com esta meta, o que baixaria o Combat Power fica de fora.</li>' : ''}</ul></details>${cp || !faixaCp() ? '' : `<div class="painel solto">${comoCp()}</div>`}`;
}

/* ampliação da peça (depois do máximo): uma estrela por nível, no formato da do Illume. Com vagas, as que ainda cabem ficam apagadas */
const ESTRELA = '<svg viewBox="0 0 24 24"><path d="M12 1l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/></svg>';
function estrelas(c, vagas = false) {
  const n = (c && c.ampl) || 0, max = vagas && c.mais >= (c.max || 99) ? Math.max(n, c.maxAmpl || 0) : n; if (!max) return '';
  return `<span class="ampl" role="img" aria-label="ampliado +${n}" title="ampliado +${n}${c.maxAmpl ? `, vai até +${c.maxAmpl}` : ''}">${ESTRELA.repeat(n)}${max > n ? `<span class="vaga">${ESTRELA.repeat(max - n)}</span>` : ''}</span>`;
}

/* ---------- aba Personagem ---------- */
const LADOS = [[1, 2, 19, 3, 4, 5, 6, 7, 8], [10, 11, 12, 13, 14, 15, 16, 17, 22, 23, 24]], CARTAS = [41, 42, 43, 44, 45, 46], SO_COREIA = [[9, 18, 20, 25, 26], [47, 48, 49, 50]];
const quadroPeca = (s, ordem = []) => { const c = item(s); return c ? `<button type="button" class="peca g-${esc(c.grau || '')}" data-peca="${s}" aria-label="${esc(`${PECA[s]}: ${c.nome} +${c.mais}${c.ampl ? `, ampliado +${c.ampl}` : ''}`)}">${c.img ? `<img src="${esc(c.img)}" alt="">` : esc(PECA[s])}<i>+${c.mais}</i>${estrelas(c)}${ordem.includes(s) ? `<em>${ordem.indexOf(s) + 1}</em>` : ''}</button>` : `<div class="peca" title="${PECA[s]} vazio"></div>` };
function telaPersonagem() {
  const p = D.perfil, sem = semComparar(), T = sem ? null : daClasse(), {L} = coreano() ? {L: []} : missoes(), cps = ler('cps', []), desde = cps.length > 1 && p.cp - cps[0].cp;
  const primeiras = ordenar(grupos(L)).filter(g => g.cat == 'Equipamento').map(g => g.slot).slice(0, 5); // peças para mexer antes
  const quadro = s => quadroPeca(s, primeiras);
  const extras = (D.extras || []).map(x => `<div class="peca" title="${esc(`${x.tipo}: ${x.nome}`)}"><img src="${esc(x.img)}" alt="${esc(x.nome)}"></div>`).join('');
  const direita = [...LADOS[1], ...SO_COREIA[0].filter(item)].map(quadro), sobram = direita.length % 3; if (sobram) direita.splice(-sobram, 0, '<span aria-hidden="true"></span>'.repeat(3 - sobram)); // a última linha encosta na ponta direita, espelho das asas e do pet
  const ref = alvo ? alvo.cp : T && T.cp, porta = !coreano() && JOGO.masmorras.find(([cp]) => cp > p.cp);
  const mostra = coreano() ? COREIA.classes[p.classe] : sem ? null : daCoreia(), tabela = (mostra || T || {}).linhas || [];
  let h = `<div class="painel boneco"><div class="pecas">${LADOS[0].map(quadro).join('')}${extras}</div>
    <div class="retrato">${p.img ? `<div class="aro"><img src="${esc(p.img)}" alt=""></div>` : ''}<h2>${esc(p.nome)}</h2><small>${esc([p.classe, 'nível ' + p.nivel, p.servidor].join(' · '))}</small>${p.legiao ? `<small>${esc(p.legiao)}</small>` : ''}${p.titulo ? `<small class="titulo">${esc(p.titulo)}</small>` : ''}
      <b class="cp">${p.cp ? num(p.cp) : '—'}</b><small>Combat Power${desde ? ` · ${desde > 0 ? '+' : ''}${num(desde)} desde ${cps[0].d.split('-').reverse().slice(0, 2).join('/')}` : ''}</small>
      ${ref && p.cp ? `<div class="barra"><i style="width:${Math.min(100, 100 * p.cp / ref)}%"></i></div><small>${num(100 * p.cp / ref)}% ${alvo ? 'de ' + esc(alvo.nome) : `da média dos melhores da classe em ${dia(CLASSES.quando)}`} (${num(ref)})</small>` : ''}</div>
    <div class="pecas">${direita.join('')}</div><div class="pecas cartas6">${[...CARTAS, ...SO_COREIA[1].filter(item)].map(quadro).join('')}</div>${primeiras.length ? '<small class="legenda">Os números mostram por onde começar, na ordem escolhida em Objetivos.</small>' : ''}</div>`;
  const minhas = contar(D.itens.flatMap(x => x.sub.map(v => v[0]))), chaves = tabela.filter(x => saiNoGlobal(x[0])).slice(0, 6);
  h += '<div class="dois">' + (sem && !coreano() ? painel('Linhas de soul bind', '<small>quantas vezes cada atributo aparece nas peças</small><div class="soma-soul">' + Object.entries(minhas).map(([, [n, q]]) => `<span class="at">${esc(n)} <b>${q}×</b></span>`).join('') + '</div>') : chaves.length ? painel(`O que mais importa para ${esc(p.classe)}`, `<small>quantas linhas de soul bind: ${visita() ? esc(p.nome) : 'você'} / média dos melhores</small> ${selo(mostra ? 'coreia' : 'global')}` + chaves.map(([n, q]) => { const v = uso(minhas, n); return `<div class="medida"><span>${esc(n)}</span><div class="barra"><i style="width:${Math.min(100, 100 * v / q)}%"></i></div><b class="${v >= q * 0.8 ? 'bom' : 'falta'}">${v} / ${num(q)}</b></div>` }).join('') + (coreano() ? '' : `<p>${bt('aba', 'Equipamento', 'Ver em que peças cada uma sai', 'link')}</p>`)) : '');
  const tenho = conjuntosDe(D.itens), altas = D.skills.filter(s => s.c != 'Dp').sort((a, b) => b.v - a.v).slice(0, 8);
  h += painel('Skills mais altas', `<div class="mini-skills">${altas.map(s => slotSkill(s.n, {nivel: s.v})).join('')}</div><h4>Conjuntos de Arcana</h4>${tenho.filter(x => x[1] > 1).map(([n, q]) => `<div class="li"><span>${esc(n)}<br><small>${esc((JOGO.conjuntos[n] || []).filter(b => b[0] <= q).map(b => b[1]).join(' · '))}</small></span><b>${q} cartas</b></div>`).join('') || '<small>Nenhum bônus ativo.</small>'}${porta ? `<h4>Próxima masmorra</h4><div class="li"><span>${esc(porta[1])}</span><b>faltam ${num(porta[0] - p.cp)}</b></div>` : ''}`) + '</div>';
  return h + telaDiferencaCp() + telaAtributos();
}

/* os atributos do personagem, separados entre os básicos e os dos deuses; com um jogador escolhido, mostra o dele ao lado */
function telaAtributos() {
  if (!D.atributos || !D.atributos.length) return '';
  const dele = Object.fromEntries(((alvo && alvo.atributos) || []).map(a => [a[0], a[1]])), deus = n => (n.match(/ \[(.+)\]$/) || [])[1];
  const grupo = (titulo, dica, l) => { const max = Math.max(1, ...l.map(a => Math.max(a[1], dele[a[0]] || 0))); return !l.length ? '' : `<h4>${titulo} <small>${dica}</small></h4><div class="atributos">${[...l].sort((a, b) => b[1] - a[1]).map(([n, v, ef]) => `<div class="atrib"><div class="alto"><b class="valor">${v}</b><div><b>${esc(n.replace(/ \[.+\]$/, ''))}</b>${deus(n) ? `<small>${esc(deus(n))}</small>` : ''}</div>${n in dele ? `<small class="dele" title="${esc(alvo.nome)}">${dele[n] > v ? `<span class="falta">−${dele[n] - v}</span>` : `<span class="bom">${dele[n] < v ? '+' + (v - dele[n]) : 'igual'}</span>`}${pesoCp(n) == null || dele[n] == v ? '' : `<br>${textoCp(arredonda(pesoCp(n) * (v - dele[n])))}`}</small>` : ''}</div><div class="barra"><i style="width:${100 * v / max}%"></i></div>${pesoCp(n) == null ? '' : `<div class="ef" title="Quanto estes pontos somam ao Combat Power"><span>Combat Power</span><b>${cpSolto(pesoCp(n) * v).replace(' CP', '')}</b></div>`}${ef.map(e => { const m = e.match(/^(.*\S)\s+([+-][\d.,]+%?)$/); return `<div class="ef"><span>${esc(m ? m[1] : e)}</span><b>${esc(m ? m[2] : '')}</b></div>` }).join('')}</div>`).join('')}</div>` };
  return `<div class="painel"><div class="titulo"><h2>Atributos</h2><span>${alvo && alvo.atributos ? `<small>no canto: a diferença para ${esc(alvo.nome)}</small> · ` : ''}${D.perfil.nivelItem ? `<small>Nível de item</small> <b>${num(D.perfil.nivelItem)}</b>` : ''}</span></div>${grupo('Básicos', '', D.atributos.filter(a => !deus(a[0])))}${grupo('Dos deuses', 'vêm do Pantheon, das Arcanas e do bracelete', D.atributos.filter(a => deus(a[0])))}</div>`;
}

/* balões: o que a peça tem e como ela deveria ser */
const blocos = l => l.filter(x => x[1]).map(([t, c]) => (t ? `<h4>${t}</h4>` : '') + c).join('');
const cabeca = (img, nome, sub, grau, est = '') => `<div class="cab"><img src="${esc(img)}" alt=""><div><b class="g-${esc(grau || '')}">${esc(nome)}</b>${est}<small>${esc(sub)}</small></div></div>`;
function ficha(c, itens, R) {
  const cor = n => !R || !R.sub.length ? '' : uso(R.sub, n) >= USO_BOM ? 'bom' : uso(R.sub, n) < USO_RUIM ? 'falta' : '', P = procura(), n = c.slot > 40 && uso(conjuntosDe(itens), familia(c.nome));
  return cabeca(c.img, `${c.nome} +${c.mais}`, [c.nivel && 'nível de item ' + c.nivel, c.ampl && 'ampliado +' + c.ampl].filter(Boolean).join(' · '), c.grau, estrelas(c, true)) + blocos([
    ['', (c.base || []).slice(0, 4).map(([n, v, x]) => linha(n, v + (parseFloat(x) ? ` (+${x})` : ''))).join('')],
    ['Soul bind', c.sub.map(([n, v]) => linha(n, v, cor(n))).join('')],
    ['Skills', c.skills.map(s => linha(s.n, '+' + s.v, metas[s.n] ? 'bom' : '', s.i)).join('')],
    [c.slot <= 8 || c.slot == 19 ? 'Manastone' : 'Soulstone', c.mg.map(([n, v, i]) => linha(n, v, corPedra(P, n), i)).join('')],
    ['Theostone', c.god.map((g, i) => linha(g.replace('Theostone: ', ''), '', '', ((c.godInfo || [])[i] || [])[0]) + `<small>${esc((((c.godInfo || [])[i] || [])[1] || '').split('\n')[0])}</small>`).join('')],
    ['Conjunto', n ? linha(familia(c.nome), `${n} cartas`) + (JOGO.conjuntos[familia(c.nome)] || []).map(([q, b]) => `<small class="${n >= q ? 'bom' : ''}">${q}: ${esc(b)}</small>`).join('') : '']]);
}
const foraDoGlobal = (R, slot) => origem(slot) == 'coreia' && R.fora && R.fora.some(x => x[1] >= USO_BOM / 2) ? `<small>Ainda não sai no Global: ${esc(R.fora.filter(x => x[1] >= USO_BOM / 2).map(x => x[0]).join(', '))}.</small>` : '';
function fichaIdeal(slot) {
  const R = referencia(slot), c = item(slot); if (!R || !R.pecas.length) return '';
  const tem = c ? c.sub.map(x => x[0]) : [], chance = c && tem.length ? chanceSoul(c, bons(slot)) : 0, pedras = c ? c.mg.map(x => x[0]) : [], [nome, pct, img] = R.pecas[0], marca = (lista, n) => (lista.includes(n) ? '✔ ' : '') + n, conj = conjuntoMeta()[slot];
  const plano = slot > 40 && Object.keys(metas).length ? planejar().fica[slot] : null, naBuild = slot > 40 ? cartaDaBuild(slot) : [], doAlvo = alvo && alvo.itens.find(x => x.slot == slot);
  return cabeca(slot > 40 && conj ? imgCarta(slot, conj) : img, slot > 40 && conj ? `Carta ${conj} +${R.mais}` : `${nome} +${R.mais}`, slot > 40 ? 'conjunto da build' : doAlvo ? `a peça de ${alvo.nome}` : `usada por ${pct}% dos melhores`) + blocos([
    ['Skills para as suas metas', plano ? Object.entries(plano).map(([n, v]) => linha(n, '+' + v, v > doItem(c, n) ? 'falta' : 'bom', (sk(n) || {}).i)).join('') : ''],
    [`Skills em ${esc(B ? B.nome : '')}`, naBuild.map(([n, v]) => linha(n, '+' + v, '', (sk(n) || {}).i)).join('')],
    ['Bônus', slot > 40 && conj ? (JOGO.conjuntos[conj] || []).map(([q, b]) => `<small>${q}: ${esc(b)}</small>`).join('') : ''],
    ['Melhor soul bind ' + selo(origem(slot)), slot > 40 ? '' : R.sub.filter(x => x[1] >= USO_RUIM).slice(0, Math.max(5, tem.length)).map(([n, q]) => linha(marca(tem, n), q + '%', tem.includes(n) ? 'bom' : '')).join('') + (c && trocarPeca(c) ? '<small>A sua tem linhas fixas: precisa trocar a peça</small>' : chance ? `<small>% é quantos dos melhores usam. Chance de sair um que falta: <b>${num(chance)}%</b></small>` : '') + foraDoGlobal(R, slot)],
    [(slot <= 8 || slot == 19 ? 'Melhores Manastones ' : 'Melhores Soulstones ') + selo('global'), c && c.mg.length ? pedrasBoas().slice(0, 5).map(([t, l]) => { const ja = l.some(n => pedras.includes(n)); return linha((ja ? '✔ ' : '') + t, num(chancePedra(l)) + '%', ja ? 'bom' : '') }).join('') + '<small>% é a chance de sair</small>' : ''],
    ['Theostone', R.god.slice(0, 1).map(([g, q]) => linha(g.replace('Theostone: ', ''), doAlvo ? '' : q + '%')).join('')],
    [doAlvo && slot < 40 && doAlvo.sub.length ? `O que saiu para ${esc(alvo.nome)}` : '', doAlvo && slot < 40 ? `<small>${esc(doAlvo.sub.map(x => x[0]).join(', '))}</small>` : '']]);
}
let balao = {slot: 0, fixo: false};
function abrirBalao(slot, fixo = balao.fixo) {
  const el = document.querySelector(`[data-peca="${slot}"],[data-dica="${slot}"]`), c = item(slot), b = $('balao'); if (!el || !c) return fecharBalao();
  const meta = coreano() ? '' : fichaIdeal(slot);
  balao = {slot, fixo};
  b.innerHTML = `<div class="ficha"><h4>${esc(PECA[slot])} · atual</h4>${ficha(c, D.itens, coreano() ? null : referencia(slot))}</div>` + (meta ? `<div class="ficha meta"><h4>Como deveria ser · ${esc(B ? B.nome : classe())}</h4>${meta}</div>` : '');
  b.hidden = false; tirarRealce(); el.classList.add('olhando');
  const a = el.getBoundingClientRect(), W = b.offsetWidth, H = b.offsetHeight, cabe = a.right + 10 + W <= innerWidth;
  b.style.left = Math.max(8, cabe ? a.right + 10 : a.left - 10 - W >= 8 ? a.left - 10 - W : (innerWidth - W) / 2) + 'px';
  b.style.top = Math.max(8, Math.min(a.top - 20, innerHeight - H - 8)) + 'px';
  if (el.closest('.pecas-eq') && a.bottom + 8 + H <= innerHeight) { b.style.top = a.bottom + 8 + 'px'; b.style.left = Math.max(8, Math.min(a.left, innerWidth - W - 8)) + 'px' } // embaixo, para não cobrir as peças vizinhas
  b.classList.toggle('solto', !fixo); // enquanto só segue o mouse, deixa passar para o que está atrás
}
function tirarRealce() { document.querySelectorAll('.olhando').forEach(x => x.classList.remove('olhando')) }
function fecharBalao() { balao = {slot: 0, fixo: false}; $('balao').hidden = true; tirarRealce() }

const slotSkill = (n, {k = '', fixa, nivel, usada} = {}) => { const s = n && sk(n); return `<div class="slot ${n && n == skill ? 'sel' : ''} ${usada ? 'usada' : ''}" data-k="${k}" data-n="${esc(n || '')}" ${n && !nivel ? `id="${k ? 'vaga-' + k : 'sk-' + esc(n)}" data-a="skill" data-v="${esc(n)}" role="button" tabindex="0" aria-label="${esc(n)}${k ? `, tecla ${esc(nomeTecla(k.split('-')[1]))}, camada ${k[0]}` : ''}"` : k && (sk(skill) || {c: 'Passive'}).c != 'Passive' ? `data-a="porAqui" data-v="${k}" role="button" tabindex="0" aria-label="Pôr ${esc(skill)} aqui"` : ''} draggable="${!!s && !fixa && !nivel}" title="${esc(n || '')}">${s ? `<img draggable="false" src="${esc(s.i)}" alt="${esc(n)}"><i>${nivel || s.v}</i>${k ? `<button type="button" class="fora" data-a="tirarBarra" data-v="${k}" title="Tirar da barra" aria-label="Tirar ${esc(n)} da barra">×</button>` : ''}` : ''}</div>` };

/* ---------- Skills: o nível que a pessoa quer em cada uma e o que fazer para chegar lá ---------- */
const deLugar = (n, carta) => soma(D.itens.filter(x => x.slot > 40 == carta).map(x => doItem(x, n)));
const DE_ONDE = n => [[pontosDe(n), 'de pontos'], [nosAbertos(n), 'do Daevanion'], [deLugar(n, true), 'das Arcanas'], [deLugar(n, false), 'do equipamento']].filter(x => x[0]).map(x => x.join(' ')).join(' · ');
const skNivel = (n, t, cl = '') => `<span class="at ${cl}">${sk(n) ? `<img src="${esc(sk(n).i)}" alt="">` : ''}${esc(n)} ${t}</span>`;
const telaSkills = () => telaPresets() + telaPontosCp() + telaNiveis();
const PRECO_TXT = 'Cada nível custa 1 ponto até o 4, 2 do 5 ao 7 e 4 do 8 ao 10.', CP_NIVEL_TXT = 'Cada nível de skill soma 100 de CP até o 14 e 200 do 15 em diante. A ativa ganha mais 400 ao chegar no 12 e mais 600 no 16, e a passiva mais 100 no 20.';
function telaNiveis() {
  if (semComparar()) return convite('Escolha uma meta para pôr o nível que você quer em cada skill e ver como chegar lá.') + telaOutrasSkills() + telaMelhoresEspec();
  if (focoCp() == 'cp') return `<div class="painel convite"><p>A meta agora é Combat Power, e nela o nível de cada skill não importa. Para escolher os níveis, troque a meta.</p>${bt('meta', 'skills', 'Usar "Minhas skills" como meta', 'mini')}</div>` + painelSkillsCp('A ordem da barra e da macro e as especializações que você escolhe mudam o dano, não o Combat Power.') + telaMelhoresEspec();
  const livre = planejar(), P = planoArcanas(), {passos} = pontos();
  return telaMetas(P, passos) + telaCaminho(P, livre, passos) + telaOutrasSkills() + telaMelhoresEspec();
}
/* até onde cada meta chega com os pontos, os nós, as cartas e as peças do plano */
function chegaA(n, P, passos) {
  const x = passos.find(x => x.n == n), v = sk(n).v + (x ? x.sobe - x.falta : 0) + soma(Object.keys(P.fica).map(c => (P.fica[c][n] || 0) - doItem(item(+c), n))) + P.pecas.filter(x => x[1] == n).length;
  return v + Math.max(0, Math.min(metas[n] - v, nosDe(n).length - nosAbertos(n))); // os nós cobrem só o que ainda falta
}
function telaMetas(P, passos) {
  const nomes = Object.keys(metas).filter(sk), pede = n => (!ajustada() && B && B.metas[n]) || 0, vai = Object.fromEntries(nomes.map(n => [n, chegaA(n, P, passos)])), curtas = nomes.filter(n => vai[n] < metas[n]);
  const uma = (n, i) => { const s = sk(n), ok = cumprida(n); return `<div class="meta-sk"><img src="${esc(s.i)}" alt=""><div><b>${esc(n)}</b><small>${DE_ONDE(n)}</small>${pede(n) > metas[n] ? `<small>na build é ${pede(n)}</small>` : ''}</div>
      <div class="meta-n"><span>${s.v} → ${bt('menos', n, '−', 'mini fraco', `aria-label="Diminuir a meta de ${esc(n)}"`)}<input type="number" id="meta-${esc(n)}" data-meta="${esc(n)}" inputmode="numeric" min="1" max="${MAX_NIVEL}" value="${metas[n]}" aria-label="Nível que você quer em ${esc(n)}">${bt('mais', n, '+', 'mini fraco', `${metas[n] >= limite(n) ? 'disabled ' : ''}aria-label="Aumentar a meta de ${esc(n)}"`)}</span><small class="${vai[n] < metas[n] ? 'falta' : ok ? 'bom' : ''}">${vai[n] < metas[n] ? ok ? `as trocas baixam para ${vai[n]}` : `por enquanto chega a ${vai[n]}` : ok ? '✔ você já tem' : 'dá para chegar'}</small></div>
      <span>${bt('subir', n, '↑', 'mini fraco', i ? 'title="Mais prioridade"' : 'disabled')}${bt('tirar', n, '×', 'mini fraco', 'title="Tirar a meta"')}</span></div>` };
  return `<div class="painel"><div class="titulo"><div><h2>Metas de skill</h2><small>${ajustada() ? 'as suas: Objetivos, Arcanas e Daevanion seguem estes níveis' : `as de ${esc(nomeMeta(metaAtual()))}: mude um nível e elas viram as suas`}</small></div><div class="fila">${ajustada() ? (ler('skillsAntes', null) ? bt('voltarMinhas', '', 'Voltar às que eu tinha antes', 'mini fraco') : '') + bt('desajustar', '', 'Recomeçar do padrão da classe', 'mini fraco') : ''}${nomes.length ? bt('guardarBuild', '', 'Guardar como build minha', 'mini fraco') : ''}</div></div>
    ${nomes.length ? `<div class="metas">${nomes.map(uma).join('')}</div>` : '<p>Nenhuma meta. Clique numa skill abaixo para pôr uma.</p>'}${aviso ? `<p class="falta">${esc(aviso)}</p>` : ''}
    ${!curtas.length ? '' : `<p class="falta">${trocas < 6 ? `Para chegar a todas, aceite trocar mais Arcanas. ${bt('aba', 'Arcanas', 'Mudar nas Arcanas', 'mini')}` : P.falta.length ? 'Estas metas não cabem juntas. Baixe um nível ou tire uma delas.' : focoCp() == 'danocp' ? `O resto viria de Arcanas que baixam o Combat Power. ${ajustada() ? bt('seguraCp', '', 'Aceitar perder CP', 'mini') : 'Na meta Dano elas entram.'}` : 'O resto não cabe com o que você tem hoje.'}</p>`}
    <p class="nota">A ordem é a prioridade: a primeira recebe pontos e cartas antes.${faixaCp() ? ` ${CP_NIVEL_TXT}` : ''}</p></div>`;
}
/* o que fazer para as metas saírem, por lugar, contando os níveis que as peças já dão. livre: o plano só pelas metas; o que ele troca e o do foco não, aparece com o motivo */
function telaCaminho(P, livre, passos) {
  if (!Object.keys(metas).filter(sk).length) return '';
  const sobe = (Q, s) => Object.entries(Q.fica[s] || {}).filter(([n, v]) => metas[n] && v > doItem(item(s), n)), fora = livre.trocar.filter(s => !P.trocar.includes(s) && !P.usar[s] && !sobe(P, s).length && sobe(livre, s).length);
  const carta = (Q, s, como) => `<button type="button" class="passo-sk" data-a="verCarta" data-v="${s}"><img src="${esc(item(s).img)}" alt=""><span><b>${PECA[s]}</b> <small>${como}</small><span class="chips">${sobe(Q, s).map(([n, v]) => skNivel(n, '+' + v, 'entra')).join('')}</span></span></button>`;
  const cartas = Object.keys(P.fica).map(Number).filter(s => sobe(P, s).length).map(s => carta(P, s, P.usar[s] && !P.trocar.includes(s) ? 'usar a guardada' : P.trocar.includes(s) ? `trocar por ${P.conj[s] ? 'uma ' + esc(P.conj[s]) : 'outra'} com` : 'rolar para')).concat(fora.map(s => carta(livre, s, 'trocar baixaria o CP: fora desta meta')));
  /* equipamento: o que as peças já dão, o que o plano pede e, para as metas que faltam, onde ainda cabe +1 */
  const eq = D.itens.filter(x => x.slot < 40), ja = eq.flatMap(x => x.skills.filter(s => sk(s.n)).map(s => ({s: x.slot, n: s.n, v: s.v}))), servem = ja.filter(x => metas[x.n]), soltas = ja.filter(x => !metas[x.n]), passa = n => Math.max(0, sk(n).v - metas[n]), faltam = Object.keys(metas).filter(n => sk(n) && !cumprida(n));
  const cabe = [['Active', 'ativa'], ['Passive', 'passiva']].map(([c, t]) => { const l = faltam.filter(n => sk(n).c == c), onde = eq.filter(x => l.some(n => !doItem(x, n) && limiteItem(x.slot, n)) && !servem.some(y => y.s == x.slot && !passa(y.n)) && !P.pecas.some(p => p[0] == x.slot)), sobra = [...new Set(servem.filter(y => sk(y.n).c == c && passa(y.n)).map(y => y.n))]; return l.length && onde.length ? `<p class="nota">+1 de <b>${l.map(esc).join('</b> ou <b>')}</b> também pode sair ao sintonizar: ${esc(ou(onde.map(x => PECA[x.slot])))}.${sobra.map(n => ` ${esc(n)} já passa ${passa(n)} da meta, então pode dar lugar a outra.`).join('')}</p>` : '' }).join('');
  const deCada = (l, cl) => l.map(x => skNivel(x.n, `+${x.v} <small>${esc(PECA[x.s])}</small>`, cl)).join('');
  const temEq = `${servem.length ? `<small>Já contam para as metas:</small><div class="chips">${deCada(servem, 'entra')}</div>` : ''}${soltas.length ? `<small>Fora das metas:</small><div class="chips">${deCada(soltas, '')}</div>` : ''}`;
  const pecas = [...new Set(P.pecas.map(x => x[0]))].map(s => `<button type="button" class="passo-sk" data-a="irPeca" data-v="${s}"><img src="${esc(item(s).img)}" alt=""><span><b>${PECA[s]}</b> <small>sintonizar até sair</small><span class="chips">${P.pecas.filter(x => x[0] == s).map(x => skNivel(x[1], '+1', 'entra')).join('')}</span></span></button>`);
  const pts = passos.filter(x => x.sobe > x.falta).map(x => `<div class="passo-sk"><img src="${esc(sk(x.n).i)}" alt=""><span><b>${esc(x.n)}</b> <b class="bom">+${x.sobe - x.falta}</b> <small>${[x.livres && `${x.livres} dos pontos livres`, x.tira.length && `tire ${x.tira.map(([n, k]) => `${k} ${k > 1 ? 'níveis' : 'nível'} de ${esc(n)}`).join(' e ')}`].filter(Boolean).join(' e ')}</small></span></div>`);
  const pt = pontos(), bolsa = `${pt.total} pontos para ativas e passivas${pt.livres ? ` (<b class="bom">${pt.livres} livre${pt.livres > 1 ? 's' : ''}</b>)` : ''}${pt.passou ? ` <b class="falta">faltam ${pt.passou}</b>` : ''}. ${PRECO_TXT}`;
  const T = trocasDae(), contando = !mudancas('1'), nos = T.l.map(m => `<button type="button" class="passo-sk" data-a="verTabu" data-v="${m.b}"><span><b>${esc(D.tabuleiros[m.b])}</b>${m.fecha.length ? `<small><b class="tira-no">Tire:</b> ${esc(resumoNos(m.fecha))}</small>` : ''}${m.abre.length ? `<small><b class="abre-no">Abra:</b> ${esc(resumoNos(m.abre))}</small>` : ''}</span></button>`);
  return `<div class="painel"><h2>Como chegar lá</h2><div class="caminho-sk">
    <section><h4>Pontos de skill</h4><small>${bolsa}</small>${pts.join('') || `<p class="bom">✔ ${pt.livres ? 'As metas já têm os pontos de que precisam. Use os livres onde quiser.' : 'Nada para mudar.'}</p>`}</section>
    <section><h4>Daevanion</h4>${contando ? erroPlano ? `<p>${contaFalhou()}</p>` : '<p class="nota" role="status">Fazendo a conta…</p>' : (nos.join('') || '<p class="bom">✔ Nada para mudar pelas suas skills.</p>') + (T.perde ? `<p class="nota">Isto baixaria o Combat Power em ${num(Math.abs(arredonda(T.cp)))}, então fica fora dos Objetivos com esta meta.</p>` : '')}</section>
    <section><h4>Arcanas</h4>${cartas.join('') || '<p class="bom">✔ Nada para mudar.</p>'}</section>
    <section><h4>Equipamento</h4>${temEq || '<small>Nenhuma peça sua dá nível de skill.</small>'}${pecas.join('')}${cabe}</section></div></div>`;
}
function telaOutrasSkills() {
  const sem = semComparar(), grupo = (c, t, dica) => { const l = D.skills.filter(s => s.c == c && (sem || !metas[s.n])); return l.length ? `<div><h4>${t}${dica ? ` <small>${dica}</small>` : ''}</h4><div class="skills">${l.map(s => c == 'Dp' || sem ? slotSkill(s.n, {nivel: s.v}) : `<button type="button" class="slot" data-a="metaNova" data-v="${esc(s.n)}" title="${esc(`${s.n}: ${DE_ONDE(s.n)}${mediana(s.n) ? `. Os melhores usam ${mediana(s.n)}` : ''}`)}" aria-label="Pôr meta em ${esc(s.n)}"><img src="${esc(s.i)}" alt=""><i>${s.v}</i></button>`).join('')}</div></div>` : '' };
  return `<div class="painel"><div class="titulo"><h2>${sem ? 'Suas skills' : 'Outras skills'}</h2>${sem ? '' : '<small>clique para pôr uma meta</small>'}</div><div class="outras-sk">${grupo('Active', 'Ativas') + grupo('Passive', 'Passivas') + grupo('Dp', 'Estigmas', sem ? '' : 'têm pontos próprios, então não entram nas metas')}</div></div>`;
}

/* ---------- o máximo de Combat Power: um quadro fixo na página Skills, em qualquer meta ---------- */
let verPts = null; // o que a pessoa pediu no quadro: {c: personagem, total: pontos, aberto}
const pedePts = () => verPts && verPts.c == perfil.c ? verPts : {};
function telaPontosCp() {
  if (!faixaCp()) return ''; // Coreia: as regras de lá são outras
  const o = orcamento(), pede = pedePts(), total = pede.total || o.total, V = divisaoCp(total), aberto = pede.aberto ?? (focoCp() == 'cp' && V.cp >= 100), uso = o.total - o.livres;
  return `<div class="painel"><div class="titulo"><div><h2>Níveis para o máximo de Combat Power</h2><small>com o personagem como está hoje, sem trocar nenhuma peça</small></div>${aberto && V.cp >= 1 ? seloCp({v: V.cp, fora: [], det: 'mais especializações abertas e níveis altos'}) : ''}</div>
    <div class="linha-pts"><label for="ptsCp">Pontos de skill</label><input type="number" id="ptsCp" inputmode="numeric" min="1" max="999" value="${total}">${bt('pontosCp', '', aberto ? 'Calcular de novo' : 'Ver os níveis', 'mini')}${aberto ? bt('pontosFecha', '', 'Fechar', 'link') : ''}<small>${num(uso)} em uso${o.livres ? ` e ${num(o.livres)} sem usar` : ''}.${D.perfil.nivel < 45 ? ' Antes do nível 45 o Illume só conhece os pontos que já viu. Se no jogo você tiver mais, corrija o número.' : ''}</small></div>${aberto ? telaDivisao(V, total) : ''}</div>`;
}
/* os quadros seguem a tela de skills do jogo: a mesma ordem, cinco por linha, e o nível final, já com Daevanion, Arcanas e peças */
function telaDivisao(V, total) {
  const quadro = ([n, de, ate]) => { const s = sk(n), fim = s.v - de + ate, c = ate > de ? 'sobe' : ate < de ? 'desce' : ''; return `<div class="${c}" title="${esc(n)}: ${ate} de pontos${fim > ate ? ` e ${fim - ate} de bônus` : ''}"><img src="${esc(s.i)}" alt="${esc(n)}">${c ? `<small>era ${s.v}</small>` : ''}<b>Lv.${fim}</b></div>` };
  const grupo = (c, t) => `<section><h4>${t}</h4><div class="como-jogo">${D.skills.map(s => V.l.find(x => x[0] == s.n)).filter(x => x && sk(x[0]).c == c).map(quadro).join('')}</div></section>`;
  const sobe = V.l.filter(x => x[2] > x[1]), desce = V.l.filter(x => x[2] < x[1]), lista = (cor, t, l) => l.length ? `<p><b class="${cor}">${t}:</b> ${l.map(([n, de, ate]) => `${esc(n)} para ${sk(n).v - de + ate}`).join(', ')}.</p>` : '', vai = num(Math.round(D.perfil.cp + V.cp));
  const fim = !sobe.length && !desce.length ? '<p class="bom">✔ Nada para mudar: a divisão de hoje já é a que mais soma com esses pontos.</p>' : `<p>${V.cp < 0 ? `Com ${num(total)} pontos, menos do que estão em uso, o melhor fica perto de <b>${vai}</b> de CP.` : `De ${num(D.perfil.cp)} para perto de <b>${vai}</b> de CP.`}</p>${lista('bom', 'Suba', sobe)}${lista('falta', 'Desça', desce)}`;
  return `<div class="divisao">${grupo('Active', 'Ativas')}${grupo('Passive', 'Passivas')}<section><h4>O que mudar no jogo</h4>${fim}<p class="nota">Os números são os que aparecem na tela de skills, já com os bônus.${classe() == 'Assassin' ? '' : ' A conta foi medida num Assassin, então confira se o CP subiu.'}${sobe.length || desce.length ? ' O dano pode mudar um pouco.' : ''}${desce.length ? ' Antes de zerar, tire uma foto de como está hoje.' : ''}</p></section></div>`;
}
/* com foco em CP: onde pôr os pontos, o que mais sobe nível de skill e, à parte, a disposição, que é só dano */
function painelSkillsCp(semCp) {
  const {L} = missoes(), livres = L.filter(x => tipo(x) == 'sk' && x.id != 'sk:cp'), l = grupos(L).filter(g => g.cat != 'Skills' && g.cat != 'Pantheon').map(g => ({g, p: g.passos.filter(x => x.cp && (['us', 'en', 'tr', 'dae'].includes(tipo(x)) || tipo(x) == 'sb' && x.entra.some(y => sk(y[0]))))})).filter(x => x.p.length).sort((a, b) => somaCp({passos: b.p}) - somaCp({passos: a.p})).slice(0, 5);
  const muda = L.some(x => x.id == 'sk:cp');
  return `<div class="painel skills-cp"><section><h2>Onde pôr os pontos pelo Combat Power</h2><p>${livres.length ? `Você tem pontos livres. Ponha em ${livres.map(x => `<b>${esc(x.onde.nome)}</b> ${esc(x.entra[0][0])} ${seloCp(x.cp)}`).join(', ')}.` : muda ? '<b>Dá para somar mais com os mesmos pontos:</b> os níveis estão em "Níveis para o máximo de Combat Power", acima.' : '<b>A sua divisão já é a que mais soma Combat Power.</b>'}</p><p class="nota">${CP_NIVEL_TXT} ${PRECO_TXT}</p></section>
    <section><h4>O que ainda sobe nível de skill</h4>${l.map(({g, p}) => `<div class="li">${g.img ? `<img src="${esc(g.img)}" alt="">` : `<i class="ic">${icone(g.cat)}</i>`}<span>${bt('ver', g.k, esc(g.nome), 'link')} <small>${g.k == 'dae:cp' ? 'trocar nós' : esc([...new Set(p.map(x => x.verbo.toLowerCase()))].join(' ou '))}</small></span>${seloCp({v: somaCp({passos: p}), fora: [], det: p.length == 1 ? p[0].cp.det : ''})}</div>`).join('') || '<p class="bom">Nada pendente nas cartas e nos nós.</p>'}</section>
    <section><h4>Disposição <small>só muda o dano</small></h4><p>${semCp} ${temDps() ? 'A melhor ordem para o dano está na Calculadora, em "Testar outras ordens".' : 'A estimativa desta classe ainda não testa a ordem da barra, então fique com a que você já usa.'}</p></section></div>`;
}

function telaArcanas() {
  if (semComparar()) {
    const c = item(carta), todos = conjuntosDe(D.itens), tenho = todos.filter(x => x[1] > 1), soltas = todos.filter(x => x[1] < 2).map(x => x[0]);
    return '<div class="cartas">' + porSlot(x => x.slot > 40).map(x => cartao(x, carta)).join('') + '</div><div class="dois">' + (c ? painel(esc(c.nome) + ' +' + c.mais, c.skills.map(s => linha(s.n, '+' + s.v, '', s.i, 'g')).join('')) : '') + painel('Bônus de conjunto', tenho.map(linhaConjunto).join('') + (soltas.length ? `<p class="nota">Sem bônus, uma carta de cada: ${esc(soltas.join(', '))}.</p>` : '')) + '</div>';
  }
  const P = planoArcanas(), cp = focoCp() == 'cp', c = item(carta), quero = cp ? [] : contar(Object.values(conjuntoMeta())), h = telaInvestir(P.trocar) + '<div class="cartas">' + porSlot(x => x.slot > 40).map(x => cartao(x, carta, P.tag[x.slot], `<small class="conj-de">${esc(familia(x.nome))}${P.conj[x.slot] && P.conj[x.slot] != familia(x.nome) ? ` → <b class="bom">${esc(P.conj[x.slot])}</b>` : P.trocar.includes(x.slot) ? ' com outras skills' : ''}</small>${cp ? `<small class="conj-de" title="Quanto a carta soma hoje, em skills e pontos de deus">${cpSolto(cpDaCarta(x))}</small>` : ''}`)).join('') + '</div>' + `<div class="painel">${faixaTrocas()}${cp ? `<p class="nota">Pelo CP, o que conta na carta é a cor, o + e ser da Season 2 (${SEASON2.join(', ')}), que dá 2 pontos de deus por +, em vez de 1. Entre duas cheias a diferença é pequena, perto de ${num(arredonda(5 * faixaCp().deus))}. As skills não mudam o CP: fique com as das suas metas. O bônus de conjunto dá dano, e o CP dele não foi medido.</p>` : ''}${quero.length ? `<div class="conjuntos">${quero.map(([n, q]) => { const v = uso(conjuntosDe(D.itens), n), alvoB = (JOGO.conjuntos[n] || []).filter(b => b[0] <= q); return `<div><b>${esc(n)}</b><span class="pips">${Array.from({length: q}, (_, i) => `<i class="${i < v ? 'bom' : ''}"></i>`).join('')}</span><span>${Math.min(v, q)} de ${q} cartas</span><small>${alvoB.map(b => `<span class="${v >= b[0] ? 'bom' : ''}">${v >= b[0] ? '✔ ' : ''}${b[0]} cartas: ${esc(b[1])}</span>`).join('<br>')}</small></div>` }).join('')}${notaConjunto() ? `<p class="nota">${esc(notaConjunto())}</p>` : ''}<p class="nota">O bônus de 4 só liga com a quarta carta. Quando a carta trocada é só pelo conjunto, procure uma com as skills de "Como deve ficar".</p></div>` : ''}</div>`;
  if (!c) return h;
  const seta = P.seta[c.slot], linhaCp = x => faixaCp() && x ? `<div class="li"><span>Combat Power</span>${x}</div>` : '', novo = g => g ? {v: P.minhas.investir.find(y => y.c == g).cp, fora: [], det: `No +${g.max}, perto da que você usa hoje`} : P.trocar.includes(c.slot) ? cpCarta(c, P.fica[c.slot], seta || familia(c.nome), 5, true) : cp && c.mais < (c.max || 5) ? cpCartaMais(c, (c.max || 5) - c.mais) : cpCarta(c, P.fica[c.slot], familia(c.nome), c.mais);
  const podem = (SORTEIO.skills[classe()] || []).filter(n => limiteItem(c.slot, n) == MAX_CARTA);
  const naBuild = cartaDaBuild(c.slot), g = !P.trocar.includes(c.slot) && P.usar[c.slot]; // g: a guardada que toma o lugar desta
  return h + `<div class="dois ${naBuild.length ? 'tres' : ''}">${painel('Como está · ' + esc(c.nome), c.skills.map(s => linha(s.n, '+' + s.v, '', s.i, 'g')).join('') + linhaCp(faixaCp() && `<b>${cpSolto(cpDaCarta(c))}</b>`))}${painel(g ? 'A guardada · ' + esc(g.conj) : 'Como deve ficar', Object.entries(P.fica[c.slot]).map(([n, v]) => linha(n, '+' + v, v > doItem(c, n) ? 'falta' : 'bom', (sk(n) || {}).i, 'g')).join('') + (seta && !g ? linha('Conjunto', seta, seta == familia(c.nome) ? 'bom' : 'falta') : '') + (cp && !g && c.mais < (c.max || 5) && !P.trocar.includes(c.slot) ? linha('Aprimorar até', '+' + (c.max || 5), 'falta') : '') + linhaCp(seloCp(novo(g))) + `<p><small>${g ? `No +${g.max}, se os níveis caírem nas skills das suas metas. É sorteio.` : cp ? 'As skills ficam como estão: pelo CP, todas valem o mesmo.' : 'A melhor divisão para as suas metas de skill.'}</small></p>`)}${naBuild.length ? painel('Em ' + esc(B.nome), naBuild.map(([n, v]) => linha(n, '+' + v, doItem(c, n) >= v ? 'bom' : '', (sk(n) || {}).i, 'g')).join('') + `<p><small>${alvo ? `A carta de ${esc(alvo.nome)}.` : B.minha ? 'Como você montou.' : 'As skills mais comuns nesta carta entre os melhores.'}</small></p>`) : ''}</div>`
    + (podem.length ? painel('O que pode vir nesta carta', `<p>${podem.map(n => metas[n] ? `<b class="bom">${esc(n)}</b>` : esc(n)).join(', ')}.</p><small>Todas com a mesma chance, até +${MAX_CARTA}. Em verde, as das suas metas.</small>`) : '');
}

/* soul bind: cada linha da peça é boa, serve ou é fraca, pelo quanto os melhores da classe usam */
const notaLinha = (q, sai) => sai ? 'ruim' : q >= USO_BOM ? 'bom' : 'meio';
function cartaoPeca(c, G = null) {
  const R = referencia(c.slot), g = G && G[c.slot], soma1 = g ? arredonda(somaCp(g)) : 0, troca = trocarPeca(c), tem = R && R.sub.length && c.sub.length, r = !G && tem && trocaDe(c);
  const tag = G ? soma1 ? ['investir', '+' + num(soma1) + ' CP'] : g ? ['rolar', 'CP não medido'] : ['manter', 'em dia'] : troca ? ['trocar', 'trocar peça'] : !tem ? null : r ? ['rolar', pesosProntos() ? `1 linha: +${num(r.dDano)}%` : 'trocar 1 linha'] : ['manter', 'em dia'];
  return `<button type="button" class="carta g-${esc(c.grau || '')} ${c.slot == peca ? 'sel' : ''}" data-a="peca" data-v="${c.slot}" data-dica="${c.slot}" aria-pressed="${c.slot == peca}"><img src="${esc(c.img)}" alt=""><span>${PECA[c.slot] || 'Peça ' + c.slot} +${c.mais}</span>${estrelas(c)}${tem ? `<span class="pontos">${c.sub.map(x => `<i class="${troca ? 'ruim' : ehFixa(c, x[0]) ? 'meio' : !G ? notaLinha(uso(R.sub, x[0]), r && r.x.n == x[0]) : g && g.passos.some(y => tipo(y) == 'sb' && y.sai[0][0] == x[0]) ? 'ruim' : 'bom'}"></i>`).join('')}</span>` : ''}${tag ? `<span class="tag ${tag[0]}">${tag[1]}</span>` : ''}</button>`;
}
/* quanto cada linha soma ao Combat Power no valor máximo dela nesta peça. CP não é dano, então não entra na ordem dos objetivos */
function cpSoul(c) { const l = Object.keys(SORTEIO.soul_chance[c.slot] || {}).map(n => [n, arredonda(cpLinha(n, tetoLinha(c, n)))]).filter(x => x[1]); return l.length ? Object.fromEntries(l) : null }
/* a tabela da peça: o que os melhores usam, o CP, o que a pessoa já tem e o quanto cada linha cai ali */
function quadroSoul(c, R) {
  const t = SORTEIO.soul_chance[c.slot] || {}, minhas = Object.fromEntries(c.sub), topo = Math.max(...Object.values(t)), cp = cpSoul(c), W = pesosProntos();
  const F = focoCp(), sobem = F == 'cp' && cp ? Object.keys(cp).sort((a, b) => cp[b] - cp[a]).slice(0, 8) : [], r = trocaDe(c); // com foco em CP, a tabela vem na ordem dele
  const l = [...R.sub.filter(([n, q]) => F == 'cp' ? sobem.includes(n) || n in minhas : q >= USO_RUIM || n in minhas), ...[...new Set([...c.sub.map(x => x[0]), ...sobem])].filter(n => !R.sub.some(y => y[0] == n)).map(n => [n, 0])]; if (F == 'cp') l.sort((a, b) => ((cp || {})[b[0]] || 0) - ((cp || {})[a[0]] || 0));
  return `<table class="soul"><tr><th>Atributo</th><th>Melhores usam</th>${W ? '<th title="Quanto a linha soma ao seu dano, pela calculadora">Dano</th>' : ''}${cp ? '<th title="Quanto a linha soma ao Combat Power">CP</th>' : ''}<th>Cai aqui</th><th>${visita() ? 'Nesta peça' : 'Você'}</th></tr>${l.map(([n, q]) => { const meu = n in minhas, falta = !!r && r.aceita.some(y => y.n == n), cl = !meu ? falta ? 'quero' : '' : F != 'cp' ? notaLinha(q, r && r.x.n == n) : !r ? 'bom' : r.x.n == n ? 'ruim' : 'meio'; return `<tr class="${cl}"><td>${esc(n)}</td><td><div class="barra"><i style="width:${q}%"></i></div>${num(q)}%</td>${W ? `<td>${danoLinha(n, tetoLinha(c, n), W) >= .05 ? '+' + num(danoLinha(n, tetoLinha(c, n), W)) + '%' : '<small>—</small>'}</td>` : ''}${cp ? `<td>${cp[n] ? '+' + num(cp[n]) : '<small>—</small>'}</td>` : ''}<td>${!t[n] ? '<small>não sai</small>' : `${num(t[n])}%${t[n] >= topo * .75 ? ' <small class="bom">fácil</small>' : t[n] <= topo * .45 ? ' <small class="falta">raro</small>' : ''}`}</td><td>${meu ? `<b>${esc(minhas[n])}</b>${ehFixa(c, n) ? ' <small title="Veio da pedra filosofal: sintonizar não troca">fixa</small>' : cl == 'ruim' ? ' <small class="falta">trocar</small>' : ''}` : falta ? '<small class="falta">falta</small>' : '<small>—</small>'}</td></tr>` }).join('')}</table>
    <p>${r ? `Tire <b>${esc(r.x.n)}</b>: cada tentativa tem <b>${num(r.p)}%</b> de trazer uma linha que vale parar (${umEm(r.p)}), com ${F != 'cp' && W ? `${sinalDano(r.dDano)} e ` : ''}${sinalCp(r.dCp)} em média.` : trocarPeca(c) ? 'Troque a peça antes de mexer nas linhas.' : F != 'cp' && !W && temDano() ? 'Fazendo a conta desta peça…' : `<span class="bom">Nenhuma troca de linha melhora esta peça com esta meta.</span>`}</p>${foraDoGlobal(R, c.slot)}${cp ? `<p class="nota">${W ? '<b>Dano</b> e <b>CP</b>: quanto a linha soma' : '<b>CP</b>: quanto a linha soma ao Combat Power'}, aproximado, no valor máximo dela nesta peça. ${F == 'cp' ? `Uma skill +1 soma ${num(arredonda(cpSkillLinha()))}.` : `CP não é dano: uma skill +1 soma só ${num(arredonda(cpSkillLinha()))}, mas aumenta o seu dano.`}</p>` : ''}
    <details><summary>Tudo o que pode vir</summary><p class="chips">${Object.entries(t).sort((x, y) => y[1] - x[1]).map(([n, v]) => `<span class="at">${esc(n)} <b>${num(v)}%</b>${cp && cp[n] ? ` · +${num(cp[n])} CP` : ''}</span>`).join('')}</p></details>`;
}
/* os atributos que a classe procura, quantos a pessoa tem e em que peças cada um cai mais */
function mapaSoul() {
  const fonte = daCoreia() || daClasse(), l = ((fonte || {}).linhas || []).filter(x => saiNoGlobal(x[0])), minhas = contar(D.itens.flatMap(x => x.sub.map(v => v[0]))); if (!l.length) return '';
  return `<div class="painel"><div class="titulo"><h2>Soul bind que vale para ${esc(classe())}</h2>${trocaMelhores()}</div><p class="nota">Quantas linhas de cada atributo os melhores têm, e em que peças ele cai mais. Verde: você já tem ali. Clique na peça para abrir.</p><div class="mapa">${l.map(([n, q]) => {
    const onde = porSlot(c => c.slot < 40 && c.sub.length && (SORTEIO.soul_chance[c.slot] || {})[n] && uso((referencia(c.slot) || {}).sub, n) >= USO_BOM), G = {}, v = uso(minhas, n); for (const c of onde) (G[SORTEIO.soul_chance[c.slot][n]] ||= []).push(c);
    const g = Object.entries(G).sort((x, y) => y[0] - x[0]); if (!g.length) return '';
    return `<div><div class="qual"><b>${esc(n)}</b><span class="${v >= q * .8 ? 'bom' : 'falta'}">${v} de ${num(q)}</span><div class="barra"><i style="width:${Math.min(100, 100 * v / q)}%"></i></div></div><div class="onde">${g.map(([p, cs], i) => `<span class="faixa-ch ${i || g.length < 2 ? '' : 'mais-ch'}"><small>${num(+p)}%</small>${cs.map(c => bt('pecaVer', c.slot, PECA[c.slot], 'mini ' + (c.sub.some(x => x[0] == n) ? 'tem' : 'fraco'))).join('')}</span>`).join('')}</div></div>` }).join('')}</div></div>`;
}
/* o botão lê o personagem de novo e lista tudo o que está equipado, com as melhorias de cada peça; as que mais rendem vêm antes */
let verItens = false;
function telaItens() {
  const botao = bt('buscarItens', '', lendo ? 'Buscando…' : verItens ? 'Buscar de novo' : 'Buscar itens e melhorias', '', lendo ? 'disabled' : '');
  if (!verItens) return `<div class="fila buscar">${botao}<small>Lê o que você tem equipado agora e mostra o que melhorar em cada peça.</small></div>`;
  const sem = semComparar(), G = Object.fromEntries((sem ? [] : ordenar(grupos(missoes().L))).filter(g => g.slot).map((g, i) => [g.slot, {...g, i}])), ordemDe = c => G[c.slot] ? G[c.slot].i : 1000 + c.slot;
  const l = [...D.itens].sort((a, b) => ordemDe(a) - ordemDe(b)), quantas = Object.keys(G).length, extras = (D.extras || []).map(x => `${x.tipo}: ${x.nome}`).join(' · ');
  const uma = c => { const g = G[c.slot]; return `<div class="missao linha a-${c.slot > 40 ? 'Arcanas' : 'Equipamento'}" data-a="${c.slot > 40 ? 'verCarta' : 'pecaVer'}" data-v="${c.slot}"><div class="figura g-${esc(c.grau || '')}" data-dica="${c.slot}"><img src="${esc(c.img)}" alt="">${g ? `<em>${g.i + 1}</em>` : ''}</div>
    <div class="corpo"><div class="nome"><button type="button">${esc(PECA[c.slot] || 'Peça ' + c.slot)}</button><small>${esc(c.nome)} +${c.mais} ${estrelas(c)}</small></div><div>${g ? g.passos.map(x => umPasso(x, 6, true, focoCp() == 'cp' && g.passos.length == 1)).join('') : sem ? '' : '<span class="bom">✔ Nada para melhorar</span>'}</div></div><div class="peso">${g ? pesoMissao(g) : ''}</div></div>` };
  return `<div class="painel itens"><div class="titulo"><h2>Itens equipados e melhorias</h2><div class="fila">${botao}${bt('fecharItens', '', 'Fechar', 'mini fraco')}</div></div>${L.eu.erro ? `<p class="falta">${esc(L.eu.erro)} A lista é da leitura anterior.</p>` : ''}
    <p class="nota">${l.length} peças${sem ? '' : ` · ${quantas} com melhoria`} · lido em ${new Date(quando).toLocaleString('pt-BR', {dateStyle: 'short', timeStyle: 'short'})}${extras ? ' · ' + esc(extras) : ''}</p>${sem ? convite('Para ver as melhorias, escolha uma meta.') : ''}<div class="fileira">${l.map(uma).join('')}</div></div>`;
}
function telaEquipamento() {
  const c = item(peca), sem = semComparar(), P = sem ? [] : procura(), R = c && referencia(c.slot) || {sub: [], god: [], pecas: []};
  const G = sem ? {} : Object.fromEntries(grupos(missoes().L).filter(g => g.slot).map(g => [g.slot, g])), cp = focoCp() == 'cp', g = G[peca];
  const h = telaItens() + `<div class="cartas pecas-eq" style="--n:${Math.ceil(D.itens.filter(x => x.slot < 40).length / 2)}">${porSlot(x => x.slot < 40).map(x => cartaoPeca(x, cp ? G : null)).join('')}</div>${sem ? '' : '<p class="nota legenda-pontos"><i class="bom"></i> linha boa <i class="meio"></i> serve <i class="ruim"></i> fraca, vale sintonizar ' + bt('verTrocas', '', 'Por qual linha começar', 'mini fraco') + '</p>'}`; if (!c) return h;
  const bloco = (t, x) => x ? `<h4>${t}</h4>${x}` : '', pedra = c.slot <= 8 || c.slot == 19 ? 'Manastone' : 'Soulstone', chancePedras = chancePedra(P.filter(x => x[1] >= PEDRA_BOA).map(x => x[0]));
  const soul = !c.sub.length ? '<small>Esta peça não tem soul bind.</small>' : trocarPeca(c) ? c.sub.map(([n, v]) => linha(n, v)).join('') + `<p>As linhas do ${esc(c.nome)} são fixas. Procure uma peça que dê ${esc(bons(c.slot).slice(0, 3).join(', '))}, como ${esc((R.pecas[0] || ['outra do mesmo tipo'])[0])}.</p>`
    : R.sub.length ? quadroSoul(c, R) : c.sub.map(([n, v]) => linha(n, v)).join('');
  const lado = bloco(`O que melhorar nesta peça ${g && g.passos.length > 1 && faixaCp() ? seloCp({v: somaCp(g), fora: [], det: 'Somando os passos abaixo'}) : ''}`, g ? g.passos.map(x => umPasso(x, 4, true)).join('') : '') + bloco('Skills', c.skills.map(s => linha(s.n, '+' + s.v, metas[s.n] ? 'bom' : '', s.i)).join(''))
    + bloco(pedra, c.mg.length ? `<p class="chips">${c.mg.map(([n, v, i]) => `<span class="at ${{bom: 'entra', falta: 'sai'}[corPedra(P, n)] || ''}">${i ? `<img src="${esc(i)}" alt="">` : ''}${esc(n)} <b>${esc(v)}</b>${faixaCp() ? `<small title="Quanto a pedra soma ao Combat Power">${pesoCp(n) == null ? 'CP ?' : cpSolto(pesoCp(n) * numero(v)).replace('≈ ', '')}</small>` : ''}</span>`).join('')}</p>${P.length ? `<details><summary>Quais pedras guardar</summary>${pedrasCp()}${tabelaPedras(classe(), c.mg.map(x => x[0]))}<small>Sair uma ótima ou boa com pedra Superior: ${num(chancePedras)}% por tentativa (${umEm(chancePedras)}).</small></details>` : ''}` : '')
    + bloco('Theostone', [...new Set([...c.god, ...R.god.map(x => x[0])])].map(n => linha((c.god.includes(n) && R.god.length ? '✔ ' : '') + n.replace('Theostone: ', ''), R.god.length && !alvo ? uso(R.god, n) + '%' : '', c.god.includes(n) ? 'bom' : '')).join(''))
    + bloco(alvo ? `Peça de ${esc(alvo.nome)}` : 'Peças mais usadas', R.pecas.slice(0, 3).map(([n, q]) => linha(n, alvo ? '' : q + '%', n == c.nome ? 'bom' : '')).join(''))
    + (sem ? bloco('Atributos', (c.base || []).slice(0, 6).map(([n, v, x]) => linha(n, v + (parseFloat(x) ? ` (+${x})` : ''))).join('')) : '');
  return h + `<div class="painel peca-det"><div class="titulo"><div class="cab"><img src="${esc(c.img)}" alt=""><div><b class="g-${esc(c.grau || '')}">${esc(c.nome)} +${c.mais}</b>${estrelas(c, true)}<small>${esc([PECA[c.slot], c.nivel && 'nível de item ' + c.nivel, c.ampl && 'ampliado +' + c.ampl].filter(Boolean).join(' · '))}</small></div></div></div>
    <div class="peca-corpo"><section class="destaque"><h3>Soul bind ${c.sub.length && !sem ? selo(origem(c.slot)) : ''}</h3>${soul}</section><section>${lado || '<small>Nada mais para mudar nesta peça.</small>'}</section></div></div>${sem ? '' : telaTrocas() + mapaSoul() + `<p class="nota">${fontes()}</p>`}`;
}
const dia = d => (d || '').split('-').reverse().slice(0, 2).join('/');
function fontes() {
  const T = daClasse(), K = COREIA.classes[classe()];
  return (daCoreia() ? `${selo('coreia')} linhas de soul bind de ${num(K.n)} dos melhores ${esc(classe())} PvE da Coreia, pelo <a href="https://kisk.app/scoring" target="_blank" rel="noopener">Kisk</a> e Cielui (${dia(COREIA.quando)}). ` : '')
    + (T ? `${selo('global')} ${daCoreia() ? 'peças, pedras, Theostone e Arcanas' : 'uso'} de ${T.n} dos melhores do Global (${dia(CLASSES.quando)}).${T.n < 8 ? ' Amostra pequena.' : ''}` : 'Ainda sem referência do Global para esta classe.');
}

function telaDaevanion() {
  const F = focoCp(), nos = D.dae[tabu] || [], nomes = D.tabuleiros || {}, comum = tabu <= 4, todos = trocasDae(), T = comum ? todos : trocaPropria(tabu) || {}, compara = !semComparar(), ver = compara ? ler('verDae', '') : 'meus', temMeta = ver != 'meus', so = ver == 'meta', // ver: a camada que ficou sozinha (os nós da pessoa ou os da meta); vazio, as duas, uma por cima da outra
    m = temMeta ? mudancas(tabu) : null, abertos = l => l.filter(x => x.o && x.t != 'Start'), cpNo = x => { const r = faixaCp() && x.t != 'Start' ? cpDosNos([x]) : null; return !r ? '' : r.fora.length && !r.v ? semMedida(x) ? ' · CP não medido' : ' · não mexe no CP' : ` · ${cpSolto(r.v)}` };
  const livre = temMeta && comum ? daeLivre() : undefined;
  const mudam = b => { const t = b > 4 ? mudancas(b) : todos.l.find(t => t.b == b), n = t ? t.fecha.length + t.abre.length : 0; return n ? ` <small class="a-mudar">${n} a mudar</small>` : '' };
  let h = '<p class="fila">' + Object.entries(nomes).map(([b, n]) => bt('tabu', b, esc(n) + (F == 'cp' ? ` <small>${num(arredonda(cpDosNos(abertos(D.dae[b] || [])).v))}</small>` : '') + mudam(b), 'op ' + (b == tabu ? 'sel' : ''))).join('') + '</p>'; if (!nos.length) return h + '<p>Tabuleiro sem dados.</p>';
  const abrir = new Set(m ? m.abre.map(x => x.id) : []), tirar = new Set(m ? m.fecha.map(x => x.id) : []), naMeta = x => !!m && (abrir.has(x.id) || x.o && !tirar.has(x.id)), aceso = so ? naMeta : x => x.o;
  /* uma cor para cada situação, a mesma no tabuleiro, na legenda e no texto. Uma camada só: verde (os da pessoa) ou dourado (os da meta). As duas: verde (a pessoa tem e a meta também), amarelo (falta abrir), vermelho (tem e a meta não) e apagado */
  const estado = x => x.t == 'Start' ? '' : so ? naMeta(x) ? 'alvo' : 'fora' : abrir.has(x.id) ? 'add' : tirar.has(x.id) ? 'rem' : x.o ? '' : 'fora', quantosNos = l => `${l.length} ${l.length > 1 ? 'nós' : 'nó'}`;
  const sou = visita() ? esc(D.perfil.nome) : 'você', diz = {'': m ? `${sou} tem, e a meta também` : 'aberto', add: `a meta tem e ${sou} não: falta abrir`, rem: `${sou} tem e a meta não: tire`, alvo: 'a meta usa', fora: so ? 'a meta não usa' : m ? `nem ${sou} nem a meta usam` : 'fechado'};
  const legenda = so ? m ? [['alvo', 'a meta usa', nos.filter(x => x.t != 'Start' && naMeta(x)).length], ['fora', 'a meta não usa']] : [] : [['on', m ? `${sou} e a meta têm` : 'aberto', abertos(nos).length - tirar.size], ...(m ? [['add', 'falta abrir', abrir.size], ['rem', 'tirar: a meta não tem', tirar.size]] : []), ['fora', m ? 'ninguém usa' : 'fechado']];
  const procura = !m && temMeta && (comum ? F == 'cp' || livre === null || !plano : cristaisEm(tabu).total > 0); // a conta ainda está rodando
  const fazer = !m ? procura ? erroPlano && comum ? contaFalhou() : `<span role="status">${F == 'cp' ? 'Procurando a montagem que mais soma Combat Power…' : `Procurando a melhor montagem com os seus ${num(comum ? cristais().total : cristaisEm(tabu).total)} cristais. Leva alguns segundos…`}</span>` : '' : so ? '' : !abrir.size && !tirar.size ? '<b class="bom">✔ Nada para mudar neste tabuleiro.</b>'
    : `${tirar.size ? `<span><b class="tira-no">Tire ${quantosNos(m.fecha)}:</b> ${esc(resumoNos(m.fecha))}</span>` : ''}${abrir.size ? `<span><b class="abre-no">Abra ${quantosNos(m.abre)}:</b> ${esc(resumoNos(m.abre))}</span>` : ''}`;
  const custo = l => soma(l.map(x => CUSTO_NO[x.g] || 0)), semCristal = comum && m && !so && abrir.size ? custo(m.abre) - custo(m.fecha) - cristais().livres : 0, tiraDe = semCristal > 0 ? todos.l.filter(t => t.b != tabu && custo(t.fecha) > custo(t.abre)).map(t => esc(nomes[t.b])) : [];
  h += `<div class="dae-corpo"><div class="painel">${compara ? `<p class="ver-dae" role="group" aria-label="O que mostrar no tabuleiro">${[['meus', visita() ? 'Os de ' + sou : 'Os meus'], ['meta', 'A meta']].map(([v, n]) => bt('verDae', v, n, `${v} ${!ver || ver == v ? 'sel' : ''}`, `aria-pressed="${!ver || ver == v}"`)).join('')}</p>` : ''}${fazer ? `<p class="fazer-dae">${fazer}${tiraDe.length ? `<small>Os cristais vêm de ${tiraDe.join(' e ')}: tire os nós de lá primeiro.</small>` : ''}${T.perde ? `<small class="perde-dae">Mudar ${comum ? 'os quatro tabuleiros' : 'este tabuleiro'} assim baixaria o Combat Power em ${num(Math.abs(arredonda(comum ? T.cp : T.cp.v)))}. Com esta meta, isso fica fora dos Objetivos.</small>` : ''}</p>` : ''}<p class="legenda-dae">${legenda.map(([c, t, n]) => `<span><i class="no ${c}"></i>${t}${n == null ? '' : ` <b>${n}</b>`}</span>`).join('')}</p>
    ${grade(nos, {cl: classe(), aberto: aceso, marca: estado, dica: x => (x.ef.join(', ') || x.nome) + cpNo(x) + (x.t == 'Start' ? '' : ' · ' + diz[estado(x)])})}`;
  const x = nos.find(y => y.id == no);
  h += `<p style="text-align:center">${x ? `<b>${esc(x.ef.join(', ') || x.nome)}</b>${cpNo(x)}${x.t == 'Start' ? '' : ' · ' + diz[estado(x)]}` : '<small>Clique num nó para ver o que ele dá.</small>'}</p>`;
  if (B) h += campoCristais(comum ? 0 : tabu) + `<p style="text-align:center">${bt('verTabuleiro', doPadrao() ? 'padrao' : B.id, `Ver este tabuleiro em ${esc(doPadrao() ? 'Padrão de ' + classe() : B.nome)}`, 'mini fraco')}</p>`;
  if (faixaCp() && (m || !so)) { const r = tiraSem(cpDosNos(so ? nos.filter(x => x.t != 'Start' && naMeta(x)) : abertos(nos))); h += `<p style="text-align:center">${so ? `A meta deste tabuleiro usa ${num(soma(nos.filter(x => x.t != 'Start' && naMeta(x)).map(x => CUSTO_NO[x.g] || 0)))} cristais e soma` : 'Os nós abertos aqui somam'} <b title="${esc(dicaCp(r))}">${cpSolto(r.v)}</b>${r.fora.length ? ` <small title="${esc(r.fora.join(', '))}">fora os que não têm CP medido</small>` : ''}</p>` }
  const aqui = comum && (T.l.find(x => x.b == tabu) || {}).cp, total = comum && T.l.length && faixaCp() ? `<p>Neste tabuleiro: ${seloCp(aqui) || 'nada muda'} <small>·</small> nos quatro: ${seloCp({v: T.cp, fora: [], det: 'Os quatro tabuleiros dividem os cristais'})}</p>${aqui && aqui.v < 0 && T.cp >= 0 ? '<p class="nota">Este perde um pouco de CP, mas faz parte da troca dos quatro tabuleiros, que no total não perde.</p>' : ''}` : '';
  if (!comum) h += `${m && T.n ? `<p>Com a troca: ${faixaCp() ? seloCp(T.cp) || 'mesmo CP' : ''}${Math.abs(T.dano) >= .05 ? ` <small>·</small> ${pct(T.dano)} de dano` : ''}</p>` : ''}<p class="nota">${PARA_QUE[tabu]} Ele tem cristais próprios: mexer aqui não tira dos outros tabuleiros.${!m && temMeta ? cristaisEm(tabu).total ? '' : ' Escreva acima quantos cristais dele você tem, e a montagem aparece.' : ''}${m && T.n && B && !doPadrao() ? ` Em cima, o mais perto de ${esc(B.nome)} com os seus cristais.` : m && T.n && tabu == 6 && F != 'cp' ? ' A sugestão segue o que os melhores da sua classe mais abrem.' : ''}</p>`;
  else if (m && m.fecha.length + m.abre.length) h += `${total}<small>Os quatro primeiros tabuleiros dividem os mesmos cristais.${F == 'cp' ? ' A montagem é a que mais soma CP com os cristais que você tem, e o dano pode cair. O que não tem CP medido só sai se o ganho compensar.' : livre ? ` Esta é a montagem que mais rende dano na sua ficha com ${num(cristais().total)} cristais${F == 'danocp' && (ler(guardaLivre(), null) || {}).tinha ? ', sem ficar com menos Combat Power do que você tinha' : ''}. Comece pelo centro: cada nó precisa encostar em um já aberto.` : ''}</small>${T.rende || T.perde ? '' : `<p class="nota">Estas trocas ${doPadrao() ? 'deixam as metas em dia' : `aproximam os tabuleiros de ${esc(B ? B.nome : '')}`}, mas não aumentam o dano. Por isso ficam fora dos Objetivos.</p>`}`;
  return h + `</div><div class="lado-dae">${comum ? '' : rendeNos(tabu)}<div class="painel">${filtroNos(nos, aceso, classe(), so ? 'o que os nós da meta dão' : undefined)}</div></div></div>`;
}

/* a classe do personagem da pessoa, mesmo com o perfil de outro aberto */
let classePrincipal = '';
function minhaClasse() {
  if (!visita()) return classe() || '';
  if (!classePrincipal) try { classePrincipal = JSON.parse(localStorage.getItem(`p:${ler('principal', {}).c}:leitura`)).perfil.classe } catch { classePrincipal = '' }
  return classePrincipal;
}
/* ---------- Início ---------- */
/* de cima para baixo: o resumo do personagem, o relógio do jogo e uma apresentação do site. Cada parada diz para que uma página serve, mostra um pedaço dela com os dados da pessoa e leva até lá */
const ESQUELETO = '<div class="painel esqueleto"></div>'.repeat(2);
function telaInicio() {
  if (!perfil) return `<section class="heroi vago"><div><h1>Deixe seu personagem mais forte</h1><p>Escreva o nome dele e veja o que falta em cada peça, quais skills subir e por onde começar.</p>${formBusca('palco', 'Nome do seu personagem')}</div></section>${telaHoje}${telaGuia([])}`;
  if (!D) return erro ? `<div class="painel falta">${esc(erro)} ${bt('atualizar', '', 'Tentar de novo', 'mini')}</div>` : ESQUELETO;
  return `${telaHeroi()}${telaSemana()}${telaHoje}${telaGuia(semComparar() ? [] : variar(ordenar(grupos(missoes().L))))}`;
}
/* quem é, o Combat Power e o caminho dele: as masmorras que cada valor abre e, no fim, os melhores da classe. À direita, o que mudou por último e a porta para a Visão geral */
function telaHeroi() {
  const p = D.perfil, T = semComparar() ? null : daClasse(), ref = alvo ? alvo.cp : T && T.cp, cps = ler('cps', []), desde = cps.length > 1 && p.cp - cps[0].cp, porta = !coreano() && JOGO.masmorras.find(([cp]) => cp > p.cp);
  const novas = ler('historico', []).filter(x => x.nome == p.nome).flatMap(x => x.l.map(m => ({...m, t: x.t}))).slice(0, 2);
  const falta = v => `<b>${num(v)}</b>`, fim = Math.max(ref || 0, p.cp || 0, porta ? porta[0] : 0) || 1, em = v => (100 * v / fim).toFixed(1) + '%', lider = alvo ? alvo.nome : 'os melhores da classe';
  const diz = [porta ? `Próxima masmorra: <b>${esc(porta[1])}</b>. Faltam ${falta(porta[0] - p.cp)} de CP.` : 'Você já tem CP para todas as masmorras.', !ref ? '' : ref > p.cp ? `Até ${esc(lider)}, faltam ${falta(ref - p.cp)}.` : `Você já passou ${alvo ? 'de ' + esc(lider) : 'da média dos melhores da classe'}.`];
  const trilha = !p.cp || coreano() ? '' : `<div class="trilha" style="--eu:${(p.cp / fim).toFixed(4)}"><i></i>${JOGO.masmorras.filter(([v]) => v <= fim).map(([v, n]) => `<span class="degrau ${v <= p.cp ? 'ja' : ''}" style="left:${em(v)}" title="${esc(n)}: ${num(v)} de CP"></span>`).join('')}${ref > p.cp ? `<span class="degrau fim" style="left:${em(ref)}" title="${alvo ? esc(lider) : `Média dos melhores da classe em ${dia(CLASSES.quando)}`}: ${num(ref)} de CP"></span>` : ''}<span class="voce">${ESTRELA}</span></div><small class="nota">${diz.join(' ')}</small>`;
  return `<section class="heroi"><span class="aro">${p.img ? `<img src="${esc(p.img)}" alt="">` : ''}</span><div class="heroi-cp"><h1>${esc(p.nome)}</h1><small>${esc(`${p.classe} nível ${p.nivel}, de ${p.servidor}${p.legiao ? `, legião ${p.legiao}` : ''}`)}</small>
    <p><b class="cp">${p.cp ? num(p.cp) : '—'}</b> <span>Combat Power${desde ? `<small class="${desde > 0 ? 'bom' : ''}">${desde > 0 ? '+' : ''}${num(desde)} desde ${dia(cps[0].d)}</small>` : ''}</span>${p.nivelItem ? `<span class="heroi-item"><b>${num(p.nivelItem)}</b><small>Item level</small></span>` : ''}</p>${trilha}</div><div class="heroi-lado">${novas.length ? `<small>O que mudou por último</small>${novas.map(m => umaMudanca(m)).join('')}${bt('janela', 'historico', 'ver tudo', 'link')}` : ''}${abasVisiveis().includes('Personagem') ? bt('aba', 'Personagem', 'Abrir a Visão geral') : ''}</div></section>`;
}

/* ---------- a apresentação do site ---------- */
/* um losango por parada, na linha dourada da trilha do Combat Power: dourado cheio, está em dia; dourado vazado, tem o que fazer. A estrela desce com a página */
const PARADAS = [
  ['Objetivos', 'A lista do que fazer agora, do que mais ajuda para o que menos ajuda. O que você já resolveu no jogo sai dela sozinho.'],
  ['Inventário', 'A sua bolsa e os dois baús numa lista só: busque um item e veja quanto você tem e onde está.'],
  ['Equipamento', 'Cada peça por dentro: quais linhas manter, quais trocar e a chance de vir a que você quer.'],
  ['Skills', 'Escreva o nível que você quer em cada skill e veja o caminho até lá. Aqui também ficam os presets da sua barra.'],
  ['Arcanas', 'Quais Arcanas usar em cada vaga, contando o bônus de conjunto, e em quais vale a pena investir.'],
  ['Daevanion', 'Os tabuleiros com os nós que valem a pena abrir, sem gastar cristal à toa.'],
  ['Pantheon', 'Quais peças do Pantheon servem para a sua meta e quanto cada uma rende.'],
  ['Títulos', 'Os três títulos que você usa, qual dos seus rende mais em cada vaga e quais valem ir buscar.'],
  ['Genus', 'As linhas que os seus pets dão: quais travar, quais sortear de novo e quantos cristais isso custa em média.'],
  ['Calculadora', 'De onde vem o seu dano e o que muda nele se você mexer em um atributo ou em uma skill.'],
  ['Bosses', 'O que cada boss faz e como passar, dungeon por dungeon, na ordem da vida dele.'],
  ['Lutas', 'O que o Aion2Dps gravou, chefe por chefe: o seu DPS, o tempo parado e onde dá para ganhar mais.'],
  ['Mapa', 'Os mapas de Atreia com o que existe em cada canto. Dá para marcar pontos seus e montar rotas de farm.'],
  ['Season', 'As missões da semana e da temporada, com o que elas pagam e se dá tempo de chegar no prêmio que você quer.'],
  ['Abismo', 'O que comprar com os Abyss Points, na ordem, e de onde eles vêm.'],
  ['Arena', 'Quantas partidas ainda pagam nesta semana e o que cada uma rende.'],
  ['Nightmare', 'Até que nível você venceu cada chefe, o que falta e o que comprar com os fragmentos.'],
  ['Growth', 'As entradas que somem na quarta e as masmorras que o seu CP já abre.'],
  ['Builds', 'Monte uma build, guarde quantas quiser e use qualquer uma como meta.'],
  ['Classes', 'O que os melhores de cada classe usam: skills, peças, Arcanas e tabuleiros.'],
  ['Aion2Dps', 'A conexão com o programa que grava as suas lutas: de que pasta o Illume lê e o que já chegou.'],
];
const barraDe = (nome, parte, diz) => `<div class="medida"><span>${esc(nome)}</span><div class="barra"><i style="width:${Math.min(100, 100 * parte)}%"></i></div><b>${diz}</b></div>`;
const AMOSTRAS = {
  Objetivos: lista => lista.slice(0, 3).map(g => `<div class="amostra-li"><div class="figura g-${esc(g.grau || '')}" ${g.slot ? `data-dica="${g.slot}"` : ''}>${g.img ? `<img src="${esc(g.img)}" alt="">` : icone(g.cat)}</div><div class="corpo"><b>${esc(g.nome)}</b> <small>${esc(g.sub)}</small>${umPasso(g.passos[0], 2, false, true)}</div>${pesoMissao(g)}${bt('ver', g.k, 'Ver', 'mini fraco', `aria-label="Ver ${esc(g.nome)}"`)}</div>`).join(''),
  Equipamento: () => `<div class="pecas amostra-pecas">${LADOS.flat().filter(item).map(s => quadroPeca(s)).join('')}</div>`,
  Skills: () => `<div class="mini-skills">${D.skills.filter(s => s.c != 'Dp').sort((a, b) => b.v - a.v).slice(0, 12).map(s => slotSkill(s.n, {nivel: s.v})).join('')}</div>`,
  Arcanas: () => `<div class="pecas cartas6">${CARTAS.map(s => quadroPeca(s)).join('')}</div>`,
  Daevanion: () => `<div class="amostra-dae">${Object.entries(D.dae || {}).map(([b, l]) => { const n = l.filter(x => x.t != 'Start'), o = n.filter(x => x.o).length; return barraDe(D.tabuleiros[b] || b, o / n.length, `${o} de ${n.length}`) }).join('')}</div>`,
  Títulos: () => `<div class="chips">${meusTitulos().usa.map(x => `<span class="at"><b class="nome-tit g-${x.g}">${esc(x.n)}</b> ${TIPOS_TIT[x.t].toLowerCase()}</span>`).join('')}</div>`,
  Genus: () => { const E = estadoGen(); return E.J && !E.calcula ? `<div class="amostra-gen">${E.quadros.map(Q => `<span>${medalhaGen(Q)}<b>${Q.n}</b><small>${Math.round(100 * Q.parte)}% do máximo</small></span>`).join('')}</div>` : '' },
  Pantheon: () => { const p = D.perfil.faccao && lerPantheon(D, D.perfil.faccao); return p ? `<div class="chips">${Object.entries(p.por).flatMap(([, l]) => Object.entries(l)).filter(([, v]) => v).map(([g, v]) => `<span class="at">${esc(g)} <b>${v}</b></span>`).join('')}</div>` : '' },
  Calculadora: () => {
    const c = item(1), W = c && pesosProntos(); if (!W) return '';
    const l = Object.keys(SORTEIO.soul_chance[1] || {}).map(n => [n, tetoLinha(c, n)]).map(([n, v]) => ({n, v, d: danoLinha(n, v, W)})).filter(x => x.d > 0).sort((a, b) => b.d - a.d).slice(0, 5);
    return l.length ? `<small>quanto uma linha no máximo na sua arma soma ao dano</small>${l.map(x => barraDe(`${x.n} ${comUnidade(x.n, x.v)}`, x.d / l[0].d, `+${x.d.toLocaleString('pt-BR', {maximumFractionDigits: 1})}%`)).join('')}` : '';
  },
  Mapa: () => `<div class="amostra-mapas">${MAPA.vitrine('mapaDoInicio')}</div>`,
  Builds: () => { const l = minhasBuilds().slice(0, 4); return l.length ? `<div class="fila">${l.map(b => bt('verBuildDoInicio', b.id, `<img src="${iconeClasse(b.classe)}" alt="">${esc(b.nome)}`, 'fraco amostra-build')).join('')}</div>` : '' },
  Classes: () => `<div class="classes-mini">${Object.keys(CLASSES.classes).map(c => bt('verClasse', c, `<img src="${iconeClasse(c)}" alt=""><span>${c}</span>`, 'fraco', `title="O que os melhores de ${c} usam"`)).join('')}</div>`,
};
const SEM_PERSONAGEM = ['Mapa', 'Builds', 'Classes'];
/* quanto há para fazer em cada página: a parada já diz se vale a visita */
function faltaEm(t, lista) {
  if (semComparar() || !['Objetivos', 'Skills', 'Arcanas', 'Equipamento', 'Pantheon', 'Daevanion', 'Títulos', 'Genus'].includes(t)) return null;
  const l = t == 'Objetivos' ? lista : lista.filter(g => g.cat == t), cp = focoCp() == 'cp' && t != 'Objetivos' ? arredonda(soma(l.map(somaCp))) : 0, livres = t == 'Skills' ? pontos().livres : 0;
  return livres ? `${livres} ponto${livres > 1 ? 's' : ''} livre${livres > 1 ? 's' : ''}` : cp ? textoCp(cp) : l.length ? `${l.length} para fazer` : calculando() ? 'calculando…' : '';
}
function telaGuia(lista) {
  const parada = (nome, diz, {desenho, falta = null, botao = '', amostra = ''}) => `<section class="parada ${falta ? 'a-fazer' : falta === '' ? 'em-dia' : ''} ${amostra ? '' : 'so-texto'}"><i class="marco" aria-hidden="true"></i><div class="diz"><h3>${desenho}${nome}${falta == null ? '' : falta ? `<small>${falta}</small>` : '<small class="bom">em dia</small>'}</h3><p>${diz}</p>${botao}</div>${amostra ? `<div class="amostra">${amostra}</div>` : ''}</section>`;
  const abre = abasVisiveis(), k = D && !coreano() ? metaAtual() : '', metasDaqui = !k ? '' : [...metasProntas(), 'skills', 'jogador'].map(v => bt('meta', v, `${figuraMeta(v)}<span><b>${esc(nomeMeta(v))}</b><small>${esc(v == 'jogador' && !jogador ? 'siga a build de alguém que você conhece' : dizMeta(v))}</small></span>`, `fraco ${v == k ? 'sel' : ''}`, `aria-pressed="${v == k}"`)).join('');
  const amostraDe = t => { if (!D && !SEM_PERSONAGEM.includes(t)) return ''; try { return AMOSTRAS[t] ? AMOSTRAS[t](lista) : '' } catch (e) { console.error('amostra', t, e); return '' } };
  return `<section class="painel guia"><h2>O que você encontra aqui</h2><p class="nota">${D ? 'Role a página: cada parte diz para que serve, mostra como você está e tem um botão para abrir.' : 'Role a página para ver o que cada parte faz. Com o seu personagem escolhido, elas mostram os seus números.'}</p><div class="paradas"><div class="descida" aria-hidden="true"><span>${ESTRELA}</span></div>
    ${coreano() ? '' : parada('Meta', 'Diga o que você quer e o site inteiro faz as contas para isso. Você troca quando quiser, no alto da página.', {desenho: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4M5 4h13l-3 4.500 3 4.500H5"/></svg>`, amostra: metasDaqui && `<div class="escolhas">${metasDaqui}</div>`})}
    ${PARADAS.filter(([t]) => abre.includes(t) || !perfil).map(([t, diz]) => parada(NOME_ABA[t] || t, diz, {desenho: icone(t), falta: D ? faltaEm(t, lista) : null, botao: abre.includes(t) ? bt('aba', t, `Abrir ${NOME_ABA[t] || t}`, 'fraco') : '', amostra: amostraDe(t)})).join('')}</div></section>`;
}
/* enquanto alguma conta roda, "em dia" ainda não é resposta */
const calculando = () => lendo || !!pedindoPlano || (temDano() && focoCp() != 'cp' && !pesosProntos()) || !!(D.dae || {})[1] && !erroPlano && !mudancas('1');
const ACOES_INICIO = {
  verHoje: () => { irPara('Início'); desenhar(); $('hoje').scrollIntoView({block: 'center'}) },
  mapaDoInicio: k => { irPara('Mapa'); desenhar(); MAPA.ACOES.mapaIr(k) }, verBuildDoInicio: v => { irPara('Builds'); ACOES.verBuild(v) },
};

const TELAS = {Início: telaInicio, Objetivos: telaObjetivos, Builds: () => telaBuilds(), Classes: () => telaClasses(), Personagem: telaPersonagem, Inventário: () => telaInventario(), Equipamento: telaEquipamento, Arcanas: telaArcanas, Skills: telaSkills, Daevanion: telaDaevanion, Pantheon: () => telaPantheon(), Títulos: () => telaTitulos(), Genus: () => telaGenus(), Bosses: () => telaBosses(), Calculadora: () => telaCalculadora(), Lutas: () => telaLutas(), Mapa: () => MAPA.tela(), Season: () => telaSeason(), Abismo: () => telaAbismo(), Arena: () => telaArena(), Nightmare: () => telaNightmare(), Growth: () => telaGrowth(), Aion2Dps: () => telaConexao()};
const DA_SEMANA = ['Season', 'Abismo', 'Arena', 'Nightmare', 'Growth'];
const DESENHOS = {
  Início: 'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z', Personagem: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5',
  Objetivos: 'M11 6h10M11 12h10M11 18h10M3 6l1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17', Builds: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 12h.01',
  Classes: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', Skills: 'M13 2L4 14h7l-1 8 9-12h-7z', Arcanas: 'M5 6h8a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM8 3h11a2 2 0 0 1 2 2v12',
  Equipamento: 'M12 2l8 3v6c0 5-3.4 9-8 11-4.6-2-8-6-8-11V5z', Daevanion: 'M12 2l4 4-4 4-4-4zM12 14l4 4-4 4-4-4zM6 8l4 4-4 4-4-4zM18 8l4 4-4 4-4-4z',
  Calculadora: 'M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM8.5 7h7M8.5 12h.01M12 12h.01M15.500 12h.01M8.500 16.500h.01M12 16.500h.01M15.500 16.500h.01',
  Lutas: 'M3 21h18M6 17v-5M10.5 17V7M15 17v-7M19.5 17V4', Bosses: 'M5 3c0 4 1 6 3 7M19 3c0 4-1 6-3 7M12 8c-4 0-6.500 2.800-6.500 6.300 0 2 1 3.400 2.500 4.200V21h8v-2.500c1.500-.8 2.500-2.200 2.500-4.200C18.500 10.800 16 8 12 8zM9.300 14h.01M14.700 14h.01',
  Season: 'M12 2.500l2.900 6 6.600.900-4.800 4.600 1.200 6.500L12 17.300l-5.900 3.200 1.200-6.500L2.500 9.400l6.600-.900z', Abismo: 'M12 2l7 8-7 12-7-12zM5 10h14M12 2l-3 8 3 12 3-12z',
  Arena: 'M4 4l12 12M20 4L8 16M4 4v3.500l9.500 9.500M20 4v3.500L10.500 17M5 15l4 4M19 15l-4 4M6 18l-2.500 2.500M18 18l2.500 2.500', Nightmare: 'M20 14.500A8.500 8.500 0 1 1 9.500 4a7 7 0 0 0 10.500 10.500zM16 4v4M14 6h4', Growth: 'M4 21V10a8 8 0 0 1 16 0v11M4 21h16M12 17v-7M9 12.500l3-3 3 3',
  Inventário: 'M5 9h14v11a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1zM8.500 9V6.500a3.500 3.500 0 0 1 7 0V9M5 14h14M12 12.500v3',
  Aion2Dps: 'M9 3v5M15 3v5M6.500 8h11v3.500a5.500 5.500 0 0 1-11 0zM12 17v4',
  Mapa: 'M9 4L3 6.500v13.500l6-2.500 6 2.500 6-2.500V4l-6 2.500zM9 4v13.500M15 6.500V20',
  Genus: 'M12 12.500c-3 0-5.500 2.600-5.500 5 0 1.500 1.200 2.500 2.700 2.500 1 0 1.800-.500 2.800-.500s1.800.500 2.800.500c1.500 0 2.700-1 2.700-2.500 0-2.400-2.500-5-5.500-5zM5.300 9.500v1.800M9.500 5v2.200M14.500 5v2.200M18.700 9.500v1.800',
  Títulos: 'M3 7h18v7H3zM6.5 14v6l2.500-1.800L11.500 20v-6M8 10.500h8',
  Pantheon: 'M3 9l9-6 9 6zM5.5 9v9M10 9v9M14 9v9M18.5 9v9M3.5 18h17M2.5 21h19',
};
const icone = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${DESENHOS[n]}"/></svg>`;
/* sem personagem dá para montar build e ver o mapa; num perfil da Coreia, as peças no lugar das builds */
const abasVisiveis = () => !perfil ? ['Início', 'Builds', 'Classes', 'Mapa', ...(BOSSES.grupos ? ['Bosses'] : []), 'Aion2Dps'] : coreano() ? ['Início', 'Personagem', 'Mapa'] : Object.keys(TELAS).filter(t => (t != 'Lutas' || temLutas()) && (t != 'Inventário' || temInv()) && (t != 'Bosses' || BOSSES.grupos) && (![...DA_SEMANA, 'Genus'].includes(t) || !visita()) && (SEMANA.season || !DA_SEMANA.includes(t)));
const doEndereco = () => { try { return decodeURIComponent(location.hash.slice(1)) } catch { return '' } };
function irPara(v, historico = true) {
  if (v == 'Início' && coreano()) { const pr = ler('principal', null); if (pr) abrir(pr); else perfil = D = null } // o início é sempre o do personagem da pessoa
  if (v != 'Builds') voltaBuild = '';
  if (v == 'Bosses' && aba == v) lugarBos = ''; // tocar de novo no menu volta para os cards
  aba = v; cat = null; todas = false; aviso = ''; no = null; if (v == 'Builds' && !vendoBuild) parte = 'Skills'; fecharBalao(); scrollTo(0, 0);
  if (historico && doEndereco() != v) history.pushState(null, '', '#' + encodeURIComponent(v));
}
const trocaMelhores = () => `<span class="troca">${[['coreia', 'Coreia'], ['global', 'Global']].map(([k, n]) => bt('melhores', k, n, melhores == k ? 'sel' : '', `aria-pressed="${melhores == k}"`)).join('')}</span>`;

function telaDe(aba) {
  try { return TELAS[aba]() } catch (e) { console.error(aba, e); return `<div class="painel falta" role="alert">Esta página não abriu. ${bt('recarregar', '', 'Tentar de novo', 'mini')}</div>` }
}
const pintado = {};
const pintar = (id, html) => { if (pintado[id] !== html) $(id).innerHTML = pintado[id] = html }; // sem mudança não mexe na tela
let abaPintada = '';
function desenhar() {
  if (!abasVisiveis().includes(aba)) aba = abasVisiveis()[0];
  const foco = document.activeElement && document.activeElement.id, textos = [...$('tela').querySelectorAll('input[id]:not(.tecla,[data-meta])')].filter(i => i.id != 'cristais' && !i.dataset.tenho || i == document.activeElement).map(i => [i.id, i.value]), titulo = d => d.querySelector('summary').textContent.replace(/[\d.,]+/g, ''), abertos = new Set([...document.querySelectorAll('details[open]')].map(titulo)), mudou = aba != abaPintada, meta = document.activeElement && document.activeElement.dataset.meta ? document.activeElement : null, escrito = meta && meta.value != meta.defaultValue ? meta.value : null;
  abaPintada = aba; document.title = `${NOME_ABA[aba] || aba} · Illume`; $('tela').classList.toggle('entra', mudou); document.body.classList.toggle('no-mapa', aba == 'Mapa');
  pintar('faixa', telaFaixa());
  pintar('abas', telaAbas()); pintar('baixo', telaBaixo()); marcarAba(); pintar('quem', telaQuem()); pintar('acoes', telaAcoes()); pintar('suaMeta', barraDaMeta());
  pintar('tela', ['Início', 'Builds', 'Classes', 'Mapa', 'Bosses', 'Aion2Dps'].includes(aba) || D ? telaDe(aba) : erro ? telaInicio() : ESQUELETO);
  textos.forEach(([id, v]) => { if ($(id)) $(id).value = v });
  if (!mudou) document.querySelectorAll('details').forEach(d => d.open = abertos.has(titulo(d)));
  if (escrito != null && $(foco)) $(foco).value = escrito;
  if (foco && $(foco) && document.activeElement != $(foco)) { $(foco).focus({preventScroll: true}); if (meta && escrito == null) $(foco).select() }
  if (aba == 'Mapa') MAPA.montar();
  if (balao.slot) abrirBalao(balao.slot); // fecha sozinho se a peça não está mais na tela
  if (D) pedirMedidor();
  relogio();
}
/* ---------- personagens ---------- */
function carregarGuardado() {
  D = ler('leitura', null); jogador = ler('alvo', null); base = ler('base', null); [D, jogador].forEach(x => x && artes(x.itens)); plano = ler('plano', null); metas = ler('metas', {}); barra = ler('barra', {}); arrumarColunas(); concluidas = ler('concluidas', []); quando = ler('quando', 0);
  if (jogador && !jogador.c) { const c = ler('recentesAlvo', []).find(x => x.nome == jogador.nome && x.servidor == jogador.servidor); jogador = c && D ? {classe: D.perfil.classe, ...jogador, c: c.c, s: c.s, r: c.r} : null } // leituras antigas não guardavam de onde vieram
  if (!base) { // primeira vez com builds: nada do que a pessoa tinha escolhido se perde
    const velhas = ler('metasAntes', null) || (jogador ? {} : metas); base = jogador ? 'jogador' : visita() ? 'ninguem' : 'padrao';
    if (D && Object.keys(velhas).length && !/Xukania/.test(ler('preset', ''))) gravar('presets', [...ler('presets', []), {id: 'm' + Date.now(), nome: 'Minhas metas de antes', classe: D.perfil.classe, metas: velhas}]);
    gravar('base', base); ['preset', 'desfazer', 'metasAntes'].forEach(apagar);
  }
  /* antes, os níveis mudados ficavam presos a cada base; agora são uma meta só, "Minhas skills" */
  const a = ler('ajustes', {}), presos = Object.keys(a).filter(k => k != 'skills');
  if (presos.length) { const meus = a[base] || a.skills || a[presos[0]]; if (a[base]) { base = 'skills'; gravar('base', base) } gravar('ajustes', {skills: meus}) }
  if (!['padrao', 'ninguem'].includes(base) && focoSoul() == 'cp') { base = 'padrao'; gravar('base', base) }
  L = {eu: {}, meta: {}}; acertar();
}
function lembrar(k, c) { gravar(k, [c, ...ler(k, []).filter(x => x.c != c.c)].slice(0, 12)) }
function abrir(c) {
  if (!visita() && D) classePrincipal = D.perfil.classe;
  perfil = c; gravar('perfil', c); if (!ler('principal', null)) gravar('principal', c); lembrar('recentesEu', c);
  achados = {}; vendoBuild = null; $('recado').hidden = true; skill = aviso = erro = ''; no = cat = null; lendo = false;
  carregarGuardado(); desenhar(); atualizar();
}
const escolhido = v => { const [k, i] = v.split(':'); return (achados[k] || ler(k, []))[i] };

/* ---------- artes e contas da leitura ---------- */
/* cada conjunto de Arcana tem a sua arte. O site oficial só publica a arte quadrada, sem a moldura do jogo (desde 23/12/2026, em todas);
   por isso as 30 cartas, já com a moldura, estão na pasta cartas */
const CARTA_DE = {41: 'Grail', 42: 'Parchment', 43: 'Compass', 44: 'Bell', 45: 'Mirror', 46: 'Libra'}, ARTE_DE = {Punishment: 'PveSet1', Indomitability: 'PvpSet1', Protection: 'CureSet1', Vigor: 'PveSet2', Magic: 'DefenceSet2'};
const OFICIAL = 'https://assets.playnccdn.com/static-aion2-gamedata/resources/'; // a reserva, se faltar o arquivo na pasta
function imgCarta(slot, conj) { return `cartas/Icon_Arcana_Card_${CARTA_DE[slot]}_u_${ARTE_DE[conj]}.webp` }
const artes = l => l.forEach(x => { x.nome ||= `${PECA[x.slot] || 'Peça'} da Coreia`; x.img = CARTA_DE[x.slot] && ARTE_DE[familia(x.nome)] ? imgCarta(x.slot, familia(x.nome)) : x.img || '' });
/* os nós dependem só de quais skills são meta, dos cristais e do que já está aberto: mudar o nível de uma meta não refaz a conta, que passa de 10 s com os tabuleiros zerados */
const planosFeitos = new Map(); let pedindoPlano = '', erroPlano = '';
const contaFalhou = () => `<span class="falta" role="alert">Daevanion: ${esc(erroPlano)}</span> ${bt('dePlano', '', 'Tentar de novo', 'mini')}`;
async function pedirPlano() {
  if (!D || semComparar() || montaDeNovo()) { plano = null; pedindoPlano = ''; return } // com os tabuleiros fechados, a montagem é feita na página (daeLivre)
  const nosAlvo = B && !doPadrao() ? B.nos : [], args = {c: perfil.c, s: perfil.s, r: perfil.r, m: JSON.stringify(Object.keys(metas).sort()), a: JSON.stringify(nosAlvo.filter(i => COMUNS.includes(tabDe(i)))), k: cristais().total}, qual = JSON.stringify([args, abertosJa()]); // no padrão, só as skills das metas: mexe o mínimo
  if (planosFeitos.has(qual)) { pedindoPlano = ''; plano = planosFeitos.get(qual); gravar('plano', plano); desenhar(); return }
  if (pedindoPlano == qual) return; pedindoPlano = qual; erroPlano = '';
  try { const j = await json('api/plano', args); planosFeitos.set(qual, j); if (pedindoPlano != qual || !perfil || perfil.c != args.c) return; plano = j; gravar('plano', j); desenhar() } // a resposta de um pedido antigo fica guardada, mas não entra na tela
  catch (e) { if (pedindoPlano == qual) { pedindoPlano = ''; erroPlano = e.message; desenhar() } }
  if (pedindoPlano == qual) pedindoPlano = '';
}
/* ---------- ações ---------- */
const ACOES = {
  pontosCp: () => {
    const v = Math.round(+$('ptsCp').value), n = comPontos().filter(s => pontosDe(s.n)).length, t = Math.min(v, n * custoPontos(MAX_PONTOS)); if (!(v >= n)) { avisar(`Escreva quantos pontos de skill o personagem tem, contando o nível 1 de cada skill: pelo menos ${n}.`); return false }
    if (D.perfil.nivel < 45) gravar('pts', t); verPts = {c: perfil.c, total: t, aberto: true}; $('ptsCp').value = t;
  },
  pontosFecha: () => { verPts = {c: perfil.c, aberto: false}; $('ptsCp').value = orcamento().total },
  recarregar: () => { location.reload(); return false }, dePlano: () => { pedirPlano() },
  aba: v => { if (v == 'Builds') { voltaBuild = ''; if (aba == v) vendoBuild = null } irPara(v) }, ver: verMissao, verDae: v => { const outra = v == 'meus' ? 'meta' : 'meus'; gravar('verDae', ler('verDae', '') == outra ? '' : outra) }, /* desligar a única ligada acende a outra: o tabuleiro nunca fica vazio */ melhores: v => { melhores = v; gravar('melhores', v) },
  visitaMeta: () => { const c = perfil; abrir(ler('principal', null)); usarAlvo(c); return false },
  cat: v => { cat = v || null; todas = false }, todas: () => { todas = !todas }, tabu: v => { tabu = v; no = null }, no: v => { no = v }, verNo: v => { verNos.delete(v) || verNos.add(v) }, verNoLimpa: () => { verNos.clear() }, rendeTudo: () => { todosRende = !todosRende }, skill: v => { skill = v; aviso = '' },
  peca: v => { v > 40 ? carta = +v : peca = +v }, pecaVer: v => { peca = +v; desenhar(); document.querySelector('.peca-det').scrollIntoView({block: 'center', behavior: 'smooth'}); return false },
  buscarItens: () => { verItens = true; atualizar(true) }, fecharItens: () => { verItens = false }, verCarta: v => { carta = +v; irPara('Arcanas') }, trocas: v => { trocas = +v; gravar('trocas', trocas); acertar() }, mover, verTabuleiro: v => { voltaBuild = aba; vendoBuild = v; parte = 'Daevanion'; tabuBuild = tabu; irPara('Builds') },
  metaNova: v => { mudarMeta(v, 1); const i = $('meta-' + v); if (i) { i.focus(); i.select() } return false }, verTabu: v => { tabu = v; irPara('Daevanion') }, irPeca: v => { peca = +v; irPara('Equipamento') },
  mais: v => mudarMeta(v, 1), menos: v => mudarMeta(v, -1), tirar: v => { delete metas[v]; aviso = ''; mudouMeta() },
  subir: v => { const l = Object.keys(metas), i = l.indexOf(v); [l[i - 1], l[i]] = [l[i], l[i - 1]]; metas = Object.fromEntries(l.map(n => [n, metas[n]])); mudouMeta() },
  principalAbrir: () => { abrir(ler('principal', null)); return false }, principalTrocar: () => { gravar('principal', perfil); gravar('perfil', perfil); lembrar('recentesEu', perfil) },
  ...ACOES_INICIO, ...ACOES_BUILD, ...ACOES_TOPO, ...ACOES_BARRA, ...ACOES_PRESETS, ...ACOES_DPS, ...ACOES_PAN, ...ACOES_TIT, ...ACOES_GEN, ...ACOES_SOUL, ...ACOES_LUTAS, ...ACOES_SEM, ...ACOES_SEA, ...ACOES_ABI, ...ACOES_ARE, ...ACOES_NIG, ...ACOES_BOS, ...ACOES_CON, ...ACOES_INV, ...MAPA.ACOES,
};
document.addEventListener('click', e => { const el = e.target.closest('[data-a]'); if (!el || el.disabled || ACOES[el.dataset.a](el.dataset.v, el) === false) return; anotarBuild(); desenhar() });
/* a build aberta entra no histórico: o Voltar do navegador fecha a build antes de sair da página */
function anotarBuild() { if (aba == 'Builds' && ((history.state || {}).build || null) != vendoBuild) history.pushState({build: vendoBuild}, '', '#Builds') }
/* passar o mouse mostra o balão; clicar fixa; clicar fora ou Esc fecha */
const pecaDe = e => { const el = e.target.closest && e.target.closest('[data-peca]'); return el && +el.dataset.peca };
const dicaDe = e => { const el = e.target.closest && e.target.closest('[data-dica]'); return el && +el.dataset.dica }; // só mostra ao passar; o clique ali já faz outra coisa
document.addEventListener('mouseover', e => { if (balao.fixo) return; const s = pecaDe(e) || dicaDe(e); if (s) { if (s != balao.slot) abrirBalao(s, false) } else if (balao.slot && !e.target.closest('#balao')) fecharBalao() });
document.addEventListener('click', e => { const s = pecaDe(e); if (s) balao.fixo && balao.slot == s ? fecharBalao() : abrirBalao(s, true); else if (balao.slot && !e.target.closest('#balao')) fecharBalao() });
document.addEventListener('keydown', e => { if (e.key == 'Escape') fecharBalao(); if (e.key == 'Enter' && e.target.id == 'ptsCp' && ACOES.pontosCp() !== false) desenhar() });
document.addEventListener('scroll', () => { if (balao.slot) abrirBalao(balao.slot) }, {passive: true});
document.addEventListener('submit', e => { e.preventDefault(); if (e.target.id != 'formPasta') return procurar(e.target); const v = $('conPasta').value.trim(); if (v) pedirConexao({acao: 'usar', pasta: v}) });
addEventListener('popstate', e => { const v = doEndereco(); if (abasVisiveis().includes(v)) { vendoBuild = v == 'Builds' && e.state ? e.state.build : null; irPara(v, false); desenhar() } });
document.addEventListener('change', e => { const n = e.target.dataset.meta, v = parseInt(e.target.value, 10); if (!n) return; e.target.defaultValue = e.target.value; if (v > 0) mudarMeta(n, v - (metas[n] || sk(n).v)); e.target.value = e.target.defaultValue = metas[n] });
document.addEventListener('change', e => { if (e.target.id == 'cristais') { const v = Math.round(+e.target.value), b = tabu > 4 ? tabu : ''; const min = b ? cristaisEm(b).usados : usados(); if (v > 0) { gravar('cristais' + b, {v: Math.min(999, Math.max(v, min)), de: 'meu'}); if (v < min) avisar(`Você já usa ${min} cristais aqui, então o total não pode ser menor.`) } else avisar('Escreva quantos cristais você tem, em número.'); desenhar(); if (!b) pedirPlano() } });
document.addEventListener('change', e => { if (e.target.id == 'ordem') { ordem = e.target.value; gravar('ordem', ordem); desenhar() } });
document.addEventListener('error', e => { const u = e.target.src || ''; if (u.includes('/cartas/')) e.target.src = OFICIAL + u.split('/').pop().replace('.webp', '.png'); else if (e.target.tagName == 'IMG') e.target.classList.add('falhou') }, true); // sem a carta pronta, mostra a arte oficial; sem internet, fica só a moldura
document.addEventListener('change', e => { const i = e.target.dataset.tecla; if (i) { teclas = TECLAS.map((_, k) => k == i ? e.target.value.trim() : teclas[k] || ''); gravar('atalhos', teclas); desenhar() } });
document.addEventListener('dragstart', e => {
  const s = e.target.closest('.slot[data-n]'), col = !s && e.target.closest('.coluna[data-c]');
  if (s) { arrasto = {k: s.dataset.k, n: s.dataset.n}; e.dataTransfer.setData('text', arrasto.n); e.dataTransfer.effectAllowed = arrasto.k ? 'move' : 'copy' }
  else if (col) { arrasto = {col: col.dataset.c}; e.dataTransfer.setData('text', nomeTecla(col.dataset.c)); e.dataTransfer.effectAllowed = 'move'; col.classList.add('indo') }
});
let mira = null; // onde o que está sendo arrastado vai cair
const mirar = el => { if (mira != el) { if (mira) mira.classList.remove('mira'); mira = el; if (el) el.classList.add('mira') } };
const ondeCai = e => e.target.closest(arrasto && arrasto.col ? '.coluna[data-c]' : '.slot[data-k]:not([data-k=""]),[data-fora]');
document.addEventListener('dragend', () => { arrasto = null; mirar(null); document.querySelectorAll('.indo').forEach(x => x.classList.remove('indo')) });
document.addEventListener('dragover', e => { const el = ondeCai(e); mirar(el); if (el) e.preventDefault() });
document.addEventListener('drop', e => {
  if (arrasto && arrasto.col) { const el = ondeCai(e), de = arrasto.col; if (!el) return; e.preventDefault(); arrasto = null; trocarColunas(de, el.dataset.c); return desenhar() }
  const d = arrasto, cel = e.target.closest('.slot[data-k]:not([data-k=""])'); if (!d || !(cel || e.target.closest('[data-fora]'))) return;
  e.preventDefault(); arrasto = null;
  const b = {...barra};
  if (!cel) { if (d.k) delete b[d.k] }
  else { if ((sk(d.n) || {}).c == 'Passive') return; const k = cel.dataset.k, antes = b[k]; b[k] = d.n; if (d.k && d.k != k) antes ? b[d.k] = antes : delete b[d.k] }
  guardarBarra(b); desenhar();
});
document.addEventListener('visibilitychange', relogio);
const longe = () => document.body.classList.toggle('longe', !document.hasFocus()); addEventListener('focus', longe); addEventListener('blur', longe); longe(); // com a pessoa no jogo, o fundo para de mexer
addEventListener('focus', () => { if (D && medidor.leu) { medidor.vez = 0; lutas.vez = -1; pedirMedidor() } if (aba == 'Aion2Dps' && !conexao.lendo && conexao.r) pedirConexao({acao: 'ver'}, true) }); // voltou do jogo: a barra, as Arcanas ou as lutas podem ter mudado

/* ---------- início ---------- */
/* recarregar a página volta para o mesmo lugar: a aba vem do endereço; o que estava aberto nela, daqui */
history.scrollRestoration = 'manual';
addEventListener('pagehide', () => sessionStorage.setItem('vista', JSON.stringify({peca, carta, skill, tabu, cat, todas, vendoBuild, classeVista, parte, tabuBuild, y: scrollY})));
/* versão anterior: o personagem principal ficava guardado sem identificação */
async function migrar() {
  const velho = JSON.parse(localStorage.getItem('ultima') || 'null'); if (ler('principal', null) || !velho || !velho.perfil) return;
  const c = (await json('api/buscar', {n: velho.perfil.nome})).find(x => x.nome == velho.perfil.nome && x.servidor == velho.perfil.servidor); if (!c) return;
  const pega = k => localStorage.getItem(k);
  for (const [k, v] of [['barra', pega('barra')], ['metas', pega('metas')], ['concluidas', pega('concluidas')], ['alvo', pega('alvo')], ['metasAntes', pega('metasAntes')]]) if (v) localStorage.setItem(`p:${c.c}:${k}`, v);
  for (const [a, b] of [['recentes', 'recentesEu'], ['recentesM', 'recentesAlvo']]) if (localStorage.getItem(a)) localStorage.setItem(b, localStorage.getItem(a));
  Object.keys(localStorage).filter(k => /^(barra|metas|concluidas|alvo|metasAntes|orc|recentes|recentesM)$|(^|:)(ultima|plano|quando)$/.test(k)).forEach(k => localStorage.removeItem(k));
  gravar('principal', c); gravar('perfil', c);
}
(async () => {
  let pronto = false; // antes disso, desenhar mostraria a tela de quem não tem personagem
  json('dados/espec.json').then(x => { ESPEC = x; if (pronto) desenhar() }).catch(() => {}); // o programa aberto antes da atualização ainda não entrega este arquivo
  json('dados/cp.json').then(x => { CP = x; if (pronto) { desenhar(); pedirNiveis() } }).catch(() => {});
  let DANO;
  try { [CLASSES, COREIA, SORTEIO, DAE, JOGO, DANO, PANTHEON, TITULOS, GENUS, SEMANA, BOSSES] = await Promise.all(['classes', 'coreia', 'sorteio', 'dae', 'jogo', 'dano', 'pantheon', 'titulos', 'genus'].map(n => json(`dados/${n}.json`)).concat(['semana', 'bosses'].map(n => json(`dados/${n}.json`).catch(() => ({}))))) /* sem um destes dois, só as páginas dele somem: o programa aberto antes da atualização ainda não os entrega */ }
  catch (e) { $('tela').innerHTML = `<div class="painel falta" role="alert">${esc(e.message)} ${bt('recarregar', '', 'Tentar de novo', 'mini')}</div>`; document.documentElement.classList.remove('volta'); return fecharPalco() }
  abrirDae(DAE); DPS.carregar(DANO);
  try { await migrar() } catch (e) { erro = e.message }
  teclas = ler('atalhos', TECLAS); trocas = ler('trocas', 6); ordem = ler('ordem', 'recomendada'); melhores = ler('melhores', 'coreia'); auto = ler('auto', false); perfil = ler('perfil', null) || ler('principal', null);
  const pedida = doEndereco().replace('Metas', 'Skills'); if (TELAS[pedida]) aba = pedida; history.replaceState(history.state, '', '#' + encodeURIComponent(aba));
  const vista = JSON.parse(sessionStorage.getItem('vista') || '{}');
  const chegou = performance.now(), abertura = !document.documentElement.classList.contains('volta'), primeiraVez = !ler('entrou', null);
  if (primeiraVez) pintarPalco('buscar'); // só na primeira vez
  pronto = true;
  if (perfil) abrir(perfil); else desenhar();
  ({peca = peca, carta = carta, skill = skill, tabu = tabu, cat = cat, todas = todas, vendoBuild = vendoBuild, classeVista = classeVista, parte = parte, tabuBuild = tabuBuild} = vista); desenhar(); scrollTo(0, vista.y || 0);
  setInterval(relogio, 1000); contarAtualizacao(); pedirVersao(); setInterval(pedirVersao, 36e5);
  if (!primeiraVez) { // a abertura sai assim que houver o que mostrar
    if (abertura) while (performance.now() - chegou < 900 || (perfil && !D && !erro && performance.now() - chegou < 8000)) await new Promise(r => setTimeout(r, 60));
    fecharPalco();
  }
})();
