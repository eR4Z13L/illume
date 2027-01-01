/* Genus Insight: cinco quadros de nove linhas sorteadas. Quanto cada linha rende, o que travar antes de sortear de novo e quanto isso custa.
   Um sorteio troca de uma vez todas as linhas que não estão travadas. */
let GENUS = {quadros: [], listas: [], ids: {}, pct: [], custo: [], kina: [], chance: [], exp: [], fonte: '', links: []}, genSel = 0, genVaga = 0, genModo = '';
const GRAU_GEN = ['', 'Common', 'Rare', 'Epic', 'Unique', 'Heroic'], COR_GEN = ['', 'Common', 'Rare', 'Legend', 'Unique', 'Epic'], VAGA_GEN = ['Ataque', 'Defesa', 'Precisão', 'Dano', 'Ataque', 'Precisão', 'Resistência', 'Defesa', 'Precisão'];
const CONTRA_GEN = /^(Cogni|Fera|Natura|Varian) (.+)/, DEFESA_GEN = /Defense|Resist|Tolerance|Evasion|Block$|^HP|Endurance$|Restoration$/, SEM_MEDIDA_GEN = /^(Endurance Penetration|Power Shard Damage Bonus)$/;
const MAX_ATTACK = .55; // o golpe sai entre o ataque mínimo e o máximo da arma: o máximo vale metade nos golpes comuns e inteiro nos Perfect
const CP_POR_DANO = 300; // na meta de dano sem perder CP: 1% de Damage Boost dá perto de 1% de dano e de 290 de CP
const DEMAIS_GEN = 150; // de quantos sorteios em média para cima não vale mais a pena

/* quem está no teto de crítico não ganha com mais, mas perde se cair dele: a linha vale o maior dos dois */
const pesoCritGen = W => Math.max(W.campo.crit || 0, -(W.critMenos || 0) / PASSO_CRIT);
/* % de dano de uma linha; as que só valem contra um gênero ficam de fora da soma */
const danoGen = (n, v, W) => !W || !n || CONTRA_GEN.test(n) ? 0 : n == 'Critical Hit' ? pesoCritGen(W) * v : n == 'Max Attack' ? (W.campo.flat || 0) * MAX_ATTACK * v : n == 'Back Attack Critical Hit' ? (W.campo.costasCrit || 0) * v : n == 'Front Attack Critical Hit' ? (W.campo.frenteCrit || 0) * v : danoTit([[n, v]], W);
const contraGen = (n, v, W) => { const m = CONTRA_GEN.exec(n || ''); return m ? {quem: m[1], dano: danoTit([[{Attack: 'PvE Attack', 'Damage Boost': 'PvE Damage Boost'}[m[2]] || m[2], v]], W)} : null };
const cpGen = (n, v) => { const p = n ? pesoCp(n) : null; return p == null ? 0 : p * v };
/* sem CP medido não quer dizer sem CP: antes de mandar soltar uma linha dessas, ela conta como a parecida que foi medida */
const semCpGen = n => !!n && pesoCp(n) == null && !SEM_CP.test(n) && !CONTRA_GEN.test(n);
const parecidaGen = n => /Damage Boost$|^Endurance Pen/.test(n) ? 'Damage Boost' : /Attack$/.test(n) ? 'Attack Bonus' : /Defense$|^Penetration$/.test(n) ? 'Defense Bonus' : '';
const cpGuarda = (n, v) => semCpGen(n) ? cpGen(parecidaGen(n), v) : cpGen(n, v);
/* a linha que veio do jogo: [vaga, cor, código do atributo, valor]. Um código novo ainda é reconhecido se, tirando os atributos de código já conhecido, só um couber ali; senão, talvez guarda os que cabem */
function linhaGen(q, [vaga, g, id, bruto]) {
  const l = GENUS.listas[q.v[vaga - 1]] || [], val = n => GENUS.pct.includes(n) ? bruto / 100 : bruto, sabidos = Object.values(GENUS.ids), cabe = GENUS.ids[id] ? [] : l.filter(x => x[0] == g && !sabidos.includes(x[1]) && val(x[1]) >= x[2] && val(x[1]) <= x[3]);
  const n = GENUS.ids[id] || (cabe.length == 1 ? cabe[0][1] : ''); return {vaga, g, n, id, v: n ? val(n) : bruto, talvez: n ? [] : cabe.map(x => [x[1], val(x[1])]), topo: Math.max(0, ...l.filter(x => x[1] == n).map(x => x[3]))};
}
const valorGen = (n, v) => `+${v.toLocaleString('pt-BR', {maximumFractionDigits: 2})}${GENUS.pct.includes(n) ? '%' : ''}`;

/* ---------- a conta do sorteio ---------- */
/* uma vaga em sorteio: [chance, menor nota, maior nota, atributo] de cada linha; dentro da faixa, todo valor tem a mesma chance */
function dadoGen(l, chance, nota) { const tudo = [0, 0, 0, 0, 0, 0]; for (const x of l) tudo[x[0]] += x[4]; return l.filter(x => chance[x[0] - 1]).map(([g, n, a, b, peso]) => [chance[g - 1] / 100 * peso / tudo[g], nota(n, a), nota(n, b), n]) }
const igual1 = () => 1, mediaGen = (d, r = igual1) => soma(d.map(([q, a, b, n]) => q * (a + b) / 2 * r(n)));
/* a chance de a vaga dar t ou mais, e quanto pesa o que sai abaixo disso. r troca a nota por outra medida: o dano ou o CP que há em cada ponto dela */
function saiGen(d, t, r = igual1) {
  let p = 0, baixo = 0; for (const [q, a, b, n] of d) if (a >= t) p += q; else if (b < t || a == b) baixo += q * (a + b) / 2 * r(n); else { const f = (b - t) / (b - a); p += q * f; baixo += q * (1 - f) * (a + t) / 2 * r(n) }
  return {p, baixo};
}
/* a média do que as vagas soltas dão no sorteio que manda parar */
function ganhoGen(solta, t, r = igual1) { const s = solta.map(x => saiGen(x.d, t, r)), nenhuma = s.reduce((v, x) => v * (1 - x.p), 1); return {p: 1 - nenhuma, v: (soma(solta.map(x => mediaGen(x.d, r))) - soma(s.map(x => x.baixo * nenhuma / (1 - x.p)))) / (1 - nenhuma)} }
const cristaisGen = (soltas, travas) => GENUS.custo[0] * soltas + (travas ? GENUS.custo[travas] : 0), kinaGen = (soltas, travas) => GENUS.kina[0] * soltas + (travas ? GENUS.kina[travas] : 0);
/* o plano de um quadro: o que travar e por qual linha esperar. Só vale parar numa linha que, sozinha, passe tudo o que as vagas soltas dão hoje.
   firme: o plano não pode baixar o Combat Power.
   Entre todos os jeitos, fica o de maior ganho enquanto cada cristal render ao menos RITMO do melhor que o quadro permite:
   parar em qualquer melhora sairia mais barato, mas daria ganhos pequenos demais e muitas idas e vindas */
const RITMO = .25, DEGRAUS_GEN = 24;
function planoGen(Q, nota, minimo, W, firme = false) {
  const porNota = f => n => { const um = nota(n, 1); return um ? f(n, 1) / um : 0 }, chance = GENUS.chance[Q.nivel - 1], l = Q.linhas.map(x => { const d = dadoGen(GENUS.listas[Q.q.v[x.vaga - 1]], chance, nota); return {...x, d, media: mediaGen(d)} }).map(x => ({...x, ordem: x.guarda - x.media + (firme ? (cpGuarda(x.n, x.v) - mediaGen(x.d, porNota(cpGen))) / CP_POR_DANO : 0)})).sort((a, b) => b.ordem - a.ordem), jeitos = [];
  for (let k = 0; k < l.length; k++) {
    const solta = l.slice(k), hoje = soma(solta.map(x => x.guarda)), topo = Math.max(...solta.flatMap(x => x.d.map(y => y[2]))), cada = cristaisGen(solta.length, k), base = hoje + minimo;
    for (let i = 0; i < DEGRAUS_GEN && base < topo; i++) {
      const t = base + (topo - base) * i / DEGRAUS_GEN, {p, v} = ganhoGen(solta, t); if (!(p > 1e-6)) break; const ganho = v - hoje; jeitos.push({k, t, p, ganho, cada, cristais: cada / p, taxa: ganho * p / cada});
    }
  }
  if (!jeitos.length) return null; const taxa = Math.max(...jeitos.map(x => x.taxa)), vale = x => x.ganho - RITMO * taxa * x.cristais, parte = (x, f, tem) => ganhoGen(l.slice(x.k), x.t, porNota(f)).v - soma(l.slice(x.k).map(tem)), cpDe = x => parte(x, cpGen, y => cpGuarda(y.n, y.v)), vagas = l => l.map(x => x.vaga).sort((a, b) => a - b);
  const m = firme ? jeitos.sort((a, b) => vale(b) - vale(a)).find(x => cpDe(x) >= 0) : jeitos.reduce((a, b) => vale(b) > vale(a) ? b : a); if (!m) return null; const solta = vagas(l.slice(m.k));
  /* as linhas que mandam parar, da que mais rende para a que menos rende, com o menor valor que serve */
  const espera = new Map(); for (const v of solta) { const q = GENUS.listas[Q.q.v[v - 1]].filter(x => chance[x[0] - 1]); for (const n of new Set(q.map(x => x[1]))) { const f = q.filter(x => x[1] == n), a = Math.min(...f.map(x => x[2])), b = Math.max(...f.map(x => x[3])); if (nota(n, b) < m.t) continue; const um = nota(n, 1), de = Math.max(a, m.t / um), k = n + b; if (!espera.has(k)) espera.set(k, {n, vagas: [], max: b, qualquer: de <= a, de: GENUS.pct.includes(n) ? Math.ceil(10 * de - 1e-6) / 10 : Math.ceil(de - 1e-6), nota: nota(n, b), nao: 1}); const e = espera.get(k); e.vagas.push(v); e.nao *= 1 - saiGen(l.find(x => x.vaga == v).d.filter(y => y[3] == n), m.t).p } }
  return {...m, dano: W ? parte(m, (n, v) => danoGen(n, v, W), x => x.dano) : 0, cp: cpDe(m), vezes: 1 / m.p, kina: kinaGen(solta.length, m.k) / m.p, trava: vagas(l.slice(0, m.k)), solta, espera: [...espera.values()].sort((a, b) => b.nota - a.nota), parar: 1 / m.p > DEMAIS_GEN};
}
/* a página pode mostrar a conta pelo dano ou pelo CP sem mexer na meta do site; mudou a meta, a escolha cai */
const focoGen = () => { const f = focoCp(), [de, v] = genModo.split(':'); return de != f || !v ? f : v == 'cp' ? 'cp' : f == 'cp' ? 'dano' : f };
let contaGen = {k: null, E: {}};
function estadoGen(foco = focoCp()) {
  const J = !visita() && medidor.r && medidor.r.genus || null, W = pesosProntos(), k = [D, J, W, GENUS]; if (!contaGen.k || !k.every((x, i) => x === contaGen.k[i])) contaGen = {k, E: {}}; if (contaGen.E[foco]) return contaGen.E[foco];
  const cp = foco == 'cp' || !W, nota = (n, v) => cp ? cpGen(n, v) : danoGen(n, v, W), firme = !cp && foco == 'danocp', calcula = foco != 'cp' && temDano() && !semComparar() && !W;
  const quadro = (b, i) => { const q = GENUS.quadros.find(x => x.k == b.k), l = (b.presets[i] || []).map(x => linhaGen(q, x)).filter(x => x.g).map(x => ({...x, nota: nota(x.n, x.v), guarda: Math.max(...(x.n ? [[x.n, x.v]] : [['', 0], ...x.talvez]).map(([n, v]) => cp ? cpGuarda(n, v) : danoGen(n, v, W))), dano: danoGen(x.n, x.v, W), cp: cpGen(x.n, x.v)})); return {q, k: b.k, n: q.n, nivel: b.nivel, exp: b.exp, linhas: l, nota: soma(l.map(x => x.nota)), dano: soma(l.map(x => x.dano)), cp: soma(l.map(x => x.cp))} };
  const daqui = J ? J.quadros.filter(b => GENUS.quadros.some(q => q.k == b.k)) : [], quadros = daqui.map(b => quadro(b, J.ativo - 1)).map(Q => {
    const abertas = Math.min(9, Q.nivel), teto = soma(Q.q.v.slice(0, abertas).map(i => Math.max(0, ...GENUS.listas[i].map(x => nota(x[1], x[3])))));
    const vazias = Array.from({length: abertas}, (_, i) => i + 1).filter(v => !Q.linhas.some(x => x.vaga == v)).map(vaga => ({vaga, g: 0, n: '', v: 0, topo: 0, nota: 0, guarda: 0, dano: 0, cp: 0})), todas = [...Q.linhas, ...vazias].sort((a, b) => a.vaga - b.vaga);
    return {...Q, linhas: todas, teto, parte: teto ? Q.nota / teto : 0, plano: calcula || !teto ? null : planoGen({...Q, linhas: todas}, nota, cp ? 50 : .05, W, firme)};
  });
  /* outro preset guardado que já rende mais que o em uso */
  const total = i => soma(daqui.map(b => quadro(b, i).nota)), outros = J ? [0, 1, 2, 3, 4].filter(i => i != J.ativo - 1 && daqui.some(b => (b.presets[i] || []).length)).map(i => ({i, nota: total(i) - total(J.ativo - 1)})).sort((a, b) => b.nota - a.nota) : [];
  const ordem = quadros.filter(Q => Q.plano && !Q.plano.parar).sort((a, b) => b.plano.taxa - a.plano.taxa);
  return contaGen.E[foco] = {J, foco, W, cp, nota, calcula, quadros, ordem, outro: outros[0] && outros[0].nota > (cp ? 100 : .1) ? outros[0] : null, dano: soma(quadros.map(Q => Q.dano)), somaCp: soma(quadros.map(Q => Q.cp)), teto: soma(quadros.map(Q => Q.teto))};
}
const vagasTxt = l => l.length == 1 ? `a vaga ${l[0]}` : `as vagas ${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}`;
const vezesTxt = v => { const n = Math.max(1, Math.round(v)); return `${n} sorteio${n > 1 ? 's' : ''}` };
const kinaTxt = v => v >= 1e6 ? `${num(Math.round(v / 1e5) / 10)} mi de Kina` : `${num(Math.round(v / 1e3))} mil Kina`;
const chanceTxt = p => p > 0 && p < .001 ? 'menos de 0,1%' : `${(100 * p).toLocaleString('pt-BR', {maximumFractionDigits: p < .1 ? 1 : 0})}%`;
const deGen = x => `${x.n}${x.qualquer ? '' : ` ${valorGen(x.n, x.de)} ou mais`}`;
/* missão: só o quadro que mais rende por cristal */
function missoesGen(add) {
  const E = estadoGen(), Q = E.ordem[0]; if (!Q) return; const p = Q.plano;
  add('gen:' + Q.k, {k: 'gen', nome: 'Genus Insight', sub: `Tipo ${Q.n}`}, 'Sortear', p.trava.length ? [[`${Q.n}, travando ${vagasTxt(p.trava)}`]] : [[Q.n]], p.espera.slice(0, 2).map(x => [deGen(x)]), {info: `em média ${vezesTxt(p.vezes)}, ${num(Math.round(p.cristais))} cristais`, ganho: PESO_PCT * Math.max(.02, p.dano), facil: 100 * Math.min(1, 200 / p.cristais), chance: 100 * p.p, cp: faixaCp() && E.foco != 'dano' ? {v: p.cp, min: false, fora: [], det: 'média do que o tipo ganha quando sai uma dessas linhas'} : null});
}

/* ---------- desenhos ---------- */
/* os símbolos dos cinco tipos, na mesma ideia dos medalhões do jogo; metade desenhada, a outra é o espelho */
const espelho = d => `<path d="${d}"/><path d="${d}" transform="scale(-1 1)"/>`;
const SIMBOLO_GEN = {
  2: espelho('M0-15 8-23 31-37 28-15C35 1 31 19 15 31L0 42ZM14-10A9 9 0 1 0 14 8 9 9 0 1 0 14-10ZM14-5A4 4 0 1 1 14 3 4 4 0 1 1 14-5ZM0 9 0 26 7 15Z'),
  3: espelho('M0-9 11-19 17-42 30-21 41-5 32 4 36 17 23 19 12 35 6 42 0 44ZM8 4 19 5 25-6ZM0 29 7 25 4 34 0 37Z'),
  4: `<g fill="none" stroke-width="4" stroke-linecap="round"><path d="M0 26V-32M0 8C-9-1-19-2-29-10M0 8C9-1 19-2 29-10M0-8C-7-13-13-18-18-28M0-8C7-13 13-18 18-28"/><path d="M-1 24C-3 32-11 34-22 39M1 24C3 32 11 34 22 39M0 26V40" stroke-width="3.500"/></g>` + [[0, -37, 7], [-19, -32, 7], [19, -32, 7], [-32, -14, 7.5], [32, -14, 7.5], [-15, -15, 5], [15, -15, 5], [-22, 2, 5], [22, 2, 5]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join(''),
  5: [0, 1, 2, 3, 4, 5, 6, 7].map(i => `<path d="${i % 2 ? 'M-6-24 0-36 6-24Z' : 'M-8-23 0-45 8-23Z'}" transform="rotate(${45 * i})"/>`).join('') + '<circle r="20" fill="none" stroke-width="4.500"/><path d="M-9 7A11.500 11.500 0 1 1 5 11 7 7 0 1 0-3-5" fill="none" stroke-width="4.500" stroke-linecap="round"/>',
  6: [0, 1, 2, 3, 4, 5, 6, 7].map(i => `<path d="${i % 2 ? 'M0-9C7-18 7-25 0-33-7-25-7-18 0-9Z' : 'M0-8C10-20 10-31 0-45-10-31-10-20 0-8Z'}" transform="rotate(${45 * i})"/>`).join('') + '<circle r="4.500"/>'};
const GIRO_GEN = Array.from({length: 9}, (_, i) => { const a = (-15 - 30 * i) * Math.PI / 180; return [Math.sin(a), -Math.cos(a)] }); // a vaga 1 fica no alto e as outras descem pela esquerda, como no jogo
const ICO_GEN = [[/Critical Hit Resist/, 'critical-hit-resist'], [/Critical Hit/, 'critical-hit'], [/Critical Damage Boost/, 'critical-damage-boost'], [/Critical Damage Tol/, 'critical-damage-tolerance'], [/Weapon Damage Boost/, 'weapon-damage-boost'], [/Weapon Damage Tol/, 'weapon-damage-tolerance'], [/^Boss Attack/, 'boss-attack'], [/^Boss Defense/, 'boss-defense'], [/Damage Bo/, 'damage-boost'], [/Damage Tol/, 'damage-tolerance'], [/Defense/, 'defense'], [/Accuracy/, 'accuracy'], [/Evasion/, 'evasion'], [/^HP inc/, 'hp-increase'], [/^HP/, 'hp'], [/^MP/, 'mp'], [/Block/, 'block'], [/Restoration Pen/, 'restoration-penetration'], [/Penetration/, 'endurance-penetration'], [/Endurance/, 'endurance'], [/Restoration/, 'restoration'], [/Effect Chance/, 'status-effect-chance'], [/Effect Resist/, 'status-effect-resist'], [/Multi-Hit Resist/, 'multi-hit-resist'], [/Multi-Hit|Double Chance/, 'multi-hit-chance'], [/Attack/, 'attack']];
const icoGen = n => `<img class="at-ico" src="atributos/${(ICO_GEN.find(x => x[0].test(n)) || [0, 'outro'])[1]}.webp" alt="">`;
const corGen = x => `g-${COR_GEN[x.g] || 'vazia'}`;
/* o medalhão pequeno de um tipo, com um ponto da cor de cada linha */
const medalhaGen = Q => `<svg class="medalha" viewBox="-50 -50 100 100" aria-hidden="true"><circle class="gen-prato" r="47"/><g class="gen-simbolo" transform="translate(3 1) scale(.52)">${SIMBOLO_GEN[Q.k]}</g>${Q.linhas.map(x => `<circle class="gen-ponto ${corGen(x)}" cx="${(37 * GIRO_GEN[x.vaga - 1][0]).toFixed(1)}" cy="${(37 * GIRO_GEN[x.vaga - 1][1]).toFixed(1)}" r="4.600"/>`).join('')}</svg>`;
const CADEADO = '<svg class="cadeado" viewBox="0 0 24 24" role="img" aria-label="travar"><path d="M6 10.500h12v9H6zM8.500 10.500V7.500a3.500 3.500 0 0 1 7 0v3"/></svg>';

/* ---------- tela ---------- */
/* o ganho de um plano: a medida da meta vem primeiro, e a outra aparece sempre que mudar */
const rendeGen = (p, E) => { const c = arredonda(p.cp), selo = faixaCp() ? `<span class="cp-selo ${c < 0 ? 'falta' : 'bom'}" title="${esc('Estimativa: pode errar uns 30%. Linhas sem CP medido contam como a mais parecida.')}">${c ? textoCp(c) : 'mesmo CP'}</span>` : '', d = E.W ? danoTxt(p.dano) : ''; return (E.cp ? [selo, d] : [d, selo]).filter(Boolean).join(' ') };
const danoCurto = v => `+${v.toLocaleString('pt-BR', {maximumFractionDigits: v < .1 ? 2 : 1})}% de dano`;
/* o que a linha faz pelo dano e pelo CP, sempre os dois */
function efeitoGen(n, v, E) {
  const c = contraGen(n, v, E.W), d = danoGen(n, v, E.W), cp = cpGen(n, v), l = [];
  if (E.W) l.push(c ? [c.dano >= .02 ? `${danoCurto(c.dano)} só contra ${c.quem}` : `só contra ${c.quem}`, 0] : d >= .02 ? [danoCurto(d), 1] : [n == 'Critical Hit' ? 'crítico já no teto' : SEM_MEDIDA_GEN.test(n) ? 'dano sem medida' : DEFESA_GEN.test(n) ? 'defesa' : /Accuracy/.test(n) ? 'acerto' : 'não muda o dano', 0]);
  if (faixaCp()) l.push(cp >= 5 ? [textoCp(Math.round(cp / 10) * 10), 1] : semCpGen(n) ? ['CP não medido', 0] : ['não muda o CP', 0]);
  return l.map(([t, bom]) => `<span class="${bom ? 'bom' : ''}">${esc(t)}</span>`).join('');
}
/* as linhas de uma vaga que sobem o que a pessoa quer, com a chance de cada uma sair num sorteio no nível de hoje: em qualquer cor e na mais forte */
function melhoresGen(Q, vaga, E) {
  const l = GENUS.listas[Q.q.v[vaga - 1]], chance = GENUS.chance[Q.nivel - 1], tudo = [0, 0, 0, 0, 0, 0]; for (const x of l) tudo[x[0]] += x[4];
  return [...new Set(l.map(x => x[1]))].map(n => l.filter(x => x[1] == n).reduce((a, b) => a[3] >= b[3] ? a : b)).map(x => ({n: x[1], v: x[3], nota: E.nota(x[1], x[3]), g: x[0], alta: chance[x[0] - 1] / 100 * x[4] / tudo[x[0]], sai: soma(l.filter(y => y[1] == x[1]).map(y => chance[y[0] - 1] / 100 * y[4] / tudo[y[0]]))})).filter(x => x.nota >= (E.cp ? 10 : .02)).sort((a, b) => b.nota - a.nota);
}
const botaoTipo = (Q, E, melhor) => bt('genSel', Q.k, `${medalhaGen(Q)}<span><b>${Q.n}</b>${!E.J ? '' : `<small>${Q.nivel < 10 ? `nível ${Q.nivel}` : E.calcula || !Q.teto ? '' : `${Math.round(100 * Q.parte)}% do máximo`}</small>`}${melhor ? '<small class="comece">comece aqui</small>' : ''}</span>`, `gen-tipo ${Q.k == genSel ? 'sel' : ''}`, `id="gen-t${Q.k}" aria-pressed="${Q.k == genSel}" title="${E.calcula || !Q.teto || !E.J ? Q.n : `As linhas de ${Q.n} dão ${Math.round(100 * Q.parte)}% do que dariam as melhores possíveis`}"`);
function rodaGen(Q, vaga) {
  const trava = Q.plano && !Q.plano.parar ? Q.plano.trava : [], runa = i => { const x = Q.linhas.find(y => y.vaga == i + 1), [a, b] = GIRO_GEN[i]; return bt('genVaga', i + 1, x ? x.n ? icoGen(x.n) : `<b>${i + 1}</b>` : CADEADO, `gen-runa ${x ? corGen(x) : 'fechada'} ${i + 1 == vaga ? 'sel' : ''} ${trava.includes(i + 1) ? 'trava' : ''}`, `id="gen-r${i + 1}" style="left:${(50 + 40 * a).toFixed(2)}%;top:${(50 + 40 * b).toFixed(2)}%" aria-pressed="${i + 1 == vaga}" title="${esc(`Vaga ${i + 1}, ${VAGA_GEN[i].toLowerCase()}${!x ? `: abre no nível ${i + 1}` : x.n ? `: ${x.n} ${valorGen(x.n, x.v)}, ${GRAU_GEN[x.g]}` : ''}`)}"`) };
  const arco = (r, de, ate) => { const p = g => [200 + r * Math.sin(g * Math.PI / 180), 200 - r * Math.cos(g * Math.PI / 180)].map(x => x.toFixed(1)).join(' '); return `M${p(de)}A${r} ${r} 0 1 0 ${p(ate)}` };
  return `<div class="gen-roda"><svg viewBox="0 0 400 400" aria-hidden="true"><defs><linearGradient id="prata" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eef2f8"/><stop offset=".45" stop-color="#8f9aab"/><stop offset="1" stop-color="#d3dae4"/></linearGradient><radialGradient id="placa" cx=".5" cy=".38" r=".7"><stop offset="0" stop-color="#2f6b64"/><stop offset="1" stop-color="#0c2326"/></radialGradient></defs>
    <path d="${arco(160, -2, -268)}" fill="none" stroke="#5d6777" stroke-width="13"/><path d="${arco(160, -2, -268)}" fill="none" stroke="#141a24" stroke-width="8.500"/><path d="${arco(160, -2, -268)}" fill="none" stroke="#8f9aab" stroke-width="8.500" stroke-dasharray="1.500 9"/>
    ${GIRO_GEN.map(([a, b], i) => `<path d="M0-11 4.500 0 0 11-4.500 0Z" fill="#141a24" stroke="url(#prata)" stroke-width="1.600" transform="translate(${(200 + 192 * a).toFixed(1)} ${(200 + 192 * b).toFixed(1)}) rotate(${-15 - 30 * i}) scale(.72)"/>`).join('')}
    <circle cx="200" cy="200" r="126" fill="#0b1018" stroke="url(#prata)" stroke-width="7"/><circle cx="200" cy="200" r="113" fill="url(#placa)" stroke="url(#prata)" stroke-width="2.500"/><circle cx="200" cy="200" r="104" fill="none" stroke="#b9c3d1" stroke-width="5" stroke-dasharray="1 6.500" stroke-linecap="round"/><circle cx="200" cy="200" r="96" fill="none" stroke="#b9c3d180" stroke-width="1.200"/>
    <g class="gen-simbolo" transform="translate(200 200) scale(1.750)">${SIMBOLO_GEN[Q.k]}</g></svg>${GIRO_GEN.map((_, i) => runa(i)).join('')}</div>`;
}
/* a janela: os tipos, a roda com as nove vagas e, do lado, o que a pessoa tem e o melhor de cada vaga */
function janelaGen(E, vista) {
  const Q = vista.find(x => x.k == genSel) || vista[0], melhores = Array.from({length: 9}, (_, i) => melhoresGen(Q, i + 1, E)), sai = melhores.map(l => soma(l.map(x => x.sai))), falta = i => { const x = Q.linhas.find(y => y.vaga == i + 1); return !x || !melhores[i].length ? -1 : melhores[i][0].nota - (x.nota || 0) };
  const vaga = genVaga || 1 + melhores.map((_, i) => falta(i)).reduce((m, x, i, l) => x > l[m] ? i : m, 0), trava = Q.plano && !Q.plano.parar ? Q.plano.trava : [], lista = melhores[vaga - 1].slice(0, 6), temos = Q.linhas.find(x => x.vaga == vaga), diz = E.cp ? 'o CP' : 'o dano', p = Q.plano;
  const linha = i => { const x = Q.linhas.find(y => y.vaga == i + 1), m = melhores[i][0], igual = x && m && x.n == m.n;
    return bt('genVaga', i + 1, `<em>${i + 1}</em>${!E.J ? '' : x && x.n ? `<span class="gen-tenho ${corGen(x)}">${icoGen(x.n)}<span><b>${esc(x.n)} ${valorGen(x.n, x.v)}</b><small>${efeitoGen(x.n, x.v, E)}</small></span>${trava.includes(i + 1) ? CADEADO : ''}<i style="width:${x.topo ? Math.min(100, 100 * x.v / x.topo) : 0}%"></i></span>` : `<span class="gen-tenho"><span><small>${!x ? `abre no nível ${i + 1}` : x.g ? `atributo que o site não conhece (código ${x.id})` : 'vazia'}</small></span></span>`}<span class="gen-melhor">${m ? `${icoGen(m.n)}<span><b>${igual ? 'A mesma, até ' + valorGen(m.n, m.v) : `${esc(m.n)} ${valorGen(m.n, m.v)}`}</b><small>${efeitoGen(m.n, m.v, E)}</small></span>` : `<span><small>nenhuma linha aqui muda ${diz}</small></span>`}</span><span class="gen-ch">${m ? chanceTxt(sai[i]) : ''}</span>`, `gen-linha ${i + 1 == vaga ? 'sel' : ''}`, `id="gen-l${i + 1}" aria-pressed="${i + 1 == vaga}"`) };
  const melhora = temos && E.J ? saiGen(dadoGen(GENUS.listas[Q.q.v[vaga - 1]], GENUS.chance[Q.nivel - 1], E.nota), Math.max(0, temos.guarda) + 1e-9).p : 0;
  const passo = !E.J || E.calcula || !Q.teto ? '' : !p ? E.foco == 'danocp' ? 'Todo jeito de subir o dano aqui baixa o Combat Power. Não mexa.' : Q.nivel < 10 ? `No nível ${Q.nivel}, nenhum sorteio melhora o que você tem. Suba o nível antes.` : 'Nenhum sorteio melhora o que você tem. Não mexa.' : p.parar ? 'Já está tão bom que não vale sortear de novo. Não mexa.' : `<b>${p.trava.length ? `Trave ${vagasTxt(p.trava)}` : 'Não trave nada'}.</b> Cada sorteio custa ${num(p.cada)} cristais e tem <b>${chanceTxt(p.p)}</b> de chance de trazer uma linha que vale parar.`;
  return `<div class="gen-janela"><div class="gen-tipos">${vista.map(x => botaoTipo(x, E, E.ordem[0] && E.ordem[0].k == x.k)).join('')}</div>
    <div class="gen-meio">${rodaGen(Q, vaga)}<div class="gen-vaga-det"><h4>As melhores na vaga ${vaga} ${`<small>${VAGA_GEN[vaga - 1].toLowerCase()}</small>`}</h4>${lista.length ? `<p class="nota">${E.J && Q.nivel < 10 ? `No nível ${Q.nivel}, cada` : 'Cada'} sorteio tem <b>${chanceTxt(sai[vaga - 1])}</b> de chance de trazer aqui uma linha que sobe ${diz}${E.J ? `, e <b>${chanceTxt(melhora)}</b> de vir melhor que a sua` : ''}.</p><ol>${lista.map(x => `<li class="${temos && temos.n == x.n ? 'eh' : ''}">${icoGen(x.n)}<span><b>${esc(x.n)} até ${valorGen(x.n, x.v)}</b><small>${efeitoGen(x.n, x.v, E)}</small></span><small class="gen-ch" title="Chance por sorteio: em qualquer cor e, embaixo, só na cor que chega ao valor mais alto"><b>${chanceTxt(x.sai)}</b>${GRAU_GEN[x.g]} ${chanceTxt(x.alta)}</small></li>`).join('')}</ol>` : `<p class="nota">Nada aqui muda ${diz}. Não gaste trava nesta vaga por isso.</p>`}</div></div>
    <div class="gen-lado"><div class="gen-cab"><h3>${Q.n} Insight</h3>${E.J ? `<small>nível ${Q.nivel}${Q.nivel > 9 ? ', o máximo' : ''}</small>` : ''}</div>
      ${E.J && !E.calcula ? `<p class="gen-soma">As suas nove linhas dão ${[E.W ? `<b class="bom">${danoCurto(Q.dano)}</b>` : '', faixaCp() ? `<b class="bom">${textoCp(arredonda(Q.cp))}</b> medido` : ''].filter(Boolean).join(' e ')}.</p>` : ''}
      <div class="gen-topo ${E.J ? '' : 'so'}"><span></span>${E.J ? '<span>O que você tem</span>' : ''}<span>A melhor ${E.cp ? 'para o Combat Power' : 'para o dano'}, no máximo</span><span class="gen-ch" title="Chance, por sorteio, de sair nessa vaga alguma linha que sobe ${diz}, em qualquer cor">Chance</span></div><div class="gen-linhas ${E.J ? '' : 'so'}">${GIRO_GEN.map((_, i) => linha(i)).join('')}</div>${passo ? `<p class="gen-passo">${passo}</p>` : ''}</div></div>`;
}
const vagaGen = l => `<em class="gen-n">${l.join(' ')}</em>`;
function linhaPlano(Q, i, E) {
  const p = Q.plano, trava = p.trava.map(v => Q.linhas.find(x => x.vaga == v)), solto = E.foco == 'dano' ? [] : [...new Set(Q.linhas.filter(x => p.solta.includes(x.vaga) && semCpGen(x.n)).map(x => x.n))], mais = p.espera.length - 5;
  return `<li>${bt('genSel', Q.k, `<em class="ordem-n">${i + 1}</em>${medalhaGen(Q)}<b>${Q.n}</b>`, 'gen-quem', `id="gen-q${Q.k}" aria-label="Ver ${Q.n} na janela"`)}<div class="gen-faz">
      <p><span>${CADEADO} Trave</span><span class="chips">${trava.length ? trava.map(x => `<span class="at">${vagaGen([x.vaga])}${icoGen(x.n)}${esc(x.n)} ${valorGen(x.n, x.v)}</span>`).join('') : 'nada'}</span></p>
      <p><span>Pare quando sair</span><span class="chips">${p.espera.slice(0, 5).map(x => `<span class="at">${vagaGen(x.vagas)}${icoGen(x.n)}${esc(deGen(x))}<small>${chanceTxt(1 - x.nao)}</small></span>`).join('')}${mais > 0 ? `<span title="${esc(p.espera.slice(5).map(deGen).join(', '))}">e mais ${mais}</span>` : ''}</span></p>${solto.length ? `<small class="onde">Você solta linhas sem CP medido: ${esc(solto.join(', '))}. ${solto.some(parecidaGen) ? 'A conta já desconta o que elas devem dar.' : 'O ganho pode ser um pouco menor.'}</small>` : ''}</div>
    <div class="busca-da"><span>${rendeGen(p, E)}</span><small><b>${chanceTxt(p.p)}</b> de chance por sorteio de ${num(p.cada)} cristais</small><small>em média ${vezesTxt(p.vezes)}:</small><small><img class="cristal" src="${OFICIAL}Icon_Item_Soulcrystal_${CRISTAL_GEN[Q.k]}.png" alt="" onerror="this.remove()">${num(Math.round(p.cristais / 10) * 10 || p.cada)} cristais de ${Q.n} e ${kinaTxt(p.kina)}</small></div></li>`;
}
const CRISTAL_GEN = {2: 'Intellect', 3: 'Feral', 4: 'Nature', 5: 'Trans', 6: 'Special'};
const custosGen = () => `<div class="gen-tabelas"><div><h4>Quanto custa um sorteio com as nove vagas abertas</h4><table><tr><th>Travas</th><th>Cristais</th><th>Kina</th></tr>${GENUS.custo.map((_, k) => `<tr><td>${k || 'nenhuma'}</td><td>${num(cristaisGen(9 - k, k))}</td><td>${num(kinaGen(9 - k, k))}</td></tr>`).join('')}</table></div>
  <div><h4>Chance de cada cor, por nível do tipo</h4><table><tr><th>Nível</th>${GRAU_GEN.slice(1).map((g, i) => `<th><span class="nome-tit g-${COR_GEN[i + 1]}">${g}</span></th>`).join('')}</tr>${GENUS.chance.map((l, i) => `<tr><td>${i + 1}</td>${l.map(x => `<td>${x ? num(x) + '%' : '—'}</td>`).join('')}</tr>`).join('')}</table></div></div>`;
function telaGenus() {
  if (!GENUS.quadros.length) return painel('Genus Insight', '<p>A lista do Genus Insight não abriu. Feche a janela preta e abra o programa de novo.</p>');
  const E = estadoGen(focoGen()), o = E.cp ? 'o Combat Power' : E.foco == 'danocp' ? 'o dano sem baixar o Combat Power,' : 'o dano', baixo = E.quadros.filter(Q => Q.nivel < 10), pronto = E.quadros.filter(Q => Q.plano && Q.plano.parar), preso = E.calcula ? [] : E.quadros.filter(Q => Q.teto && !Q.plano);
  const vista = E.quadros.length ? E.quadros : GENUS.quadros.map(q => ({q, k: q.k, n: q.n, nivel: 10, linhas: Array.from({length: 9}, (_, i) => ({vaga: i + 1, g: 0, n: ''})), plano: null})); if (!vista.some(Q => Q.k == genSel)) { genSel = (E.ordem[0] || vista[0]).k; genVaga = 0 }
  const semCp = [...new Set(GENUS.listas.flatMap(l => l.map(x => x[1])).filter(semCpGen))].sort();
  const hoje = !E.J ? '<p class="nota">O Aion2Dps lê as suas linhas quando você entra no jogo, e o site oficial não mostra. Sem ele, veja aqui o que procurar em cada vaga.</p>' : E.calcula ? '<p class="nota" role="status">Calculando quanto cada linha muda no dano…</p>' : `<p>Os cinco tipos juntos dão ${[E.W ? `<b class="bom">${danoCurto(E.dano)}</b>` : '', faixaCp() ? `<b class="bom">${textoCp(arredonda(E.somaCp))}</b> medido` : ''].filter(Boolean).join(' e ')}. Este é o preset ${E.J.ativo}, o que você usa agora.</p>`;
  const troca = E.W && faixaCp() ? `<div class="troca" role="group" aria-label="Mostrar o melhor para">${[['dano', 'Pelo dano'], ['cp', 'Pelo Combat Power']].map(([k, t]) => bt('genModo', k, t, k == 'cp' == E.cp ? 'sel' : '', `id="gen-m-${k}" aria-pressed="${k == 'cp' == E.cp}"`)).join('')}</div>` : '';
  const comecar = E.J && !E.calcula ? `<section class="painel"><div class="titulo"><div><h2>Por onde começar</h2><small>do que mais sobe ${o} por cristal para o que menos sobe</small></div></div>
    ${E.ordem.length ? `<ol class="busca-tit gen-plano">${E.ordem.map((Q, i) => linhaPlano(Q, i, E)).join('')}</ol><p class="nota">O número amarelo é a vaga, e a porcentagem é a chance de a linha sair num sorteio. Cada sorteio troca de uma vez tudo o que não está travado, então confira as travas antes. Quando conseguir, entre no jogo de novo: o Aion2Dps lê as linhas novas e o plano muda.</p>` : ''}
    ${pronto.length ? `<p class="bom">${pronto.map(Q => Q.n).join(', ')}: ${pronto.length > 1 ? 'já estão tão bons' : 'já está tão bom'} que um sorteio melhor levaria mais de ${DEMAIS_GEN} tentativas. Não mexa.</p>` : ''}${preso.length ? `<p class="nota">${preso.map(Q => Q.n).join(', ')}: ${E.foco == 'danocp' ? 'todo jeito de subir o dano aqui baixa o Combat Power. Não mexa' : 'nenhum sorteio melhora o que você tem'}.</p>` : ''}
    ${baixo.length ? `<p class="nota">${baixo.map(Q => `${Q.n} está no nível ${Q.nivel}`).join(', ')}. Leve ao 10 antes de gastar com trava: as linhas Heroic só saem do nível 9 em diante. Pet novo dá 500 de EXP e cada nível de pet, 250.</p>` : ''}</section>` : '';
  return `<section class="painel genus"><div class="titulo"><div><h2>Genus Insight</h2><small>Os seus pets abrem cinco tipos, cada um com nove linhas sorteadas. Clique num tipo ou numa vaga.</small></div>${troca}</div>${hoje}${janelaGen(E, vista)}
    ${E.outro ? `<p class="bom">O seu preset ${E.outro.i + 1} rende mais para a sua meta que o que está em uso. Troque na janela de pets do jogo.</p>` : ''}</section>${comecar}
    <section class="painel"><div class="titulo"><div><h2>Custo, chance e o que ficou de fora</h2></div></div>${E.W ? `<p class="nota">Accuracy quase não muda o dano: em 148 mil golpes gravados contra chefes, só 0,3% foram bloqueados. Endurance Penetration e Power Shard ficam fora da conta de dano, porque ninguém mediu o efeito.${E.W.campo.costasCrit ? ' Back Attack Critical Hit vale mesmo com o crítico no teto de 50%; o quanto é estimado pelas lutas gravadas.' : ''}</p>` : ''}
    ${faixaCp() ? `<p class="nota">Combat Power: sobem com valor medido as linhas que mostram um número. Estas podem subir também, mas ninguém mediu quanto: ${esc(semCp.join(', '))}.</p>` : ''}
    <details><summary>Quanto custa e qual a chance</summary>${custosGen()}</details>
    <details class="nota"><summary>De onde vêm os dados</summary><p>${esc(GENUS.fonte)}</p>${GENUS.links.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join(' · ')}</details></section>`;
}
const ACOES_GEN = {genSel: v => { genSel = +v; genVaga = 0; const j = document.querySelector('.gen-janela'); if (j && j.getBoundingClientRect().bottom < 200) j.scrollIntoView({block: 'start'}) }, genVaga: v => { genVaga = +v }, genModo: v => { genModo = focoCp() + ':' + v }};
