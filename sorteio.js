'use strict';
/* ---------- soul bind: por qual linha começar ---------- */
/* Sintonizar troca uma linha por outra sorteada e gasta uma peça amarela por tentativa. A linha antiga some na primeira, então se continua até sair uma que valha.
   Cada linha conta pelo máximo que chega no nível da peça (SORTEIO.soul_max), a que sai e a que entra. A ordem é o que cada peça amarela rende: a chance vezes o ganho */
/* o foco é um só para o site: nome, o que ele quer dizer nas trocas de linha e nas outras páginas */
const FOCOS = {dano: ['Dano', 'todas as trocas, pelo dano que cada peça amarela rende', 'o que mais aumenta o dano vem primeiro'], danocp: ['Dano sem perder CP', 'só as trocas que sobem o dano e não baixam o Combat Power', 'o que aumenta o dano, sem nada que baixe o Combat Power'], cp: ['Combat Power', 'as trocas que mais sobem o Combat Power, mesmo quando o dano cai', 'só o que sobe o Combat Power, mesmo que o dano caia']};
const focoSoul = () => { const f = ler('focoSoul', 'dano'); return FOCOS[f] ? f : 'dano' };
let todasTrocas = false;

/* quanto cada linha rende: o campo da calculadora de dano que ela aumenta, e quanto por ponto. Accuracy, Front Attack, HP e defesas não mexem no dano dela */
const LINHA_DANO = {Attack: ['flat', 1], 'Attack increase': ['atk', 1], 'Critical Hit': ['crit', 1], 'Critical Damage Boost': ['cdb', 1], 'Damage Boost': ['db', 1], 'Weapon Damage Boost': ['arma', 1], 'Combat Speed': ['vel', 1], 'Multi-Hit Chance': ['multi', 1],
  'Double Chance': ['dobro', 1], 'Perfect Chance': ['perf', 1], 'Back Attack': ['costasAtk', 1], 'Critical Attack': ['costasAtk', .55], Might: ['atk', .1], Precision: ['critP', .1]}; // Critical Attack só soma nos golpes críticos, pouco mais da metade deles
const PASSO_CRIT = 100, PASSO_PESO = {flat: 90, atk: 6, crit: 150, critP: 9, cdb: 24, db: 12, arma: 18, vel: 18, multi: 18, dobro: 9, perf: 12, costasAtk: 180, pveAtk: 180, pve: 12, boss: 12, costas: 12, recarga: 6, pen: 300, costasCrit: 240}; // o tamanho do teste, perto de três linhas: um passo pequeno some no arredondamento
/* as outras classes também batem de frente, e nelas o Critical Attack é medido pelo PvE Attack, que vale em todos os golpes: ele só soma na metade que é crítica */
const LINHA_GERAL = {...LINHA_DANO, 'Front Attack': ['frenteAtk', 1], 'Critical Attack': ['pveAtk', .5]}, linhaDano = n => (temDps() ? LINHA_DANO : LINHA_GERAL)[n];
const INCERTAS = ['Combat Speed', 'Illusion [Kaisinel]']; // velocidade e recarga são o que a estimativa geral mede pior: se os melhores usam, ela não manda tirar
const DEGRAUS = [8, 12, 16, 20]; // o nível em que a skill ganha uma vaga ou uma opção: a linha que segura esse nível não sai
const numero = v => parseFloat(String(v).replace(/[^\d.]/g, '')) || 0;
const doDeus = n => (/^(\w+) \[/.exec(n) || [])[1];

/* % de dano por ponto de cada campo e por nível de skill, pela calculadora; feito aos poucos para não travar a página */
let pesosSoul = {k: '', pronto: false};
function pedirPesosSoul() {
  const m = montagem(), teclas = teclasDe(), espec = especs(), k = JSON.stringify([m, teclas, espec]); if (pesosSoul.k == k) return pesosSoul;
  const P = pesosSoul = {k, pronto: false, campo: {}, mais: {}, menos: {}}, medir = porLotes(m, teclas, 'chefe', espec), nasPecas = [...new Set(D.itens.filter(c => c.slot < 40).flatMap(c => c.skills.map(s => s.n)))];
  const fila = [...Object.entries(PASSO_PESO).flatMap(([c, v]) => medir({f: {[c]: m.f[c] + v}}, g => { P.campo[c] = g / v })), ...medir({f: {crit: m.f.crit - PASSO_CRIT}}, g => { P.critMenos = Math.min(0, g) }),
    ...(SORTEIO.skills[classe()] || []).filter(n => m.nivel[n] > 0 && m.nivel[n] < MAX_NIVEL).flatMap(n => medir({nivel: {[n]: m.nivel[n] + 1}}, g => { P.mais[n] = Math.max(0, g) })),
    ...nasPecas.filter(n => m.nivel[n] > 1).flatMap(n => medir({nivel: {[n]: m.nivel[n] - 1}}, g => { P.menos[n] = Math.min(0, g) }))];
  const passo = () => { if (pesosSoul != P) return; const t0 = performance.now(); while (fila.length && performance.now() - t0 < 40) fila.shift()(); if (fila.length) return setTimeout(passo, 25); P.pronto = true; desenhar() };
  setTimeout(passo, 60); return P;
}
/* o máximo da linha no nível da peça; sem esse nível na lista, vale o de baixo */
function tetoLinha(c, n) {
  const t = (SORTEIO.soul_max || {})[c.slot], i = t ? SORTEIO.soul_niveis.filter(l => l <= Math.max(c.nivel || 0, SORTEIO.soul_niveis[0])).length - 1 : -1; return i >= 0 && t[n] ? t[n][i] : 0;
}
const comUnidade = (n, v) => num(v) + ((SORTEIO.soul_pct || []).includes(n) ? '%' : '');
/* quanto a linha soma ao Combat Power: o valor dela vezes o peso de cada ponto */
const cpLinha = (n, v) => (pesoCp(n) || 0) * v;
const cpSkillLinha = (n, q = 1) => faixaCp() ? Math.sign(q) * cpSeMudar({[n]: q}) : 0; // com q negativo, o que se perde ao tirar a linha

/* quanto a linha soma ao dano, em %, com os pesos já medidos */
function danoLinha(n, v, W) {
  const d = linhaDano(n), g = doDeus(n); return d ? W.campo[d[0]] * d[1] * v : g ? (pesoDeus()[g] || 0) * v : 0;
}
const pesosProntos = () => { const P = semComparar() ? null : temDps() ? pedirPesosSoul() : danoGeral(); return P && P.pronto ? P : null };

/* todas as trocas de uma peça, da que mais rende por tentativa para a que menos rende */
function trocasDaPeca(c, foco, W) {
  const t = SORTEIO.soul_chance[c.slot], R = referencia(c.slot); if (!t || c.slot > 40 || !c.sub.length || trocarPeca(c)) return [];
  const S = SORTEIO.skills_soul, ativa = S.ativas.includes(c.slot), lista = (SORTEIO.skills[classe()] || []).slice(...(ativa ? [0, 12] : [12])), sai = Object.values(t).reduce((a, b) => a + b, 0) < 99.5, porSkill = sai ? S.chance_total / lista.length : 0;
  const tem = c.sub.map(x => x[0]), minhasSk = c.skills.map(s => s.n), livre = 100 - soma(tem.map(n => t[n] || 0)) - porSkill * minhasSk.length, usam = n => uso(R && R.sub, n);
  const deLinha = (n, v) => ({n, v, dano: W ? danoLinha(n, v, W) : usam(n), cp: cpLinha(n, v), usam: usam(n)});
  const podem = [...Object.keys(t).filter(n => !tem.includes(n)).map(n => ({...deLinha(n, tetoLinha(c, n)), p: 100 * t[n] / livre})), ...(porSkill ? lista.filter(n => !minhasSk.includes(n)).map(n => ({n, skill: true, dano: W ? W.mais[n] || 0 : 0, cp: cpSkillLinha(n), p: 100 * porSkill / livre})) : [])];
  const minhas = [...c.sub.filter(x => !ehFixa(c, x[0]) && t[x[0]]).map(([n, v]) => ({...deLinha(n, Math.max(numero(v), tetoLinha(c, n))), hoje: v})),
    ...(W || foco == 'cp' ? c.skills.filter(s => (!W || W.menos[s.n] != null || W.sabe && !W.sabe.has(s.n) && mediana(s.n) < META_MINIMA) && !DEGRAUS.includes((sk(s.n) || {}).v) && !DPS.DEPENDE[s.n]).map(s => ({n: s.n, skill: true, dano: W ? -(W.menos[s.n] || 0) : 0, cp: cpSkillLinha(s.n, -s.v), hoje: '+' + s.v})) : [])]
    .filter(x => foco == 'cp' || x.skill || !W || !(geralDe() && INCERTAS.includes(x.n) && x.usam >= USO_BOM))
    .filter(x => foco == 'cp' || x.skill || !W || linhaDano(x.n) || doDeus(x.n) || x.usam < USO_BOM); // o que a calculadora não conhece e os melhores usam, fica
  return minhas.map(x => {
    const l = podem.map(y => ({...y, dDano: y.dano - x.dano, dCp: y.cp - x.cp})).map(y => ({...y, g: foco == 'cp' ? y.dCp : y.dDano})).filter(y => foco != 'danocp' || y.dCp >= 0);
    const topo = Math.max(0, ...l.map(y => y.g)), minimo = foco == 'cp' ? 50 : W ? .1 : USO_RUIM, aceita = l.filter(y => y.g >= Math.max(topo / 2, minimo) && (W || foco == 'cp' || y.usam >= USO_BOM)).sort((a, b) => b.g - a.g), p = soma(aceita.map(y => y.p));
    const media = k => p ? soma(aceita.map(y => y.p * y[k])) / p : 0; return {c, x, aceita, p, dDano: media('dDano'), dCp: media('dCp'), rende: soma(aceita.map(y => y.p * y.g)) / 100};
  }).filter(r => r.p > 0).sort((a, b) => b.rende - a.rende);
}

/* ---------- tela ---------- */
const sinalCp = v => { const x = arredonda(v); return `<span class="${x > 0 ? 'bom' : x < 0 ? 'falta' : ''}">${x ? textoCp(x) : 'mesmo CP'}</span>` };
const sinalDano = v => `<span class="${v >= .05 ? 'bom' : v <= -.05 ? 'falta' : ''}">≈ ${Math.abs(v) < .05 ? '0' : pct(v).replace('%', '')}% de dano</span>`;
const emN = (p, n) => { const x = 100 * (1 - (1 - p / 100) ** n); return x > 99 ? '99%' : Math.round(x) + '%' };
const chipLinha = (y, W) => `<span class="at entra" title="${esc(`${W ? 'dano ' + pct(y.dDano) + ' · ' : ''}CP ${y.dCp < 0 ? '−' : '+'}${num(Math.abs(arredonda(y.dCp)))} · sai em ${num(y.p)}% das tentativas${y.skill ? '' : ` · ${num(y.usam)}% dos melhores usam`}`)}">${esc(y.n)} <b>${y.skill ? '+1' : comUnidade(y.n, y.v)}</b></span>`;
function linhaTroca(r, i, foco, W) {
  const {c, x, aceita, p} = r, d = W ? sinalDano(r.dDano) : '', cp = sinalCp(r.dCp);
  return `<div class="troca-soul"><em class="ordem-n">${i + 1}</em><button type="button" class="de-peca" data-a="pecaVer" data-v="${c.slot}" title="Abrir a peça"><img src="${esc(c.img)}" alt=""><span>${esc(PECA[c.slot])}</span></button>
    <div class="sai-entra"><span class="at sai">${esc(x.n)} <b>${esc(String(x.hoje).replace('.', ','))}</b></span>${SETA}<span class="entram">${aceita.slice(0, 4).map(y => chipLinha(y, W)).join('')}${aceita.length > 4 ? `<span class="at" title="${esc(aceita.slice(4).map(y => y.n).join(', '))}">ou mais ${aceita.length - 4}</span>` : ''}</span></div>
    <div class="conta"><b>${foco == 'cp' || !d ? cp : d}</b><small>${foco == 'cp' ? d : d ? cp : ''}</small></div>
    <div class="conta" title="Em média, ${num(Math.max(1, Math.round(100 / p)))} peças amarelas até sair uma destas"><b>${num(p)}% por peça</b><small>com 10: ${emN(p, 10)} · 30: ${emN(p, 30)} · 50: ${emN(p, 50)}</small></div></div>`;
}
function telaTrocas() {
  if (semComparar() || !SORTEIO.soul_max) return '';
  const foco = focoSoul(), sim = temDano(), G = geralDe(), W = pesosProntos(), lutas = (medidor.r || {}).lutas || {};
  const l = sim && !W && foco != 'cp' ? null : D.itens.map(c => trocasDaPeca(c, foco, W)[0]).filter(Boolean).sort((a, b) => b.rende - a.rende), mostra = l && (todasTrocas ? l : l.slice(0, 6));
  return `<div class="painel" id="trocas"><div class="titulo"><div><h2>Por qual linha começar</h2><small>${sim || foco == 'cp' ? FOCOS[foco][1] : `as linhas que os melhores usam${foco == 'danocp' ? ', sem as trocas que baixam o Combat Power' : ', pela chance de cada uma sair'}`}</small></div></div>
    ${!l ? '<p class="nota">Fazendo a conta com o seu personagem… leva alguns segundos.</p>' : l.length ? mostra.map((r, i) => linhaTroca(r, i, foco, W)).join('') + (l.length > 6 ? `<p>${bt('trocasTodas', '', todasTrocas ? 'Mostrar só as 6 primeiras' : `Mostrar as ${l.length} peças`, 'mini fraco')}</p>` : '') : '<p class="bom">Nenhuma troca melhora o seu personagem com esta meta.</p>'}
    <details><summary>Como a conta é feita</summary><ul><li>Uma linha por peça: a que mais vale a pena tirar dela. Os números são a média das linhas que valem parar, as que dão pelo menos metade do melhor ganho.</li><li><b>Por peça:</b> cada tentativa gasta uma peça amarela. A linha antiga some na primeira, então continue até sair uma das listadas.</li><li>Todas as linhas contam no valor máximo do nível da peça, a sua e a nova. A linha que veio da pedra filosofal não entra no sorteio e fica.</li><li>${sim ? `<b>Dano:</b> ${G ? 'pela estimativa da Calculadora, feita com as lutas gravadas da classe' : 'pela Calculadora, no chefe, com a sua barra'}. Back Attack conta só nos golpes pelas costas, ${lutas.costas ? `que nas suas últimas lutas foram ${Math.round(100 * lutas.costas)}%` : `perto de ${G ? Math.round(100 * G.costas) : 87}% deles`}. Accuracy, HP e defesa ficam fora da conta.${G && G.pessoas < POUCA_GENTE ? ` <b>Estimativa fraca:</b> há poucas lutas gravadas de ${esc(classe())}.` : ''}` : '<b>Dano:</b> a calculadora ainda não conhece esta classe. A ordem é pelas linhas que os melhores usam.'}</li><li><b>CP:</b> ${esc(SORTEIO.fonte_cp || '')}</li></ul></details></div>`;
}
const ACOES_SOUL = {trocasTodas: () => { todasTrocas = !todasTrocas }, verTrocas: () => { document.getElementById('trocas').scrollIntoView({behavior: 'smooth'}); return false }};
