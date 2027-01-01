'use strict';
/* ---------- quanto cada passo soma no Combat Power ---------- */
/* CP = o que muda em cada atributo × o quanto cada ponto dele vale. O jogo não publica a fórmula.
   Cada conta devolve {v, min, fora, det}. fora: o que muda e não tem valor medido; min: por isso o ganho real é pelo menos esse; det: o que muda, para mostrar. null: não dá para estimar */
let CP = {classes: {}, nomes: {}, pecas: {}}, NIVEIS = {};
const ERRO_CP = '2,4%'; // erro médio no CP total das fichas usadas na medida, cada uma prevista pelas outras
/* os pesos medidos na classe valem primeiro; fora dela, ou da faixa, valem os gerais (dados/sorteio.json, cp_ponto), medidos em fichas de todas as classes */
/* Attack e Weapon Damage Boost valem mais a partir daqui (p_alto) */
const CP_ALTO = 290000, pesoGrupo = g => D.perfil.cp > CP_ALTO && g.p_alto || g.p;
const pesosGerais = () => { const g = SORTEIO.cp_ponto; return g ? {geral: true, skill: {Active: g.skill.ativa, Passive: g.skill.passiva, Dp: g.skill.estigma}, deus: g.principal.p, atributos: {}} : null };
const faixaCp = () => { if (!D || coreano()) return null; const f = CP.classes[classe()]; return f && D.perfil.cp >= f.de && D.perfil.cp <= f.ate ? f : pesosGerais() };
/* como o site oficial chama cada atributo nos níveis da peça; 100: vem em centésimos de 1% */
const CHAVE_CP = {weaponfixingdamage: ['Attack'], armordefense: ['Defense'], hpmax: ['HP'], mpmax: ['MP'], critical: ['Critical Hit'], evasion: ['Evasion'], defensepierce: ['Penetration'], amplifyalldamage: ['Damage Boost', 100], pveamplifydamage: ['PvE Damage Boost', 100], decreasedamage: ['Damage Tolerance', 100], pvedecreasedamage: ['PvE Damage Tolerance', 100], maxhpratio: ['HP increase', 100]};
const IGUAL_CP = {'Attack Bonus': 'Attack', 'Defense Bonus': 'Defense', 'Accuracy Bonus': 'Accuracy', 'PvE Damage Tolerance': 'Damage Tolerance'}; // somados juntos na medida
/* CP de cada ponto do atributo, ou de cada 1%; null sem valor medido */
function pesoCp(n) {
  const f = faixaCp(); if (!f) return null; if (n in PANTHEON.deuses || doDeus(n)) return f.deus;
  const k = Object.keys(f.atributos).find(k => (CHAVE_CP[k] || [])[0] == n); if (k) return f.atributos[k] * (CHAVE_CP[k][1] || 1);
  const g = Object.values((SORTEIO.cp_ponto || {})).find(g => g.l.includes(IGUAL_CP[n] || n)); return g ? pesoGrupo(g) : null;
}
const sinal = v => (v < 0 ? '−' : '+') + num(Math.abs(v));
/* soma uma lista de [atributo, quanto muda, se é porcentagem] */
function cpLista(l) {
  if (!faixaCp()) return null; let v = 0; const fora = [], det = [];
  for (const [n, q, pc] of l) if (q) { const p = pesoCp(n); det.push(`${n.replace(/ \[.+\]$/, '')} ${sinal(q)}${pc ? '%' : ''}`); if (p != null) v += p * q; else if (q > 0) fora.push(n) }
  return {v, fora, min: fora.length > 0, det: det.join(', ')};
}
const cpAtributos = a => a ? cpLista(Object.entries(a).map(([k, x]) => { const [n, c] = CHAVE_CP[k] || [k]; return [n, x / (c || 1), !!c] })) : null;
const cpDeus = pontos => faixaCp() && {v: faixaCp().deus * pontos, min: false, fora: [], det: `${sinal(pontos)} ponto${Math.abs(pontos) == 1 ? '' : 's'} de deus`};
/* O CP de uma skill no nível v, que é o final, com os bônus. Medido num Assassin em 01/01/2027, enquanto ele repartia os pontos: as 27 divisões que o medidor anotou batem exatamente */
const cpNivelSk = (c, v) => 100 * v + 100 * Math.max(0, v - 14) + (c == 'Active' ? 400 * (v >= 12) + 600 * (v >= 16) : 100 * (v >= 20));
function cpDeSkill(n, v) {
  const f = faixaCp(), s = sk(n); if (!f || !s || s.c == 'Dp') return f ? (f.skill[s && s.c] || f.skill.Active) * v : 0;
  const a = Math.max(0, Math.floor(v)), r = Math.max(0, v - a), x = cpNivelSk(s.c, a); return r ? x + r * (cpNivelSk(s.c, a + 1) - x) : x; // nível quebrado: a média de um sorteio
}
/* quanto o CP muda quando as skills sobem ou descem. o: {skill: níveis} */
const cpSeMudar = o => soma(Object.entries(o).map(([n, q]) => { const v = (sk(n) || {v: 0}).v; return cpDeSkill(n, v + q) - cpDeSkill(n, v) }));
/* as skills que uma peça leva e as que a outra traz, numa conta só. Cada lista: [{n, v}] */
const trocaSk = (sai, entra = []) => { const o = {}; for (const s of sai) o[s.n] = (o[s.n] || 0) - s.v; for (const s of entra) o[s.n] = (o[s.n] || 0) + s.v; return o };
/* cada nó de skill vale a média dos nós dela, para a soma não depender de qual abre primeiro */
const cpNoSk = x => { const n = (x.ef[0] || '').replace(/ \+1$/, ''), l = nosDe(n).length, s = sk(n), sem = s ? s.v - nosAbertos(n) : 0; return l ? (cpDeSkill(n, sem + l) - cpDeSkill(n, sem)) / l : cpDeSkill(n, 1) };
const niveisTxt = q => `${sinal(q)} ${Math.abs(q) == 1 ? 'nível' : 'níveis'} de skill`;
/* passar pontos tira níveis de um lado e põe no outro: o CP muda porque cada nível vale e custa diferente */
const cpSkill = (n, q = 1, tira = []) => { if (!faixaCp()) return null; const saldo = q - soma(tira.map(x => x[1])); return {v: cpSeMudar({[n]: q, ...Object.fromEntries(tira.map(([d, k]) => [d, -k]))}), min: false, fora: [], det: saldo ? niveisTxt(saldo) : 'o total de níveis não muda'} };

/* peça do personagem indo de um nível a outro; acima do máximo, os níveis são os da amplificação */
const chaveNivel = (c, de, ate) => [c.slot, c.id, de, ate].join(':');
const cpNivel = (c, de, ate) => cpAtributos(NIVEIS[chaveNivel(c, de, ate)]);
/* o % que cada nível de amplificação dá, que não aparece nos atributos da peça: 1% de dano na arma, 0,5% nos acessórios e 0,5% de redução nas armaduras */
const cpAmpl = c => (c.ampl || 0) * (c.slot > 2 ? .5 : 1) * (pesoCp(c.slot <= 2 || c.slot >= 10 && c.slot != 19 ? 'Damage Boost' : 'Damage Tolerance') || 0);
const basePeca = c => (c.base || []).map(([n, v, x]) => [n, numero(v) + numero(x || 0)]), linhasPeca = l => l.map(x => [x[0], numero(x[1])]);
const cpSkillsPeca = c => -cpSeMudar(trocaSk(c.skills)); // o que se perde sem ela
/* o que uma peça soma hoje, com linhas, pedras e amplificação. As skills entram à parte */
const cpDaPeca = c => cpLista([...basePeca(c), ...linhasPeca(c.sub || []), ...linhasPeca(c.mg || [])]).v + cpAmpl(c);
/* troca por uma peça com atributos conhecidos, no nível máximo; com um jogador na comparação, vale a peça dele como está */
function cpTroca(c, nome) {
  const f = faixaCp(), nova = CP.pecas[nome], dele = alvo && alvo.itens.find(x => x.slot == c.slot); if (!f) return null;
  if (dele && dele.nome == nome) return {v: cpDaPeca(dele) - cpDaPeca(c) + cpSeMudar(trocaSk(c.skills, dele.skills)), min: false, fora: [], det: `como a de ${alvo.nome}, com as linhas e as pedras dele`};
  if (!nova) return null; const {deuses, ...a} = nova, n = cpAtributos(a);
  return {...n, v: n.v + f.deus * deuses - cpLista([...basePeca(c), ...linhasPeca(c.sub)]).v - cpAmpl(c), det: `no nível máximo, menos o que a sua dá`};
}

/* ---------- Arcanas ---------- */
/* conferido em 126 fichas: a dourada nasce com 20 pontos de deus e 4 skills, a azul com 16 e 3. Cada + dá 1 nível de skill e mais 1 ponto, ou 2 nas da Season 2 */
const deusPorMais = conj => SEASON2.includes(conj) ? 2 : 1, pontosCarta = (conj, mais, grau) => ({Unique: 20, Legend: 16})[grau] + deusPorMais(conj) * mais;
const deusDaCarta = c => soma(basePeca(c).filter(x => doDeus(x[0])).map(x => x[1]));
const detCarta = (niveis, pontos) => [niveis && niveisTxt(Math.round(10 * niveis) / 10), pontos && `${sinal(pontos)} ponto${Math.abs(pontos) == 1 ? '' : 's'} de deus`].filter(Boolean).join(', ') || 'os mesmos níveis e pontos';
/* carta do jogo, como o medidor lê: {slot, v: {skill: nível}, deus: {deus: pontos}}. As skills contam no lugar das que a equipada dá */
const cpCartaPronta = c => c.cp ??= soma(Object.entries(c.v).map(([n, q]) => { const sem = (sk(n) || {v: 0}).v - doItem(item(c.slot), n); return cpDeSkill(n, sem + q) - cpDeSkill(n, sem) })) + faixaCp().deus * soma(Object.values(c.deus));
/* carta nova no lugar da atual. skills: {nome: nível}; o que faltar para os níveis de uma carta cheia conta como skill ativa. pontos: os de deus, quando se sabe */
function cpCarta(c, skills, conj, mais, cheia, pontos = pontosCarta(conj, mais, cheia ? 'Unique' : c.grau)) {
  const f = faixaCp(); if (!f || !pontos) return null;
  const resta = cheia ? Math.max(0, PONTOS_CARTA - soma(Object.values(skills))) : 0, d = pontos - deusDaCarta(c);
  return {v: cpSeMudar(trocaSk(c.skills, Object.entries(skills).map(([n, v]) => ({n, v})))) + f.skill.Active * resta + f.deus * d, min: false, fora: [], det: detCarta(soma(Object.values(skills)) + resta - soma(c.skills.map(s => s.v)), d)};
}
/* cada + sobe uma skill da carta por sorteio: vale a média delas */
const cpCartaMais = (c, q) => { const f = faixaCp(), d = q * deusPorMais(familia(c.nome)); return f && {v: (c.skills.length ? cpSeMudar(Object.fromEntries(c.skills.map(s => [s.n, q / c.skills.length]))) : f.skill.Active * q) + f.deus * d, min: false, fora: [], det: detCarta(q, d)} };

/* ---------- pedras ---------- */
const PEDRA_MAX = {Attack: 10, Defense: 100, HP: 160, 'Critical Hit': 15, 'Accuracy Bonus': 15, 'Damage Boost': 1, 'Weapon Damage Boost': 1, 'Critical Damage Boost': 1}; // o maior valor visto nas 126 fichas, das que têm CP medido
const cpDaCarta = c => cpSkillsPeca(c) + faixaCp().deus * deusDaCarta(c);
const cpPedra = n => (pesoCp(n) || 0) * (PEDRA_MAX[n] || 0);
/* pedras que somam pouco no lugar das que somam mais; quem: as que valem parar. Cada tentativa troca uma */
function trocaPedras(c, quem = null) {
  if (!faixaCp()) return null;
  const l = Object.entries(SORTEIO.pedra).map(([n, p]) => ({n, p, cp: cpPedra(n)})), topo = Math.max(...l.map(x => x.cp)), boas = l.filter(x => quem ? quem.includes(x.n) : x.cp >= .8 * topo), p = soma(boas.map(x => x.p)), media = soma(boas.map(x => x.p * x.cp)) / (p || 1);
  return {boas: boas.sort((a, b) => b.p - a.p), p, media, sai: c.mg.map(([n, v, i]) => ({n, v, i, cp: (pesoCp(n) || 0) * numero(v)})).filter(x => media - x.cp >= 100)};
}

const pedrasCp = () => { const l = faixaCp() ? Object.keys(PEDRA_MAX).map(n => [n, cpPedra(n)]).sort((a, b) => b[1] - a[1]) : []; return l.length ? `<p class="nota">Pelo CP, no maior valor de cada uma: ${l.map(([n, v]) => `${esc(n)} ${num(arredonda(v))}`).join(' · ')}.</p>` : '' };

/* ---------- Daevanion ---------- */
const cpNos = l => cpLista(l.filter(x => x.t != 'Start' && x.t != 'SkillLevel').flatMap(x => (x.ef.length ? x.ef : [x.nome]).map(lerAtributo)).map(a => [a.nome, a.valor, a.pc]));
/* o que os nós somam, já com as skills; fora: atributos sem valor medido */
/* o que muda no CP ao trocar nós, com as skills contadas pelo nível em que param */
function cpTrocaNos(abre, fecha) {
  const o = {}; for (const [l, q] of [[abre, 1], [fecha, -1]]) for (const x of l) if (x.t == 'SkillLevel') { const n = (x.ef[0] || '').replace(/ \+1$/, ''); o[n] = (o[n] || 0) + q }
  return cpNos(abre).v - cpNos(fecha).v + cpSeMudar(o);
}
function cpDosNos(l) { const r = cpNos(l), q = l.filter(x => x.t == 'SkillLevel'); return r && {...r, fora: [...new Set(r.fora)], v: r.v + soma(q.map(cpNoSk)), det: ''} }
/* a melhor montagem dos quatro tabuleiros pelo CP, com os cristais que a pessoa tem. É uma busca: abre o caminho que mais rende por cristal, depois tira pedaços e enche de novo, guardando o melhor.
   Um nó fechado conta 70% do que vale, e um aberto sem valor medido conta como um nó comum: assim só muda o que compensa mesmo com a margem da conta */
const PRUDENCIA = .7, SEM_VALOR = 40, VOLTAS = 200;
function* buscarNos(tabs, vale, total) {
  const nos = tabs.flatMap((l, b) => l.map(x => ({x, b, ini: x.t == 'Start', v: x.t == 'Start' ? 0 : vale(x), c: x.t == 'Start' ? 0 : CUSTO_NO[x.g] || 0}))), em = new Map(nos.map((n, i) => [n.b + ',' + n.x.r + ',' + n.x.c, i]));
  for (const n of nos) n.viz = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([r, c]) => em.get(n.b + ',' + (n.x.r + r) + ',' + (n.x.c + c))).filter(j => j != null);
  const somar = (S, k) => { let v = 0; for (const i of S) v += nos[i][k]; return v }, inicio = nos.flatMap((n, i) => n.ini ? [i] : []);
  /* o caminho que mais rende por cristal, dos abertos até um fechado; preco: quanto se espera de cada cristal */
  const crescer = (S, livre, preco) => {
    const d = Array(nos.length).fill(Infinity), c = Array(nos.length).fill(0), g = Array(nos.length).fill(0), de = Array(nos.length).fill(-1), fila = [...S]; for (const i of S) d[i] = 0;
    while (fila.length) {
      let k = 0; for (let j = 1; j < fila.length; j++) if (d[fila[j]] < d[fila[k]]) k = j; const i = fila[k]; fila[k] = fila[fila.length - 1]; fila.pop();
      for (const j of nos[i].viz) if (!S.has(j)) { const p = nos[j], nova = d[i] + Math.max(.001, preco * p.c - p.v); if (nova < d[j] - 1e-9 && c[i] + p.c <= livre) { if (d[j] == Infinity) fila.push(j); d[j] = nova; c[j] = c[i] + p.c; g[j] = g[i] + p.v; de[j] = i } }
    }
    let fim = -1, r = 0; for (let j = 0; j < nos.length; j++) if (de[j] >= 0 && g[j] / c[j] > r + 1e-9) { r = g[j] / c[j]; fim = j }
    if (fim < 0) return null; const l = []; for (let j = fim; de[j] >= 0; j = de[j]) l.push(j); return {l, c: c[fim]};
  };
  const encher = (S, preco) => { let livre = total - somar(S, 'c'); for (let p; livre > 0 && (p = crescer(S, livre, preco));) { p.l.forEach(i => S.add(i)); livre -= p.c } return S };
  const ligados = S => { const v = new Set(inicio), f = [...inicio]; while (f.length) for (const j of nos[f.pop()].viz) if (S.has(j) && !v.has(j)) { v.add(j); f.push(j) } return v };
  let melhor = null, dado = 12345; const tenta = S => { const v = somar(S, 'v'); if (!melhor || v > melhor.v + 1e-6) melhor = {v, S} }, sorteia = n => { dado = (dado * 1103515245 + 12345) & 0x7fffffff; return dado / 0x7fffffff * n };
  tenta(ligados(new Set(nos.flatMap((n, i) => n.x.o || n.ini ? [i] : []))));
  for (const p of [40, 70, 100, 130]) { yield; tenta(encher(new Set(inicio), p)); yield; tenta(encher(new Set(melhor.S), p)) }
  for (let v = 0; v < VOLTAS; v++) {
    yield; const S = new Set(melhor.S), abertos = [...S].filter(i => !nos[i].ini); if (!abertos.length) break; const um = () => abertos[Math.floor(sorteia(abertos.length))], centro = nos[um()];
    if (sorteia(1) < .5) for (let k = 1 + Math.floor(sorteia(5)); k > 0; k--) S.delete(um());
    else { const raio = 1 + Math.floor(sorteia(4)); for (const i of abertos) if (nos[i].b == centro.b && Math.abs(nos[i].x.r - centro.x.r) + Math.abs(nos[i].x.c - centro.x.c) <= raio) S.delete(i) }
    tenta(encher(ligados(S), 40 + sorteia(100)));
  }
  return [...melhor.S].filter(i => !nos[i].ini).map(i => nos[i].x.id);
}
let contaDae = {k: ''};
/* os nós que ficam abertos nessa montagem; null enquanto a conta é feita, aos poucos para não travar a página. Fica guardada até os nós mudarem */
function daeCp() {
  if (!D || !D.dae || !faixaCp()) return null;
  const tabs = ['1', '2', '3', '4'].map(b => D.dae[b] || []), k = JSON.stringify([classe(), faixaCp().geral ? SORTEIO.cp_ponto : faixaCp(), tabs.map(l => l.filter(x => x.o).map(x => x.id)), cristais().total, [...new Set(tabs.flat().filter(x => x.t == 'SkillLevel').map(x => x.ef[0] + Math.round(cpNoSk(x))))]]); if (contaDae.k == k) return contaDae.r || null;
  const g = ler('daeCp', null); if (g && g.k == k) { contaDae = g; return g.r }
  const eu = contaDae = {k}, vale = x => { const c = cpDosNos([x]); return x.o ? Math.max(c.v, c.fora.length ? SEM_VALOR * (CUSTO_NO[x.g] || 0) : 0) : PRUDENCIA * c.v }, busca = buscarNos(tabs, vale, cristais().total);
  const passo = () => { if (contaDae != eu) return; if (!faixaCp()) { contaDae = {k: ''}; return } const t0 = performance.now(); let r; do r = busca.next(); while (!r.done && performance.now() - t0 < 30); if (!r.done) return setTimeout(passo, 20); const q = new Set(r.value), nos = tabs.flat().filter(x => x.t != 'Start'); eu.r = arredonda(cpTrocaNos(nos.filter(x => q.has(x.id) && !x.o), nos.filter(x => x.o && !q.has(x.id)))) > 0 ? r.value : abertosJa(); gravar('daeCp', eu); desenhar() };
  setTimeout(passo, 60); return null;
}

/* ---------- Daevanion quando sobram cristais ---------- */
/* quem fechou os tabuleiros não quer mexer o mínimo: quer a melhor montagem. Mede quanto cada tipo de nó rende de dano na ficha da pessoa, procura as montagens que mais rendem, com pesos diferentes para o CP,
   e confere cada uma na calculadora, junto com a que a pessoa tinha antes de fechar. Assim a recomendada nunca fica abaixo da antiga */
const SOBRA = .1, PESOS_CP = [.0001, .0004, .0012], IGUAIS = .997, FICA = 1.3; // SOBRA: a parte livre dos cristais que faz valer a pena montar de novo; FICA: um nó já aberto só sai por outro que renda bem mais; IGUAIS: a diferença de dano que a calculadora não distingue
const abertosJa = () => COMUNS.flatMap(b => (D.dae || {})[b] || []).filter(x => x.o && x.t != 'Start').map(x => x.id);
/* a cada leitura: o total de cristais e a última montagem quase cheia */
function guardarDae() { if (D && D.dae && !coreano()) { const c = cristais(); if (c.usados && c.livres <= SOBRA * c.total) gravar('daeAntes', abertosJa()) } }
const montaDeNovo = () => { if (!D || !D.dae || !doPadrao() || !(temDps() || geralDe())) return false; const c = cristais(); return c.livres > SOBRA * c.total };
function danoCom(ids) {
  const m = montagem({ids}), jeito = jeitoDe('chefe'); if (!temDps()) return DPS.estimar(classe(), m.f, m.nivel, {costas: jeito.costas}).dps;
  const espec = Object.fromEntries(D.skills.filter(s => s.c == 'Active').map(s => [s.n, especDe(s.n).slice(0, VAGAS_ESPEC.filter(v => m.nivel[s.n] >= v).length)]));
  return soma([0, 1].map(b => DPS.simular(m.f, m.nivel, teclasDe(), {alvo: 'chefe', espec, ...jeito, desde: b * LOTE}).dps)) / 2;
}
/* em "Minhas skills", os nós das skills da meta vêm antes de tudo: valem NO_DA_META a mais na busca, e só ficam as montagens que abrem o máximo deles */
const NO_DA_META = 3000, skillsDaMeta = () => ajustada() ? Object.keys(metas).sort() : [], guardaLivre = () => 'daeLivre:' + (ajustada() ? 'skills:' : '') + focoCp();
function* montarLivre(total, F) {
  const quer = new Set(skillsDaMeta()), daMeta = x => x.t == 'SkillLevel' && quer.has((x.ef[0] || '').replace(/ \+1$/, ''));
  const ja = new Set(abertosJa()), nos = COMUNS.flatMap(b => D.dae[b] || []).filter(x => x.t != 'Start'), custo = q => soma(nos.filter(x => q.has(x.id)).map(x => CUSTO_NO[x.g] || 0)), cpDe = l => faixaCp() ? cpDosNos(l).v : 0, tipo = x => x.ef.join() || x.nome;
  const antiga = new Set(ler('daeAntes', [])), tinha = antiga.size > 0 && custo(antiga) <= total, tabs = COMUNS.map(b => (D.dae[b] || []).map(x => ({...x, o: tinha && antiga.has(x.id)})));
  let base1 = [...antiga]; if (!tinha) base1 = yield* buscarNos(tabs, x => faixaCp() ? cpDe([x]) : x.t == 'SkillLevel' ? 200 : 60, total); // sem uma montagem antiga, mede em volta da que mais soma CP
  const rende = {}; for (const t of new Set(nos.map(tipo))) { const dele = nos.filter(x => tipo(x) == t).map(x => x.id), s = new Set(dele), sem = base1.filter(i => !s.has(i)); yield; const a = danoCom(sem); yield; rende[t] = Math.max(0, 100 * (danoCom([...sem, ...dele]) / a - 1) / dele.length) || 0 }
  const l = tinha ? [base1] : [], vale = (x, p) => 1000 * (rende[tipo(x)] + p * cpDe([x])) + (daMeta(x) ? NO_DA_META : 0); for (const p of PESOS_CP) l.push(yield* buscarNos(tabs, x => vale(x, p) * (ja.has(x.id) ? FICA : 1), total));
  const manter = ja.size ? l.push(yield* buscarNos(tabs, x => vale(x, PESOS_CP[1]) + (ja.has(x.id) ? 5000 * CUSTO_NO[x.g] : 0), total)) - 1 : -1; // a que não fecha nada do que já está aberto
  const r = []; for (const ids of l) { yield; const q = new Set(ids); r.push({ids, dano: danoCom(ids), cp: cpDe(nos.filter(x => q.has(x.id))), abre: nos.filter(x => q.has(x.id) && daMeta(x)).length}) }
  const maisAbre = Math.max(...r.map(x => x.abre)), servem = quer.size ? r.filter(x => x.abre == maisAbre) : r, semPerder = F == 'danocp' && tinha ? servem.filter(x => x.cp >= r[0].cp) : servem, podem = semPerder.length ? semPerder : servem, topo = Math.max(...podem.map(x => x.dano)), melhor = podem.filter(x => x.dano >= IGUAIS * topo).sort((a, b) => b.cp - a.cp)[0], fica = podem.find(x => x == r[manter] && x.dano >= IGUAIS * topo && x.cp >= .98 * melhor.cp);
  return {ids: (fica || melhor).ids, tinha, ja: [...ja]};
}
let contaLivre = {k: ''};
/* os nós da montagem recomendada; null enquanto a conta é feita e undefined quando não se aplica. Depois de pronta ela não muda no meio do caminho: só é refeita se a pessoa abrir um nó de fora dela, e então conta com ele */
function daeLivre() {
  const F = focoCp(), guarda = guardaLivre(); if (F == 'cp' || !D || !D.dae || !doPadrao()) return undefined;
  const c = cristais(), k = JSON.stringify([perfil.c, classe(), F, c.total, ...skillsDaMeta()]), g = ler(guarda, null), monta = montaDeNovo();
  if (g && g.k == k) { const q = new Set(g.ids), antes = new Set(g.ja), ja = abertosJa(); if (ja.every(i => q.has(i) || antes.has(i)) && (monta || c.livres > 0 && !g.ids.every(i => ja.includes(i)))) return g.ids }
  if (!monta) return undefined; if (contaLivre.k == k) return null;
  const eu = contaLivre = {k}, busca = montarLivre(c.total, F);
  const passo = () => { if (contaLivre != eu) return; if (!montaDeNovo() || perfil.c != JSON.parse(k)[0]) { contaLivre = {k: ''}; return } const t0 = performance.now(); let r; do r = busca.next(); while (!r.done && performance.now() - t0 < 40); if (!r.done) return setTimeout(passo, 15); gravar(guarda, {k, ...r.value}); contaLivre = {k: ''}; desenhar() };
  setTimeout(passo, 60); return null;
}

/* ---------- Ariel, Azphel e Marchutan ---------- */
/* os três são iguais em todas as classes, e cada um tem os próprios cristais: a montagem é procurada num de cada vez. O nó vale o dano que rende na ficha da pessoa, o CP, ou estar na meta;
   o que não conta em nenhum dos dois só desempata, pelo quanto os melhores da classe abrem. No Azphel, que é só PvP, a calculadora não serve: vale o que os melhores da classe abrem */
const PROPRIOS = ['5', '6', '7'], PARA_QUE = {5: 'Só vale contra monstros e chefes (PvE).', 6: 'Só vale contra outros jogadores (PvP).', 7: 'Vale em tudo, PvE e PvP.'};
/* o campo da calculadora que cada atributo aumenta */
const NO_CAMPO = {'PvE Attack': 'pveAtk', 'Boss Attack': 'pveAtk', 'PvE Damage Boost': 'pve', 'Boss Damage Boost': 'boss', 'Critical Hit': 'crit', 'Attack Bonus': 'flat', 'Weapon Damage Boost': 'arma'};
/* tratados como fora do CP: em 28/12/2026, comparando 155 pessoas lidas em dois dias, o CP não acompanhou estes atributos nos poucos casos em que quase só eles mudaram. PvE Attack e Boss Attack ficam como não medidos: os casos se contradizem */
const SEM_CP = /^(PvP |Status Effect |Endurance$|Restoration$|Block$|Critical Hit Resist$|PvE (Accuracy|Evasion|Defense)$|Boss Defense$)/;
const custoNo = x => x.t == 'Start' ? 0 : CUSTO_NO[x.g] || 0, tabDe = id => String(Math.floor(id / 10000) % 10), abertosEm = b => ((D.dae || {})[b] || []).filter(x => x.o && x.t != 'Start');
/* o total de cada um é o maior já visto, ou o que a pessoa escreveu */
function cristaisEm(b) {
  const u = soma(abertosEm(b).map(custoNo)); let g = ler('cristais' + b, null); if (!g || u > g.v) { g = {v: u, de: 'visto'}; gravar('cristais' + b, g) }
  return {usados: u, total: g.v, livres: g.v - u, de: g.de};
}
const danoNo = (x, W) => W ? soma(atributosNo(x).map(a => (W.campo[NO_CAMPO[a.nome]] || 0) * a.valor)) : 0, cpNo1 = x => faixaCp() ? cpDosNos([x]).v : 0;
const semMedida = x => faixaCp() && atributosNo(x).some(a => pesoCp(a.nome) == null && !SEM_CP.test(a.nome));
const tiraSem = r => ({...r, fora: r.fora.filter(n => !SEM_CP.test(n))});
const usoNo = x => { const T = DAE.classes[classe()], y = T && T.uso && T.uso[x.id]; return y || 0 };
const DESEMPATE = .00005, FICA_PROPRIO = 8, FICA_COPIA = 20, PESOS_PROPRIO = [0, .0003, .001, .003], MUDA_DANO = .05, MUDA_CP = 50, MUDA_USO = .05; // FICA_*: quanto vale a mais, por cristal, um nó já aberto, para não trocar um por outro quase igual; PESOS_PROPRIO: quanto o CP pesa em cada tentativa de "sem perder CP"; abaixo de MUDA_* a troca não compensa mexer, e com o mesmo dano fica a de mais CP
const contasProprias = {};
function* montarProprio(b, F, W, total, alvoNos) {
  const nos = D.dae[b], quer = new Set(alvoNos), hoje = abertosEm(b), copia = b == '6' && F != 'cp', de = l => ({uso: soma(l.map(x => usoNo(x) * custoNo(x))), dano: soma(l.map(x => danoNo(x, W))), cp: faixaCp() ? cpTrocaNos(l, hoje) : 0, meta: l.filter(x => quer.has(x.id)).length}), r0 = de(hoje);
  const vale = (x, p) => (copia ? usoNo(x) * custoNo(x) : F == 'cp' ? Math.max(cpNo1(x) * (x.o ? 1 : PRUDENCIA), x.o && semMedida(x) ? SEM_VALOR * custoNo(x) : 0) : 1000 * (danoNo(x, W) + p * cpNo1(x))) + (x.o ? (copia ? FICA_COPIA : FICA_PROPRIO) * custoNo(x) : 0) + 1000 * DESEMPATE * usoNo(x) + (quer.has(x.id) ? 5000 * custoNo(x) : 0), l = [];
  for (const p of F == 'cp' || quer.size || copia ? [0] : F == 'danocp' ? PESOS_PROPRIO : PESOS_PROPRIO.slice(0, 2)) { const q = new Set(yield* buscarNos([nos], x => vale(x, p), total)); l.push({ids: [...q], ...de(nos.filter(x => q.has(x.id)))}) }
  if (quer.size) return l[0].ids;
  const podem = F == 'danocp' ? l.filter(x => x.cp >= r0.cp - 1) : l, m = podem.sort((x, y) => copia ? y.uso - x.uso : F == 'cp' ? y.cp - x.cp : Math.round(y.dano / MUDA_DANO) - Math.round(x.dano / MUDA_DANO) || y.cp - x.cp)[0], sobra = total - soma(hoje.map(custoNo));
  return m && (sobra > 0 || (copia ? m.uso > r0.uso * (1 + MUDA_USO) : F == 'cp' ? m.cp - r0.cp >= MUDA_CP : m.dano - r0.dano >= MUDA_DANO)) ? m.ids : hoje.map(x => x.id);
}
/* os nós que ficam abertos em um desses tabuleiros; null enquanto a conta é feita, undefined quando não há o que comparar */
function proprio(b) {
  if (!D || !D.dae || !(D.dae[b] || []).length || semComparar()) return undefined;
  const F = focoCp(), W = F == 'cp' || b == '6' ? null : pesosProntos(), alvoNos = B && !doPadrao() ? B.nos.filter(i => tabDe(i) == b) : [], total = cristaisEm(b).total; if (!total) return undefined; if (F != 'cp' && b != '6' && !W && !alvoNos.length && (temDps() || geralDe())) return null;
  const k = JSON.stringify([perfil.c, b, F, total, abertosEm(b).map(x => x.id), alvoNos, W && Object.fromEntries([...new Set(Object.values(NO_CAMPO))].map(c => [c, +(W.campo[c] || 0).toPrecision(2)]))]), c = contasProprias[b]; if (c && c.k == k) return c.r || null;
  const g = ler('proprio' + b, null); if (g && g.k == k) { contasProprias[b] = g; return g.r }
  const eu = contasProprias[b] = {k}, busca = montarProprio(b, F, W, total, alvoNos);
  const passo = () => { if (contasProprias[b] != eu) return; if (!D || !faixaCp() && F == 'cp') { delete contasProprias[b]; return } const t0 = performance.now(); let r; do r = busca.next(); while (!r.done && performance.now() - t0 < 30); if (!r.done) return setTimeout(passo, 15); eu.r = r.value; gravar('proprio' + b, eu); desenhar() };
  setTimeout(passo, 40); return null;
}
/* o que muda num deles; null enquanto não se sabe */
function trocaPropria(b) {
  const m = mudancas(b); if (!m) return null; const F = focoCp(), W = F == 'cp' ? null : pesosProntos(), s = f => soma(m.abre.map(f)) - soma(m.fecha.map(f)), cp = faixaCp() ? cpTrocaNos(m.abre, m.fecha) : 0, dano = s(x => danoNo(x, W)), n = m.abre.length + m.fecha.length;
  return {b, ...m, n, dano, cp: faixaCp() ? {v: cp, fora: [...new Set(m.abre.flatMap(x => cpDosNos([x]).fora.filter(n => !SEM_CP.test(n))))], det: `${m.abre.length} nós abrem, ${m.fecha.length} fecham`} : null, perde: F == 'danocp' && arredonda(cp) < 0, rende: n > 0 && !(F == 'danocp' && arredonda(cp) < 0) && (F == 'cp' ? arredonda(cp) > 0 : b != '6' && dano >= MUDA_DANO)};
}
/* a tabela do lado: quanto cada tipo de nó rende por cristal, do que mais rende na meta de hoje para o que menos rende */
const RENDE_VISTOS = 8; let todosRende = false;
function rendeNos(b) {
  const F = focoCp(), pvp = b == '6', W = pvp ? null : pesosProntos(), l = new Map(), temDano = !pvp && (temDps() || geralDe()); if (temDano && !W) return '<div class="painel"><h2>O que rende mais aqui</h2><p class="nota" role="status">Fazendo a conta…</p></div>';
  for (const x of D.dae[b]) if (x.t != 'Start') { const as = atributosNo(x), k = as.map(a => a.nome).join(' + '), c = custoNo(x), y = l.get(k) || l.set(k, {as, k, n: 0, uso: 0, dano: danoNo(x, W) / c, cp: cpNo1(x) / c, falta: semMedida(x)}).get(k); y.n++; y.uso += usoNo(x) }
  const L = [...l.values()].map(y => ({...y, uso: y.uso / y.n})).sort((x, y) => F == 'cp' ? y.cp - x.cp || y.uso - x.uso : y.dano - x.dano || y.uso - x.uso), d2 = v => v.toLocaleString('pt-BR', {minimumFractionDigits: 2, maximumFractionDigits: 2}), temUso = L.some(y => y.uso), some = todosRende ? 0 : Math.max(0, L.length - RENDE_VISTOS), nada = '<small>–</small>';
  return `<div class="painel rende-no"><h2>O que rende mais aqui</h2><p class="nota">${pvp ? 'Aqui é só PvP, e o dano em PvP a calculadora não mede: vale o que os melhores da sua classe abrem.' : 'Por cristal gasto, na sua ficha.'}</p><table><thead><tr><th>Atributo</th>${temDano ? '<th>Dano</th>' : ''}${faixaCp() ? '<th>CP</th>' : ''}${temUso ? '<th title="Quantos dos melhores da classe abrem, na média dos nós">Melhores</th>' : ''}</tr></thead><tbody>${L.slice(0, L.length - some).map(y => `<tr><td><span class="ics">${y.as.map(iconeAtributo).join('')}</span><span>${esc(y.k)}</span></td>${temDano ? `<td>${y.dano >= .005 ? `<b class="bom">+${d2(y.dano)}%</b>` : nada}</td>` : ''}${faixaCp() ? `<td>${y.cp >= 1 ? `<b>+${num(Math.round(y.cp))}</b>` : ''}${y.falta ? '<small title="Ainda não consegui medir quanto isto soma ao Combat Power">?</small>' : y.cp >= 1 ? '' : nada}</td>` : ''}${temUso ? `<td><small>${Math.round(y.uso)}%</small></td>` : ''}</tr>`).join('')}</tbody></table>${L.length > RENDE_VISTOS ? `<p>${bt('rendeTudo', '', some ? `Mostrar os outros ${some}` : 'Mostrar só os principais', 'link')}</p>` : ''}</div>`;
}

/* ---------- amplificar: os níveis depois do máximo ---------- */
const GANHO_AMPL = c => c.slot <= 2 ? 30 : c.slot >= 10 && c.slot <= 14 ? 15 : 9; // na escala das missões; o CP de cada nível tem a mesma proporção
const podeAmplificar = c => !!faixaCp() && c.slot < 40 && c.mais >= (c.max || 99) && (c.ampl || 0) < (c.maxAmpl || 0);

/* os atributos de cada nível vêm do site oficial, uma vez por peça; ficam guardados no navegador, então só o que mudou é pedido de novo */
let pedindoNiveis = false;
async function pedirNiveis() {
  if (!faixaCp() || semComparar() || pedindoNiveis) return;
  const de = perfil.c, l = [];
  for (const c of D.itens) if (c.id && c.slot < 40) {
    const hoje = c.mais + (c.ampl || 0), ate = Math.min(c.max || 0, (referencia(c.slot) || {}).mais || 0);
    if (podeAmplificar(c)) l.push([c.slot, c.id, hoje, hoje + 1]); if (ate > c.mais) l.push([c.slot, c.id, c.mais, ate]);
  }
  const quer = l.map(x => x.join(':')), guardados = ler('niveis', {}); for (const k of quer) if (!(k in NIVEIS) && guardados[k]) NIVEIS[k] = guardados[k];
  const faltam = l.filter((x, i) => !(quer[i] in NIVEIS)); if (!faltam.length) return desenhar();
  pedindoNiveis = true;
  try { const r = await json('api/niveis', {c: perfil.c, s: perfil.s, r: perfil.r, l: JSON.stringify(faltam)}); Object.assign(NIVEIS, r); if (perfil && de == perfil.c) gravar('niveis', Object.fromEntries(quer.filter(k => NIVEIS[k]).map(k => [k, NIVEIS[k]]))) }
  catch (e) { console.warn('CP por nível:', e.message) } // sem resposta: as missões aparecem sem o número, e a próxima leitura tenta de novo
  pedindoNiveis = false; if (perfil && D) { desenhar(); if (de != perfil.c) pedirNiveis() }
}

/* ---------- o que pesa em cada conta: dano, dano sem perder CP ou só CP. A escolha é feita na barra da meta (topo.js) ---------- */
const focoCp = () => faixaCp() && !semComparar() ? focoSoul() : 'dano';
/* deixa nas missões só o que serve ao foco. Em CP, o ganho que ordena passa a ser o CP; o que não dá para estimar vai para o fim */
let foraDoFoco = 0;
function focar(L) {
  const F = focoCp(); if (F == 'dano') { foraDoFoco = 0; return L }
  const l = L.filter(x => { const v = x.cp && arredonda(x.cp.v), fica = x.id.startsWith('dae:') || !x.cp || (F == 'cp' ? v > 0 : v >= 0); if (!fica) foraDoFoco++; return fica });
  if (F == 'cp') for (const x of l) x.ganho = x.cp ? x.cp.v / 10 : 1;
  return l;
}
const notaFora = () => foraDoFoco ? `<p class="nota">${foraDoFoco > 1 ? `Mais ${foraDoFoco} melhorias ficaram` : 'Mais 1 melhoria ficou'} de fora: ${focoCp() == 'cp' ? 'não sobem o Combat Power' : 'baixariam o Combat Power'}.</p>` : '';
/* carta e peça têm caminhos que se excluem (aprimorar a de hoje ou trocar por outra): na soma entra só o melhor */
const UMA_SO = ['us', 'en', 'tr', 'rol', 'tp'], cpDe = x => x.cp ? x.cp.v : 0;
const somaCp = g => Math.max(0, soma(g.passos.filter(x => !UMA_SO.includes(tipo(x))).map(cpDe)), ...g.passos.filter(x => UMA_SO.includes(tipo(x))).map(cpDe));
/* a parte que não depende de sorteio */
const certoCp = g => somaCp({passos: g.passos.filter(x => !x.chance)});
/* os passos soltos, um por vaga; os tabuleiros do Daevanion são um só, porque dividem os cristais */
function melhoresCp(G) {
  const rende = x => x.cp.v * x.facil;
  return G.flatMap(g => { const l = g.passos.filter(x => x.cp); if (g.cat == 'Daevanion') return l.length ? [{...l[0], verbo: 'Trocar', entra: [[`${soma(l.map(x => x.abre))} nós`]], sai: [], cp: {v: soma(l.map(cpDe)), fora: [], det: ''}, facil: 100}] : []; const uma = l.filter(x => UMA_SO.includes(tipo(x))).sort((a, b) => rende(b) - rende(a)).slice(0, 1); return [...uma, ...l.filter(x => !UMA_SO.includes(tipo(x)))] })
    .filter(x => arredonda(x.cp.v) > 0).sort((a, b) => rende(b) - rende(a));
}
/* a diferença de CP para o jogador comparado, por parte do personagem. Os níveis de skill ficam em quem dá cada um: pontos, cartas, peças ou nós */
function cpPartes(q) {
  const pecas = q.itens.filter(x => x.slot < 40), cartas = q.itens.filter(x => x.slot > 40), nos = Object.values(q.dae || {}).flat().filter(x => x.o), lista = l => cpLista(l).v, P = lerPantheon(q, String(q.s || perfil.s)[0] == '1' ? 'Elyos' : 'Asmodians');
  const skPontos = q.skills.filter(s => s.c != 'Dp'), medio = Object.fromEntries(skPontos.map(s => [s.n, s.v ? cpNivelSk(s.c, s.v) / s.v : 0])), daPeca = c => soma(c.skills.map(s => (medio[s.n] || 0) * s.v)), noSk = soma(nos.filter(x => x.t == 'SkillLevel').map(x => medio[(x.ef[0] || '').replace(/ \+1$/, '')] || 0)); // o CP da skill, dividido por igual entre os níveis dela
  return {'Peças': soma(pecas.map(c => lista(basePeca(c)) + cpAmpl(c))), 'Soul bind': soma(pecas.map(c => lista(linhasPeca(c.sub)) + daPeca(c))), Pedras: soma(pecas.map(c => lista(linhasPeca(c.mg)))), Arcanas: soma(cartas.map(c => lista(basePeca(c)) + daPeca(c))),
    'Pontos de skill': soma(skPontos.map(s => cpNivelSk(s.c, s.v))) - soma(q.itens.map(daPeca)) - noSk, Daevanion: cpNos(nos).v + noSk, ...(P ? {Pantheon: faixaCp().deus * P.total} : {})};
}

/* ---------- tela ---------- */
const arredonda = v => { const p = Math.abs(v) >= 1000 ? 100 : 10; return Math.round(v / p) * p || 0 };
const fonteCp = () => { const f = faixaCp(); return f && !f.geral ? `quanto cada ponto vale foi medido em um ${classe()} entre ${num(f.de / 1000)} e ${num(f.ate / 1000)} mil de CP. O jogo não publica a fórmula` : SORTEIO.fonte_cp || '' };
const dicaCp = x => `${x.det ? x.det + '. ' : ''}${(x.fora || []).length ? `Fora da conta, sem valor medido: ${x.fora.join(', ')}. ` : ''}Estimativa: pode errar uns 30%.`;
const textoCp = (v, min = false) => `${min ? 'pelo menos' : '≈'} ${v > 0 ? '+' : v < 0 ? '−' : ''}${num(Math.abs(v))} CP`;
function seloCp(x, cls = '') {
  if (!x) return ''; const v = arredonda(x.v), igual = !v && !(x.fora || []).length;
  return `<span class="cp-selo ${cls} ${v > 0 ? 'bom' : v < 0 ? 'falta' : ''}" title="${esc(dicaCp(x))}">${igual ? 'mesmo CP' : textoCp(v, x.min)}</span>`;
}
/* o selo de um passo que ainda não tem número: esperando o site oficial, ou sem valor medido */
const seloPasso = x => x.cp ? seloCp(x.cp) : focoCp() != 'cp' ? '' : `<span class="cp-selo" title="${pedindoNiveis ? 'Lendo os níveis da peça no site oficial' : 'O CP disto ainda não foi medido, então fica no fim da lista'}">${pedindoNiveis && ['ap', 'am'].includes(tipo(x)) ? 'calculando o CP…' : 'CP não medido'}</span>`;
const cpSolto = v => `≈ ${num(arredonda(v))} CP`;
const melhorCp = g => Math.max(...g.passos.map(x => x.cp ? x.cp.v : -1e9));
/* a explicação, igual em toda página */
function comoCp() {
  const f = faixaCp(); if (!f) return ''; const vale = [['nível de estigma', f.skill.Dp], ['ponto de deus, Might ou Precision', pesoCp('Justice')], ['Attack', pesoCp('Attack')], ['1% de Damage Boost', pesoCp('Damage Boost')], ['1% de PvE Damage Boost', pesoCp('PvE Damage Boost')], ['1% de Weapon Damage Boost', pesoCp('Weapon Damage Boost')], ['1% de Combat Speed', pesoCp('Combat Speed')], ['1% de Damage Tolerance', pesoCp('Damage Tolerance')], ['Critical Hit', pesoCp('Critical Hit')], ['Defense', pesoCp('Defense')], ['HP', pesoCp('HP')]].filter(x => x[1]);
  return `<details class="como-cp"><summary>Como o CP é calculado</summary><p>O Combat Power é uma soma: cada atributo, nível de skill e ponto de deus vale um tanto. O número ao lado de cada melhoria é o que muda vezes o quanto cada ponto vale.</p><p class="chips">${vale.map(([n, v]) => `<span class="at">${n} <b>${num(v)}</b></span>`).join('')}</p>
    <ul><li><b>De onde vem:</b> ${esc(fonteCp())}</li>${faixaCp() && faixaCp().geral ? `<li><b>Margem:</b> no CP total de um personagem a conta errou ${ERRO_CP}, em média. Em cada melhoria o erro é maior, perto de 30%.</li>` : ''}
    <li><b>Skills:</b> ${CP_NIVEL_TXT} Estes números bateram exatamente em 27 divisões de pontos de um Assassin, em 01/01/2027.</li>
    <li><b>Fica fora</b>, sem valor medido: MP, Block, Evasion, Penetration, Cooldown Reduction, resistências, ataque só contra monstro ou chefe e bônus de conjunto das Arcanas.</li>
    <li><b>Não muda o CP:</b> a ordem da barra e da macro e quais especializações você escolhe. Isso só muda o dano.</li></ul></details>`;
}
/* com foco em CP: quanto dá para subir em cada parte do personagem e por onde começar */
function resumoCp(G) {
  const areas = Object.keys(CATEGORIAS).map(c => { const l = G.filter(g => g.cat == c); return [c, soma(l.map(somaCp)), soma(l.map(certoCp))] }).sort((a, b) => b[1] - a[1]), total = soma(areas.map(x => x[1])), certo = soma(areas.map(x => x[2])), maior = Math.max(1, ...areas.map(x => x[1])), l = melhoresCp(G).slice(0, 5), sem = G.filter(g => g.passos.some(x => !x.cp)).length;
  const fazendo = [pedindoNiveis && 'os níveis das peças', !daeCp() && 'o Daevanion'].filter(Boolean);
  return `<div class="painel cp-resumo"><div class="titulo"><div><h2>Quanto dá para subir o Combat Power</h2><small>somando tudo o que está na lista abaixo</small></div><div class="cp-total"><b class="bom">${textoCp(arredonda(total))}</b><small>${certo < total ? `${num(arredonda(certo))} sem depender de sorteio` : 'nada depende de sorteio'}</small></div></div>
    <div class="cp-corpo"><div class="cp-areas">${areas.map(([c, v, sem1]) => `<button type="button" data-a="cat" data-v="${c}" title="Ver só ${c}${v ? `: ${num(arredonda(sem1))} sem sorteio e ${num(arredonda(v - sem1))} por sorteio` : ''}">${icone(c)}<span>${c}</span><div class="barra"><i style="width:${100 * sem1 / maior}%"></i><i class="talvez" style="width:${100 * (v - sem1) / maior}%"></i></div><b class="${v ? 'bom' : ''}">${v ? '+' + num(arredonda(v)) : '—'}</b></button>`).join('')}</div>
    <div><h4>Faça primeiro <small>contando o CP e a chance</small></h4><ol class="cp-cinco">${l.map((x, i) => `<li><em class="ordem-n">${i + 1}</em><span><b>${esc(x.onde.nome)}</b> <small>${esc(`${x.verbo.toLowerCase()} ${x.entra.slice(0, 2).map(y => y[0]).join(', ')}${x.entra.length > 2 ? ' ou parecida' : ''}${x.chance ? ` · ${num(x.chance)}% por tentativa` : ''}`)}</small></span>${seloCp(x.cp)}</li>`).join('') || '<li><span class="bom">Nada pendente que suba o CP.</span></li>'}</ol></div></div>
    ${fazendo.length ? `<p class="nota" role="status">Ainda calculando ${fazendo.join(' e ')}…</p>` : ''}<p class="nota">Na barra, a parte clara é a que sai por sorteio: soul bind e pedras. Cada vaga conta uma vez, com a melhor opção dela, e o soul bind com a primeira linha de cada peça.${sem ? ` ${sem > 1 ? `${sem} itens ficam` : '1 item fica'} fora da soma, sem CP medido.` : ''}</p>${comoCp()}</div>`;
}
/* onde está a diferença de CP para o jogador escolhido */
function telaDiferencaCp() {
  if (!alvo || !alvo.cp || !faixaCp() || !(alvo.skills || []).length || !Object.keys(alvo.dae || {}).length) return '';
  const eu = cpPartes(D), dele = cpPartes(alvo), l = Object.keys(eu).filter(k => k in dele).map(k => [k, dele[k] - eu[k]]).sort((a, b) => b[1] - a[1]), maior = Math.max(1, ...l.map(x => Math.abs(x[1]))), dif = alvo.cp - D.perfil.cp, conta = soma(l.map(x => x[1]));
  return `<div class="painel dif-cp"><div class="titulo"><h2>De onde vem a diferença de CP</h2><small>${esc(alvo.nome)} tem ${dif >= 0 ? num(dif) + ' a mais' : num(-dif) + ' a menos'}</small></div>${l.map(([n, v]) => `<div class="medida"><span>${n}</span><div class="barra ${v < 0 ? 'melhor' : ''}"><i style="width:${100 * Math.abs(v) / maior}%"></i></div><b class="${v > 0 ? 'falta' : 'bom'}">${arredonda(v) ? `${v > 0 ? '−' : '+'}${num(Math.abs(arredonda(v)))}` : 'igual'}</b></div>`).join('')}<p class="nota">Em laranja, onde você está atrás; em verde, onde está na frente. A conta soma ${num(Math.abs(arredonda(conta)))} de ${num(Math.abs(dif))}: o resto é a margem dela e o que ela não vê, como estigmas, título e asas.</p></div>`;
}
