'use strict';
/* ---------- quanto cada passo soma no Combat Power ---------- */
/* CP = atributos que o passo dá × o peso medido de cada um (dados/cp.json). Só aparece para a classe e a faixa de CP em que os pesos foram medidos.
   Cada conta devolve {v, min}; min: há algo sem peso conhecido, e o ganho real é pelo menos esse. null: não dá para estimar */
let CP = {classes: {}, nomes: {}, pecas: {}}, NIVEIS = {};
const faixaCp = () => { const f = D && !coreano() && CP.classes[classe()]; return f && D.perfil.cp >= f.de && D.perfil.cp <= f.ate ? f : null };
const PONTOS_NIVEL = {Punishment: 6, Protection: 6}, PONTOS_COMUM = 5; // pontos de deus por nível de aprimoramento da carta, somando o bônus

function cpAtributos(a) {
  const f = faixaCp(); if (!f || !a) return null;
  let v = 0, min = false; for (const [k, x] of Object.entries(a)) if (k in f.atributos) v += f.atributos[k] * x; else if (k in PANTHEON.deuses) v += f.deus * x; else min = true;
  return {v, min};
}
const cpDeus = pontos => faixaCp() && {v: faixaCp().deus * pontos, min: false};
const pesoSkill = n => { const f = faixaCp(), s = sk(n); return f && s && f.skill[s.c] || null };
const cpSkill = (n, q = 1, tira = []) => { const l = [[n, q], ...tira.map(([d, k]) => [d, -k])]; return l.every(x => pesoSkill(x[0])) ? {v: soma(l.map(([s, k]) => pesoSkill(s) * k)), min: false} : null };

/* peça do personagem indo de um nível a outro; acima do máximo, os níveis são os da amplificação */
const chaveNivel = (c, de, ate) => [c.slot, c.id, de, ate].join(':');
const cpNivel = (c, de, ate) => cpAtributos(NIVEIS[chaveNivel(c, de, ate)]);
/* carta nova no lugar da atual. skills: {nome: nível}; o que faltar para os pontos de uma carta cheia conta como skill ativa, a que vale menos */
function cpCarta(c, skills, conj, mais, cheia) {
  const f = faixaCp(); if (!f) return null;
  const vale = n => pesoSkill(n) || f.skill.Active, resta = cheia ? Math.max(0, PONTOS_CARTA - soma(Object.values(skills))) : 0, pontos = (k, q) => (PONTOS_NIVEL[k] || PONTOS_COMUM) * q;
  return {v: soma(Object.entries(skills).map(([n, q]) => vale(n) * q)) + f.skill.Active * resta - soma(c.skills.map(s => vale(s.n) * s.v)) + f.deus * (pontos(conj, mais) - pontos(familia(c.nome), c.mais)), min: resta > 0};
}
const cpCartaMais = (c, q) => faixaCp() && {v: q * (faixaCp().skill.Active + faixaCp().deus * (PONTOS_NIVEL[familia(c.nome)] || PONTOS_COMUM)), min: true}; // cada nível dá 1 ponto de skill, que o jogo sorteia
/* troca por uma peça com atributos conhecidos, no nível máximo */
function cpTroca(c, nome) {
  const f = faixaCp(), nova = CP.pecas[nome]; if (!f || !nova) return null;
  const {deuses, ...a} = nova, n = v => parseFloat(String(v).replace(/[^\d.]/g, '')) || 0, tira = (k, v) => { if (CP.nomes[k]) a[CP.nomes[k]] = (a[CP.nomes[k]] || 0) - v };
  for (const [k, v, x] of c.base) tira(k, n(v) + n(x));
  let pontos = deuses; for (const [k, v] of c.sub) if (/\[/.test(k)) pontos -= n(v); else tira(k, n(v));
  const ampl = c.ampl ? cpNivel(c, c.mais, c.mais + c.ampl) : {v: 0}; if (!ampl) return null;
  return {v: cpAtributos(a).v + f.deus * pontos - ampl.v, min: false};
}
/* peça do Pantheon no lugar da que rende menos; nas obras não dá para saber qual é, então vale a média */
function cpPan(x, tipo, P) {
  const pts = y => y.v * y.d.length, sai = tipo == 'colosso' ? P.colosso ? pts(P.colosso) : null : tipo == 'estatua' ? P.estatuas ? P.estatuas.length < 4 ? 0 : Math.min(...P.estatuas.map(l => pts(l[0]))) : null : soma(Object.values(P.por.obra)) / TIPOS_PAN.obra[1];
  return sai == null ? null : cpDeus(pts(x) - sai);
}

/* ---------- amplificar: os níveis depois do máximo ---------- */
const GANHO_AMPL = c => c.slot <= 2 ? 30 : c.slot >= 10 && c.slot <= 14 ? 15 : 9; // na escala das missões; o CP de cada nível tem a mesma proporção
const podeAmplificar = c => !!faixaCp() && c.slot < 40 && c.mais >= (c.max || 99) && (c.ampl || 0) < (c.maxAmpl || 0);

/* os atributos de cada nível vêm do site oficial, uma vez por peça */
async function pedirNiveis() {
  if (!faixaCp()) return;
  const de = perfil.c, l = [];
  for (const c of D.itens) if (c.id && c.slot < 40) {
    const hoje = c.mais + (c.ampl || 0), ate = Math.min(c.max || 0, (referencia(c.slot) || {}).mais || 0);
    if (podeAmplificar(c)) l.push([c.slot, c.id, hoje, hoje + 1]); if (ate > c.mais) l.push([c.slot, c.id, c.mais, ate]); if (c.ampl && trocarPeca(c)) l.push([c.slot, c.id, c.mais, hoje]);
  }
  const faltam = l.filter(x => !(x.join(':') in NIVEIS)); if (!faltam.length) return;
  try { const r = await json('api/niveis', {c: perfil.c, s: perfil.s, r: perfil.r, l: JSON.stringify(faltam)}); if (de != perfil.c) return; Object.assign(NIVEIS, r); desenhar() }
  catch (e) { console.warn('CP por nível:', e.message) } // sem resposta: as missões aparecem sem o selo, e a próxima leitura tenta de novo
}

/* ---------- tela ---------- */
const arredonda = v => { const p = Math.abs(v) >= 1000 ? 100 : 10; return Math.round(v / p) * p };
function seloCp(x) {
  if (!x) return ''; const v = arredonda(x.v);
  return `<span class="cp ${v > 0 ? 'bom' : v < 0 ? 'falta' : ''}" title="Estimativa. O jogo não publica a fórmula: os pesos foram medidos em um Ranger perto de 250 mil de CP${x.min ? '. Falta contar um atributo sem peso conhecido ou skills que saem por sorteio' : ''}">${x.min ? 'pelo menos' : '≈'} ${v > 0 ? '+' : v < 0 ? '−' : ''}${num(Math.abs(v))} CP</span>`;
}
const melhorCp = g => Math.max(...g.passos.map(x => x.cp ? x.cp.v : -1e9));
