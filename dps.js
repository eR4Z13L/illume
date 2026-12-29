'use strict';
/* ---------- calculadora de DPS, na página Calculadora ---------- */
/* o cálculo fica em dano.js; a barra e a macro, em barra.js; aqui ficam o que a pessoa testa (níveis, Daevanion, Arcanas) e a tela */
const CENARIOS = {chefe: ['Chefe', 'luta real: com pausas para andar e desviar e os bônus do grupo'], livre: ['Chefe parado', 'batendo sem parar, sem bônus de grupo'], boneco: ['Boneco', 'o boneco de treino, sozinho']};
const VAGAS_ESPEC = [8, 12, 20], NIVEL_OPCAO = [8, 8, 8, 12, 16]; // em que nível abre cada escolha, e cada opção
let contas = {}, rende = {chave: '', l: {}};

const temDps = () => !!D && !coreano() && DPS.tem(classe());  // o simulador inteiro, com barra e macro: só o Assassin
const geralDe = () => D && !coreano() && !temDps() ? DPS.geral(classe()) : null; // as outras classes: a estimativa geral
const temDano = () => temDps() || !!geralDe();
const usaDps = () => ({alvo: 'chefe', dae: false, arc: false, mais: {}, ...ler('dps', {})});
const mudaDps = x => gravar('dps', {...usaDps(), ...x});
const vagas = n => VAGAS_ESPEC.filter(v => (sk(n) || {v: 0}).v >= v).length;
const especDe = (n, q = barraViva()) => q.espec[n] || ((medidor.r && medidor.r.lutas || {}).espec || {})[n] || DPS.PADRAO[n] || [];
const bonusConjunto = l => l.flatMap(([n, q]) => (JOGO.conjuntos[n] || []).filter(b => b[0] <= q).map(b => b[1]));

/* níveis e atributos: os de hoje ou com o Daevanion e as Arcanas da build que está em uso */
function montagem({dae = false, arc = false, mais = {}, ids = null} = {}) { // ids: os nós de outra montagem dos quatro primeiros tabuleiros
  const nivel = Object.fromEntries(D.skills.map(s => [s.n, s.v])), soma1 = (n, q) => { if (n in nivel) nivel[n] += q }; let nos = null, conjunto = bonusConjunto(conjuntosDe(D.itens));
  if (ids || dae && B && B.nos.length) {
    const quer = new Set(ids || B.nos); nos = [];
    for (const [b, l] of Object.entries(D.dae)) for (const x of l) { const abre = b <= 4 ? quer.has(x.id) : !!x.o; if (abre) nos.push(x); if (x.t == 'SkillLevel' && abre != !!x.o) soma1((x.ef[0] || '').replace(/ \+1$/, ''), abre ? 1 : -1) }
  }
  if (arc && B && Object.keys(B.conj).length) {
    for (const s of SLOTS_CARTA) { for (const x of (item(s) || {skills: []}).skills) soma1(x.n, -x.v); for (const [n, v] of Object.entries(B.cartas[s] || {})) soma1(n, v) }
    conjunto = bonusConjunto(contar(Object.values(B.conj)));
  }
  for (const n in mais) soma1(n, mais[n]);
  for (const n in nivel) nivel[n] = Math.max(0, Math.min(MAX_NIVEL, nivel[n]));
  return {f: DPS.ficha(D, {nos, conjunto}), nivel};
}
/* no cenário de chefe, o tempo parado e os golpes pelas costas são os das lutas da pessoa, quando o medidor tem */
const chaveConta = (m, teclas, alvo, espec) => JSON.stringify([alvo, m.f, m.nivel, teclas, espec, jeitoDe(alvo)]);
const jeitoDe = alvo => { const l = alvo == 'chefe' && medidor.r && medidor.r.lutas; return l && l.n >= 5 ? {parado: Math.min(.6, l.parado), costas: l.costas || undefined} : {} };
function contar1(m, teclas, alvo, espec) {
  const k = chaveConta(m, teclas, alvo, espec); if (contas[k]) return contas[k];
  if (Object.keys(contas).length > 400) contas = {};
  return contas[k] = DPS.simular(m.f, m.nivel, teclas, {alvo, espec, ...jeitoDe(alvo)});
}
const especs = (q = barraViva()) => Object.fromEntries(D.skills.filter(s => s.c == 'Active').map(s => [s.n, especDe(s.n, q).slice(0, vagas(s.n))]));
/* o que muda a chance de crítico, a velocidade ou a duração de um bônus muda também o sorteio da luta, e em 24 lutas isso ainda balança: essas mudanças são medidas em 5 vezes mais */
const BALANCA = ['crit', 'critP', 'vel', 'Exploit Weakness', 'Illusive Clone', 'Swift Contract'], LOTE = 24;
/* devolve uma função que quebra a medida de uma mudança em contas curtas, para fazer aos poucos. x: {f: {campo: valor}} ou {nivel: {skill: nível}} */
function porLotes(m, teclas, alvo, espec) {
  const base = [], dps = (x, b) => { const f = {...m.f, ...x.f}, nivel = {...m.nivel, ...x.nivel}; return b ? DPS.simular(f, nivel, teclas, {alvo, espec, ...jeitoDe(alvo), desde: b * LOTE}).dps : contar1({f, nivel}, teclas, alvo, espec).dps };
  return (x, grava) => { let com = 0, sem = 0; const lotes = Object.keys(x.f || x.nivel).some(k => BALANCA.includes(k)) ? 5 : 1; return Array.from({length: lotes}, (_, b) => () => { base[b] ??= dps({}, b); sem += base[b]; com += dps(x, b); if (b == lotes - 1) grava(100 * (com / sem - 1)) }) };
}
/* quanto rende um nível a mais em cada skill; feito aos poucos para não travar a página */
function pedirRende(m, teclas, alvo, espec, nomes) {
  const chave = JSON.stringify([alvo, m, teclas, espec, jeitoDe(alvo)]); if (rende.chave == chave) return; rende = {chave, l: {}};
  const medir = porLotes(m, teclas, alvo, espec), fila = nomes.filter(n => m.nivel[n] > 0 && m.nivel[n] < MAX_NIVEL).flatMap(n => medir({nivel: {[n]: m.nivel[n] + 1}}, v => { rende.l[n] = v })), passo = () => {
    if (rende.chave != chave) return; const t0 = performance.now();
    while (fila.length && performance.now() - t0 < 60) fila.shift()();
    if (fila.length) setTimeout(passo, 0); else if (aba == 'Calculadora') desenhar();
  }; setTimeout(passo, 30);
}
/* o mesmo que pedirPesosSoul mede no simulador, pela estimativa geral: % de dano por ponto de cada campo e por nível de skill. É uma conta curta, então sai na hora */
const PASSO_GERAL = {frenteAtk: 180, pveAtk: 180, boss: 5, recarga: 3, costas: 6, frente: 6, pen: 300, costasCrit: 240, frenteCrit: 240};
let contaGeral = {};
function danoGeral() {
  const G = geralDe(); if (!G) return null; if (contaGeral.D == D && contaGeral.med == medidor.r) return contaGeral;
  const m = montagem(), {costas} = jeitoDe('chefe'), conta = x => DPS.estimar(classe(), {...m.f, ...x.f}, {...m.nivel, ...x.nivel}, {costas}), r = conta({}), ganha = x => 100 * (conta(x).dps / r.dps - 1), P = {D, med: medidor.r, pronto: true, G, m, r, costas: costas ?? G.costas, campo: {}, mais: {}, menos: {}, nivel: {}, sabe: new Set([...Object.keys(G.skills), ...G.bonus.map(b => b[0])])};
  for (const [c, v] of Object.entries({...PASSO_PESO, ...PASSO_GERAL})) P.campo[c] = ganha({f: {[c]: m.f[c] + v}}) / v;
  P.critMenos = Math.min(0, ganha({f: {crit: m.f.crit - PASSO_CRIT}}));
  for (const [n, v] of Object.entries(m.nivel)) if (v > 0 && P.sabe.has(n)) { // cura, defesa e controle não estão na conta: ela não diz nada deles
    if (v < MAX_NIVEL) P.mais[n] = Math.max(0, ganha({nivel: {[n]: v + 1}})); if (v > 1) P.menos[n] = Math.min(0, ganha({nivel: {[n]: v - 1}}));
    const a = Math.max(1, v - 2), b = Math.min(MAX_NIVEL, v + 2); P.nivel[n] = Math.max(0, (ganha({nivel: {[n]: b}}) - ganha({nivel: {[n]: a}})) / (b - a));
  }
  return contaGeral = P;
}
/* ---------- tela ---------- */
const mil = v => v >= 1e6 ? (v / 1e6).toLocaleString('pt-BR', {maximumFractionDigits: 2}) + ' mi' : (v / 1e3).toLocaleString('pt-BR', {minimumFractionDigits: 1, maximumFractionDigits: 1}) + ' mil';
const pct = x => `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(x).toLocaleString('pt-BR', {minimumFractionDigits: 1, maximumFractionDigits: 1})}%`;
const varia = (de, para) => { const x = 100 * (para / de - 1); return Math.abs(x) < .05 ? '<b>igual</b>' : `<b class="${x > 0 ? 'bom' : 'falta'}">${pct(x)}</b>` };
const MOSTRA_NOME = {'Savage Back Kick': 'Savage Roar', 'Breaking Slice': 'Quick Slice', 'Swift Slice': 'Quick Slice'};
const APOIO = ['Rear Smite', 'Assault Stance', 'Impact Hit', 'Swift Contract', 'Exploit Weakness']; // quase não batem, mas aumentam as outras
const palpite = teclas => teclas.some(k => k.modo != 'macro' && k.pilha.includes('Heart Gore')); // com o Heart Gore fora da macro, a conta só supõe o tempo entre os apertos
let dpsTudo = false;
function telaDps() {
  if (!temDps()) return telaGeral();
  const o = usaDps(), teclas = teclasDe(), espec = especs(), hojeM = montagem(), m = montagem(o), hoje = contar1(hojeM, teclas, o.alvo, espec), r = contar1(m, teclas, o.alvo, espec), mudou = o.dae || o.arc || Object.keys(o.mais).length > 0, luta = medidor.r && medidor.r.lutas;
  const soma1 = {}; for (const s of r.skills) { const n = MOSTRA_NOME[s.n] || s.n, x = soma1[n] ||= {n, dps: 0, parte: 0, porMin: 0}; x.dps += s.dps; x.parte += s.parte; x.porMin += s.porMin }
  for (const n of APOIO) if (m.nivel[n]) soma1[n] ||= {n, dps: 0, parte: 0, porMin: 0, apoio: true};
  const linhas = Object.values(soma1).filter(x => sk(x.n) || x.n == 'Theostone').sort((a, b) => b.dps - a.dps), maior = Math.max(1, ...linhas.map(x => x.parte));
  pedirRende(m, teclas, o.alvo, espec, linhas.filter(x => sk(x.n)).map(x => x.n));
  const naBarra = teclas.flatMap(k => k.pilha), fora = naBarra.filter(n => DPS.DEPENDE[n] && sk(n)), fixo = ler('dpsFixo', null), rf = fixo && contar1(montagem(fixo.o), fixo.teclas, o.alvo, fixo.espec), perto = rf && JSON.stringify(fixo.teclas) != JSON.stringify(teclas) && Math.abs(r.dps / rf.dps - 1) < .05, hgMao = palpite(teclas);
  const curta = linhas.filter(x => x.parte >= 2 || APOIO.includes(x.n) || o.mais[x.n]), some = linhas.length - curta.length;
  const inteiro = x => num(Math.round(x)), deQuem = !B ? 'da build' : doPadrao() ? 'do padrão' : 'de ' + esc(B.nome), liga = (k, t, ok) => `<label class="liga ${ok ? '' : 'nao'}" ${ok ? '' : 'title="Escolha uma meta no topo da página"'}><input type="checkbox" data-dps="${k}" ${o[k] && ok ? 'checked' : ''} ${ok ? '' : 'disabled'}><i></i>${t}</label>`;
  const real = n => luta && o.alvo == 'chefe' && n != 'Illusive Clone' && linhas.find(x => x.n == n).porMin >= .5 && luta.usos[n] ? luta.usos[n] : 0;
  const pouco = luta && o.alvo == 'chefe' ? linhas.filter(x => real(x.n) && x.n != 'Flash Slice' && x.parte > 3 && real(x.n) < x.porMin * .6).sort((a, b) => b.parte - a.parte)[0] : null;
  return `<div class="painel dps duas"><div><div class="dps-alto"><div class="dps-num"><small>DPS estimado</small><b class="cp">${mil(r.dps)}</b>${mudou ? `<span>${varia(hoje.dps, r.dps)} <small>sobre hoje (${mil(hoje.dps)})</small></span>` : luta && o.alvo == 'chefe' ? `<small>nas suas últimas ${luta.n} lutas de chefe: média ${mil(luta.media)}, de ${mil(luta.min)} a ${mil(luta.max)}</small>` : `<small>${CENARIOS[o.alvo][1]}</small>`}</div>
      <div class="dps-opc"><div class="fila">${Object.entries(CENARIOS).map(([k, [t, d]]) => bt('dpsAlvo', k, t, 'mini op ' + (k == o.alvo ? 'sel' : ''), `title="${d}" aria-pressed="${k == o.alvo}"`)).join('')}</div>
        <div class="fila">${liga('dae', `Daevanion ${deQuem}`, !!(B && B.nos.length))}${liga('arc', `Arcanas ${deQuem}`, !!(B && Object.keys(B.conj).length))}</div>
        <div class="fila">${rf ? `<span class="fixo">Guardado: <b>${mil(rf.dps)}</b> → agora ${varia(rf.dps, r.dps)}${perto ? ' <small title="Mudança de barra abaixo de 5% pode ser só erro da conta">pode ser empate</small>' : ''}</span>${bt('dpsSolta', '', 'Esquecer', 'mini fraco')}` : bt('dpsFixa', '', 'Guardar para comparar', 'mini fraco', 'title="Guarda esta barra e estes níveis. Depois mude algo e veja a diferença"')}${mudou ? bt('dpsZera', '', 'Voltar ao de hoje', 'mini fraco') : ''}</div></div></div>
    ${pouco ? `<p class="dica">${icone('Skills')}<span>Nas suas lutas, <b>${esc(pouco.n)}</b> sai ${inteiro(real(pouco.n))} vezes por minuto; dá para usar ${inteiro(pouco.porMin)}. É a maior folga da sua rotação.</span></p>` : ''}
    ${Object.keys(barra).length ? '' : '<p class="nota">Este preset está vazio, então a conta usa a barra mais comum.</p>'}${hgMao ? '<p class="nota">Com o Heart Gore fora da macro, o número é só um palpite: a conta supõe 1,3 s entre um aperto e outro.</p>' : ''}
    ${fora.length ? `<p class="nota">Fora da conta: ${fora.map(n => `${esc(n)} (${DPS.DEPENDE[n]})`).join(', ')}.</p>` : ''}
    <details><summary>Como a conta é feita</summary><ul><li>O site simula 3 minutos de luta, aperto por aperto, com a sua barra, a macro, os níveis e os atributos da página oficial.</li><li><b>Macro:</b> aperta a mesma tecla sem parar, e o jogo usa a primeira skill pronta da pilha, de baixo para cima. Por isso o que tem recarga fica embaixo, e o que está sempre pronto, em cima.</li><li><b>Segurar:</b> a tecla segurada alterna com a macro, uma por uma. <b>Mão:</b> a skill sai cerca de 1,3 s depois de ficar pronta.</li><li>A fórmula foi conferida golpe por golpe em 92 lutas de chefe e 4 testes no boneco, com a ficha do jogo na hora de cada golpe. No boneco, um teste deu 144 mil e a conta 143 mil; outro deu 118 mil e a conta 133 mil.</li><li><b>Crítico:</b> a chance para em 50%, mais uns 4% pelas costas. Depois disso, mais Critical Hit não aumenta o dano.</li><li><b>Chefe:</b> ${jeitoDe('chefe').parado != null ? 'usa o tempo parado e os golpes pelas costas das suas últimas lutas' : 'supõe 20% do tempo parado e 87% dos golpes pelas costas'}. Cada chefe resiste de um jeito, e isso muda o número em até 20%.</li><li>Título, asas e coleções não aparecem na página oficial; entram com um valor fixo.</li><li><b>Margem:</b> 5% a 10% no número. Para comparar, menos de 1% é empate em níveis e atributos, e menos de 5% é empate quando você muda a barra.</li></ul></details></div>
    <div>
    <table class="dps-tab"><tr><th>Skill</th><th>Nível no teste</th><th class="some">Por minuto</th><th>Parte do dano</th><th title="Quanto o DPS sobe com um nível a mais">+1 nível</th></tr>${(dpsTudo ? linhas : curta).map(x => { const s = sk(x.n), g = rende.l[x.n]; return `<tr><td>${s ? `<img src="${esc(s.i)}" alt="">` : ''}<span>${esc(x.n)}</span></td><td>${s ? `<span class="passos-n">${bt('dpsNivel', x.n + '|-1', '−', 'mini fraco', `aria-label="Diminuir ${esc(x.n)}" ${m.nivel[x.n] > 1 ? '' : 'disabled'}`)}<b class="${m.nivel[x.n] > s.v ? 'bom' : m.nivel[x.n] < s.v ? 'falta' : ''}">${m.nivel[x.n]}</b>${bt('dpsNivel', x.n + '|1', '+', 'mini fraco', `aria-label="Aumentar ${esc(x.n)}" ${m.nivel[x.n] < MAX_NIVEL ? '' : 'disabled'}`)}</span>` : ''}</td><td class="some">${x.porMin >= .5 ? inteiro(x.porMin) : ''}${real(x.n) ? ` <small title="Nas suas últimas lutas de chefe">(você ${inteiro(real(x.n))})</small>` : ''}</td><td>${x.apoio ? '<small>aumenta as outras</small>' : `<div class="barra"><i style="width:${100 * x.parte / maior}%"></i></div>${num(x.parte)}%`}</td><td>${!s ? '' : g == null ? '<small>…</small>' : g >= .05 ? `<b class="bom">${pct(g)}</b>` : '<small>quase nada</small>'}</td></tr>` }).join('')}</table>
    ${some ? `<p>${bt('dpsTudo', '', dpsTudo ? 'Mostrar só as principais' : some > 1 ? `Mostrar as outras ${some}, com menos de 2% do dano cada` : 'Mostrar a outra, com menos de 2% do dano', 'link')}</p>` : ''}</div></div>`;
}
/* as outras classes: de onde vem o dano, quanto rende cada nível e cada atributo */
const NOME_CAMPO = {db: ['1% de Damage Boost', 1], boss: ['1% de Boss Damage Boost', 1], dobro: ['1% de Double Chance', 1], recarga: ['1% de recarga menor', 1], atk: ['1% de Attack increase', 1], arma: ['1% de Weapon Damage Boost', 1], vel: ['1% de Combat Speed', 1], cdb: ['1% de Critical Damage Boost', 1], multi: ['1% de Multi-Hit Chance', 1], perf: ['1% de Perfect Chance', 1], flat: ['10 de Attack', 10], pveAtk: ['10 de PvE Attack', 10], crit: ['10 de Critical Hit', 10], costasAtk: ['10 de Back Attack', 10], frenteAtk: ['10 de Front Attack', 10]};
const SO_O_DANO = {Cleric: 'Cura e bônus para o grupo não entram.', Chanter: 'Cura e bônus para o grupo não entram.', Templar: 'Defesa, HP e segurar o chefe não entram.'}, POUCA_GENTE = 5;
const DEGRAU = v => DEGRAUS.includes(v + 1) ? ` <small title="No nível ${v + 1} a skill ganha uma vaga ou uma opção de especialização, e isso não está na conta">e abre opção</small>` : '';
function telaGeral() {
  const P = danoGeral(); if (!P) return '';
  const {G, r, m} = P, parte = Object.fromEntries(r.skills.map(s => [s.n, s.parte])), apoio = [...new Set(G.bonus.map(b => b[0]))], nomes = [...new Set([...r.skills.map(s => s.n), ...apoio])].filter(sk).sort((a, b) => (parte[b] || 0) - (parte[a] || 0) || (P.mais[b] || 0) - (P.mais[a] || 0)), maior = Math.max(1, ...Object.values(parte));
  const linha = n => { const s = sk(n), g = P.mais[n]; return `<tr><td><img src="${esc(s.i)}" alt=""><span>${esc(n)}</span></td><td>${m.nivel[n]}</td><td>${parte[n] ? `<div class="barra"><i style="width:${100 * parte[n] / maior}%"></i></div>${num(parte[n])}%` : '<small>aumenta as outras</small>'}</td><td>${g == null ? '<small>no máximo</small>' : (g >= .05 ? `<b class="bom">${pct(g)}</b>` : '<small>quase nada</small>') + (s.c == 'Dp' ? '' : DEGRAU(m.nivel[n]))}</td></tr>` };
  const melhores = nomes.filter(n => P.mais[n] >= .05 && sk(n).c != 'Dp').sort((a, b) => P.mais[b] - P.mais[a]).slice(0, 3), atr = Object.entries(NOME_CAMPO).map(([c, [t, q]]) => [t, P.campo[c] * q]).sort((a, b) => b[1] - a[1]), usa = nomes.filter(n => m.nivel[n] > 0);
  return `<div class="painel dps duas"><div><div class="titulo"><div><h2>De onde vem o seu dano</h2><small>estimativa para ${esc(classe())}, com os seus níveis e atributos</small></div></div>
    ${G.pessoas < POUCA_GENTE ? `<p class="dica falta">${icone('Skills')}<span><b>Estimativa fraca:</b> só há ${G.lutas} lutas gravadas de ${G.pessoas} ${classe()}. Use para ter uma ideia, não para decidir por pouco.</span></p>` : ''}
    ${melhores.length ? `<p class="dica">${icone('Skills')}<span>Um nível a mais rende mais em ${melhores.map(n => `<b>${esc(n)}</b> (${pct(P.mais[n])})`).join(', ')}.</span></p>` : ''}
    <h4>Quanto rende cada atributo</h4><p class="chips">${atr.map(([t, v]) => `<span class="at">${t} <b>${v >= .005 ? '+' + v.toLocaleString('pt-BR', {maximumFractionDigits: 2}) + '%' : 'quase nada'}</b></span>`).join('')}</p>
    <details><summary>Como a conta é feita</summary><ul><li>${SO_O_DANO[classe()] ? `<b>É só o dano.</b> ${SO_O_DANO[classe()]}` : '<b>É só o dano</b>, no chefe. HP e defesa não entram.'}</li><li>Cada skill entra com a parte do dano que ela tem em ${G.lutas} lutas de chefe gravadas de ${G.pessoas} jogadores da classe. A conta vê quanto essa parte muda com os seus níveis e atributos.</li><li>A fórmula do golpe é a mesma do simulador do Assassin, conferida golpe por golpe nas 9 classes. O ataque e os níveis são a parte mais segura. A velocidade e a recarga são a menos, porque uma skill pode abrir ou adiantar outra: se os melhores usam uma dessas linhas, o site não manda tirar.</li><li><b>Crítico:</b> a chance para perto de 50%. Quem já passa de 1.450 de Critical Hit, somando as passivas, quase não ganha com mais.</li><li>Supõe ${Math.round(100 * P.costas)}% dos golpes pelas costas${P.costas == G.costas ? ', a média da classe' : ', como nas suas últimas lutas'}.</li><li>A ordem da barra, a macro e as especializações ainda não entram. Por enquanto só o Assassin tem o simulador completo.</li><li><b>Margem:</b> por isso o site mostra só a diferença em %, e não um DPS. Menos de 0,3% entre duas opções é empate.</li></ul></details></div>
    <div>
    <table class="dps-tab"><tr><th>Skill</th><th>Nível</th><th>Parte do dano</th><th title="Quanto o dano sobe com um nível a mais">+1 nível</th></tr>${usa.slice(0, 12).map(linha).join('')}</table>
    ${usa.length > 12 ? `<details><summary>Ver as outras ${usa.length - 12}</summary><table class="dps-tab">${usa.slice(12).map(linha).join('')}</table></details>` : ''}</div></div>`;
}
/* uma skill aberta: as especializações entram na conta */
const temEspec = () => temDps() || !!ESPEC.classes[classe()];
function telaEspec(n) {
  const l = temDps() ? DPS.opcoes(n) : ((ESPEC.classes[classe()] || {skills: {}}).skills[n] || {o: []}).o, s = sk(n); if (!s || s.c != 'Active' || l.length < 5) return '';
  const tem = especDe(n).slice(0, vagas(n)), q = vagas(n);
  return `<h4>Especializações deste preset <small>${q ? `${tem.length} de ${q}` : 'a primeira abre no nível 8'}${q && q < 3 ? ` · a próxima vaga abre no nível ${VAGAS_ESPEC[q]}` : ''}</small></h4><div class="espec">${l.map(([, t], i) => { const abre = s.v >= NIVEL_OPCAO[i]; return bt('espec', n + '|' + (i + 1), esc(t), 'fraco ' + (tem.includes(i + 1) ? 'sel' : ''), `${abre && q ? '' : 'disabled'} aria-pressed="${tem.includes(i + 1)}"`) }).join('')}</div>`;
}
/* as escolhas mais usadas pelos melhores da classe, em qualquer classe. As da pessoa vêm das lutas gravadas pelo Aion2Dps */
let ESPEC = {classes: {}};
const USO_ESPEC = 10; // abaixo disso quase ninguém usa: não vira sugestão
/* agora: as que cabem no nível de hoje; depois: as outras das três mais usadas */
function melhoresEspec(x, nivel) {
  const l = x.o.map(([abre, t, uso], i) => ({i: i + 1, abre, t, uso})).filter(o => o.uso >= USO_ESPEC).sort((a, b) => b.uso - a.uso);
  const agora = l.filter(o => o.abre <= nivel).slice(0, VAGAS_ESPEC.filter(v => nivel >= v).length);
  return {agora, depois: l.slice(0, 3).filter(o => !agora.includes(o))};
}
function telaMelhoresEspec() {
  const T = ESPEC.classes[classe()]; if (!T || semComparar()) return '';
  const gravadas = ((medidor.r && medidor.r.lutas) || {}).espec || {};
  const cartoes = Object.entries(T.skills).map(([n, x]) => {
    const s = sk(n), v = s ? s.v : 0, {agora, depois} = melhoresEspec(x, v), tem = gravadas[n]; if (!agora.length && !depois.length) return '';
    const sobra = tem && agora.length ? tem.filter(i => !agora.some(o => o.i == i)) : [], falta = tem ? agora.filter(o => !tem.includes(o.i)) : [];
    const cega = agora.length > 2 && tem && tem.length == 2 && !sobra.length; // o jogo só grava duas: a terceira pode já estar lá
    const um = (o, cls, nota) => `<li class="${cls}"><span>${esc(o.t)}${nota ? ` <small>${nota}</small>` : ''}</span><b>${o.uso}%</b></li>`;
    return `<div class="esp"><div class="cab"><img src="${esc(x.i)}" alt=""><div><b>${esc(n)}</b><small>nível ${v} · melhores ${num(x.nivel)}</small></div>${!tem || !agora.length ? '' : cega ? '<span class="tag rolar">confira</span>' : falta.length ? `<span class="tag trocar">${sobra.length ? 'trocar' : 'falta ' + falta.length}</span>` : '<span class="tag manter">certa</span>'}</div>
      <ul>${agora.map(o => um(o, !tem ? '' : tem.includes(o.i) ? 'tem' : cega ? '' : 'falta', !tem ? '' : tem.includes(o.i) ? '✔ você usa' : cega ? 'veja no jogo se está marcada' : 'colocar')).join('')}${depois.map(o => um(o, 'depois', o.abre > v ? `abre no nível ${o.abre}` : 'quando abrir outra vaga')).join('')}</ul>${falta.length && sobra.length ? `<small class="falta">Tirar: ${sobra.map(i => esc((x.o[i - 1] || [])[1])).join(' · ')}</small>` : ''}</div>`;
  }).join('');
  return `<div class="painel"><h2>Melhores especializações por skill</h2><p class="nota">% dos ${T.n} melhores ${esc(classe())} do Global que usam cada opção em PvE. As vagas abrem nos níveis ${VAGAS_ESPEC.join(', ')}. ${Object.keys(gravadas).length ? 'As suas são as das últimas lutas de chefe gravadas pelo Aion2Dps, que só mostram duas por skill.' : 'Para comparar com as suas, é preciso ter lutas de chefe gravadas no Aion2Dps.'}</p><div class="esps">${cartoes}</div><p class="nota">${selo('global')} uso pelo NotMeter (${dia(ESPEC.quando)}), textos do MetaBot.</p></div>`;
}
const ACOES_DPS = {
  dpsTudo: () => { dpsTudo = !dpsTudo },
  dpsAlvo: v => mudaDps({alvo: v}), dpsZera: () => mudaDps({dae: false, arc: false, mais: {}}),
  dpsNivel: v => { const [n, d] = v.split('|'), mais = {...usaDps().mais}; mais[n] = (mais[n] || 0) + +d; if (!mais[n]) delete mais[n]; mudaDps({mais}) },
  dpsFixa: () => { const o = usaDps(); gravar('dpsFixo', {o: {dae: o.dae, arc: o.arc, mais: o.mais}, teclas: teclasDe(), espec: especs()}) }, dpsSolta: () => apagar('dpsFixo'),
  espec: v => { const [n, i] = v.split('|'), tem = especDe(n).slice(0, vagas(n)), novo = tem.includes(+i) ? tem.filter(x => x != i) : [...tem.slice(tem.length >= vagas(n) ? 1 : 0), +i]; gravar('espec', {...ler('espec', {}), [n]: novo}) },
};
document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.dps; if (k) { mudaDps({[k]: e.target.checked}); desenhar() } });
