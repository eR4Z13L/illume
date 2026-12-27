'use strict';
/* Estimativa de DPS do Assassino: repete a luta aperto por aperto, com a barra, a macro, os níveis e os atributos da ficha.
   Fórmula, tempos e bônus medidos em 22 lutas de chefe e 2 testes no boneco gravados pelo Aion2Dps (20/12/2026, Temporada 2). */
const DPS = (() => {
  /* ---- medido ---- */
  const ALVOS = {                       // k: escala geral; t: tolerância a dano do alvo; def: o que a defesa corta de cada golpe
    chefe: {k: .634, t: .5, def: 1200, baixa: null, parado: .2, grupo: {atk: .03, pve: .04}},
    livre: {k: .634, t: .5, def: 1200, baixa: null, parado: 0, grupo: {atk: 0, pve: 0}},
    boneco: {k: .96, t: .1, def: 400, baixa: 1, parado: 0, grupo: {atk: 0, pve: 0}},
  };
  const FORA = {flat: 221, db: 13.5, pve: 5.5, bossAtk: 50, pveAtk: 62, costasAtk: 52, pen: 300, crit: 390, multi: 2.1}; // títulos, asas e coleções: a página oficial não mostra
  const TEMPO = {'Quick Slice': .61, 'Savage Roar': .85, 'Savage Back Kick': .85, 'Insignia Explosion': .7, 'Heart Gore': .08, outra: .92}; // segundos com 0% de Combat Speed
  const MAO = 1.3;                      // atraso de quem aperta na mão, depois que a skill volta
  const LUTA = 180, PASSO_HG = .42;
  const CORRENTE = [['Quick Slice', 1, 2], ['Breaking Slice', 1.108, 3], ['Swift Slice', 1.306, 4]]; // nome, multiplicador, golpes
  const MOVIMENTO = ['Flash Slice', 'Shadowstrike', 'Assault Ambush', 'Infiltrate', 'Shadow Fall'];
  const SO_DEFESA = ['Evasion Stance', 'Defiance', 'Shadow Walk', 'Evasion Contract'];
  const DEPENDE = {'Storm Rampage': 'só sai com o chefe atordoado', 'Whirlwind Slice': 'depende de esquivar', 'Infiltrate': 'só sai depois de esquivar', 'Shadow Fall': 'só sai com o alvo atordoado'};
  const PADRAO = {'Quick Slice': [3, 4], 'Savage Roar': [2, 4], 'Shadowstrike': [2, 3], 'Ambush': [1, 5], 'Heart Gore': [2, 5], 'Insignia Explosion': [3, 5], 'Flash Slice': [2, 4]};
  let T = null, BASE = {};
  const carregar = d => { T = d.Assassin; BASE = d.base };

  /* ---- ficha: soma o que a página oficial mostra ---- */
  const CAMPO = {'Attack': 'flat', 'Attack Bonus': 'flat', 'Attack increase%': 'atk', 'Critical Hit': 'crit', 'Critical Hit increase%': 'critP', 'Critical Damage Boost%': 'cdb', 'Damage Boost%': 'db', 'PvE Damage Boost%': 'pve', 'Boss Damage Boost%': 'boss',
    'Weapon Damage Boost%': 'arma', 'Combat Speed%': 'vel', 'Multi-Hit Chance%': 'multi', 'Double Chance%': 'dobro', 'Perfect Chance%': 'perf', 'PvE Attack': 'pveAtk', 'Boss Attack': 'bossAtk', 'Back Attack': 'costasAtk', 'Back Attack Damage Boost%': 'costas', 'Penetration': 'pen',
    'Cooldown Reduction%': 'recarga', 'Cooldown%': 'recarga'};
  function ficha(D, {nos, conjunto = [], extra = {}} = {}) {
    const f = {flat: 0, atk: 0, crit: 0, critP: 0, cdb: 0, db: 0, pve: 0, boss: 0, arma: 0, vel: 0, multi: 0, dobro: 0, perf: 0, pveAtk: 0, bossAtk: 0, costasAtk: 0, costas: 0, pen: 0, recarga: 0, pedras: []};
    const soma = (n, v) => { const m = /^([+-]?[\d.,]+)(%?)$/.exec(String(v).trim()); if (!m) return; const c = CAMPO[n + m[2]]; if (c) f[c] += Math.abs(parseFloat(m[1].replace(/,/g, ''))) };
    const texto = t => { for (const m of t.matchAll(/([A-Z][A-Za-z -]*?) ([+-][\d.,]+%?)/g)) soma(m[1].trim(), m[2]) };
    for (const i of D.itens) {
      for (const [n, a, b] of i.base || []) { soma(n, a); soma(n, b) }
      for (const [n, v] of [...(i.sub || []), ...(i.mg || [])]) soma(n, v);
      for (const g of i.godInfo || []) { const m = /(\d+)% chance to deal (\d+)/.exec(g[1] || ''); if (m) f.pedras.push([m[1] / 100, +m[2]]) }
    }
    for (const [, , ef] of D.atributos || []) ef.forEach(texto);
    for (const x of nos || Object.values(D.dae || {}).flat().filter(x => x.o)) if (x.t != 'SkillLevel') x.ef.forEach(texto);
    for (const t of conjunto) for (const m of t.matchAll(/\+([\d.,]+%?) ([A-Z][A-Za-z -]+?)(?= when|,| for| \[|$)/g)) soma(m[2], m[1]);
    const nv = D.perfil.nivel || 45, ks = Object.keys(BASE).map(Number).sort((a, b) => a - b), k1 = Math.max(...ks.filter(k => k <= nv), ks[0]), k2 = Math.min(...ks.filter(k => k >= nv), ks[ks.length - 1]);
    f.flat += k1 == k2 ? BASE[k1] : BASE[k1] + (BASE[k2] - BASE[k1]) * (nv - k1) / (k2 - k1);
    for (const k in FORA) f[k] += FORA[k];
    for (const k in extra) f[k] += extra[k];
    return f;
  }

  const sorteio = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
  const arr = (a, n) => a[Math.max(0, Math.min(a.length, n) - 1)];

  /* ---- uma luta ---- */
  function luta(f, nivel, teclas, opc, semente) {
    const A = ALVOS[opc.alvo], R = sorteio(semente), S = n => T[n], tem = (n, o) => (nivel[n] || 0) >= (o > 3 ? o == 4 ? 12 : 16 : 8) && (opc.espec[n] || PADRAO[n] || []).includes(o), est = (n, v) => (nivel[n] || 0) >= v;
    const pas = n => nivel[n] ? arr(S(n).p, nivel[n]) : [0, 0];
    const [exCrit, exAtk] = pas('Exploit Weakness'), [rsC, rsP] = pas('Rear Smite'), [as] = pas('Assault Stance'), [ih] = pas('Impact Hit'), [det] = pas('Determination');
    const rec = 1 - Math.min(50, f.recarga) / 100, ate = {}, pronto = {}, cargas = {}, dano = {}, usos = {}, parado = opc.parado ?? A.parado;
    let t = 0, ins = [], blood = [], corrente = 0, roar = false, vez = 0, hgPronto = 0, hgCargas = 0, hgVolta = 0, gatilho = false, golpes = 0, proximo = {}, critou = false;
    const up = k => (ate[k] || 0) > t;
    const icd = (k, s) => { if ((proximo[k] || 0) > t) return false; proximo[k] = t + s; return true };
    const por = (n, v) => { dano[n] = (dano[n] || 0) + v };
    /* valor de um golpe; devolve a média e sorteia o crítico só para os efeitos que dependem dele */
    function bate(nome, fixo, coef, {m = 1, critico = 0, certo = false, multi = 0, multiCerto = false, bonus = 1, n = 1, seco = false} = {}) {
      const clone = up('clone'), swift = up('swift');
      const atk = 1 + (f.atk + A.grupo.atk * 100 + (up('exploit') ? exAtk * (clone && est('Illusive Clone', 15) ? 1.5 : 1) : 0) + (up('aa') ? 20 : 0)) / 100;
      const bruto = m * (fixo + coef / 100 * f.flat) + (seco ? 0 : f.pveAtk + (opc.alvo == 'boneco' ? 0 : f.bossAtk) + f.costasAtk + f.pen / 10);
      const liquido = Math.max(bruto - A.def, bruto * .2);
      const pve = f.pve + A.grupo.pve * 100 + rsP * (swift && est('Swift Contract', 10) ? 1.5 : 1) + (up('fang') ? 10 : 0);
      const amp = 1 + (f.db + pve + (opc.alvo == 'boneco' ? 0 : f.boss)) / 100 - A.t;
      const arma = 1 + (f.arma + (swift && est('Swift Contract', 5) ? 10 : 0)) / 100;
      const costas = 1 + (f.costas + rsC * (swift && est('Swift Contract', 10) ? 1.5 : 1)) / 100;
      const rating = f.crit + exCrit * (clone && est('Illusive Clone', 15) ? 1.5 : 1);
      const p = certo ? 1 : Math.min(.8, .53 * Math.pow(Math.max(1, rating) / 1475 * (1 + f.critP / 100) / 1.166, .35) + critico);
      const cd = .5 + (f.cdb + as * (swift && est('Swift Contract', 15) ? 1.5 : 1) + (up('ss') ? 20 : 0) + (clone && est('Illusive Clone', 10) ? 20 : 0)) / 100;
      blood = blood.filter(x => x > t);
      const dob = Math.min(1, (f.dobro + ih + 2 * blood.length) / 100), mu = multiCerto ? 1 : Math.min(1, (f.multi + multi) / 100);
      const v = A.k * liquido * atk * amp * arma * costas * (1 + p * cd) * (1 + dob) * (1 + mu * .16) * (1 + Math.min(1, f.perf / 100) * .089) * bonus;
      por(nome, v); if (clone) por('Illusive Clone', v * .2);
      let c = 0; for (let i = 0; i < n; i++) { golpes++; if (R() < p) c++ }
      if (c) critou = true;
      if (nome == 'Exploit Weakness' || nome == 'Determination' || nome == 'Ambush Stance') return;
      reacoes(c, n);
    }
    function reacoes(c, n) {
      if (nivel['Exploit Weakness']) for (let i = 0; i < c; i++) {
        if (R() < .25 && icd('exA', 1)) ate.exploit = t + 10;
        if (R() < .07 && icd('exC', 1)) { const q = 4.6; for (let j = 0; j < 5; j++) if (R() < q / 5) { bate('Exploit Weakness', arr(S('Exploit Weakness').f, nivel['Exploit Weakness']), S('Exploit Weakness').c); ganha(1) } }
      }
      if (nivel['Ambush Stance'] && up('estancia') && R() < .5 * n && icd('amb', 1)) bate('Ambush Stance', arr(S('Ambush Stance').f, nivel['Ambush Stance']), S('Ambush Stance').c);
      const fase = A.baixa ?? (t > LUTA * (1 - det / 100) ? 1 : 0);
      if (nivel['Determination'] && fase && icd('det', 1.15)) bate('Determination', arr(S('Determination').f, nivel['Determination']), S('Determination').c);
      if (up('clone') && est('Illusive Clone', 20) && c && R() < .5 * c && icd('cl', 1)) { bate('Illusive Clone', 0, 77) }
      for (const [k, [q, v]] of f.pedras.entries()) if (R() < q * n && icd('pd' + k, 1)) bate('Theostone', v, 0, {seco: true});
    }
    const ganha = n => { ins = ins.filter(x => x > t); while (n-- && ins.length < 5) ins.push(t + 15); while (ins.length > 5) ins.shift() };
    const conta = n => { usos[n] = (usos[n] || 0) + 1 };
    const simples = (n, o = {}) => bate(n, arr(S(n).f, nivel[n]), S(n).c, o);

    /* quantas vezes seguidas, e de quanto em quanto tempo volta */
    const CARGAS = {'Ambush': tem('Ambush', 5) ? 3 : 1, 'Flash Slice': tem('Flash Slice', 4) ? 2 : 1, 'Smoke Bomb': est('Smoke Bomb', 20) ? 2 : 1};
    const volta = n => { let c = S(n).cd; if (n == 'Insignia Explosion' && tem(n, 5)) c -= 2; if (n == "Triniel's Dagger" && est(n, 15)) c -= 15; if (n == 'Shadowstep' && est(n, 20)) c -= 15; if ((n == 'Aerial Bind' || n == 'Spiral Slice') && est(n, 20)) c -= 30; return n == 'Assault Ambush' ? c : c * rec };
    function podeUsar(n, atraso) {
      if (!nivel[n] || SO_DEFESA.includes(n) || DEPENDE[n]) return false;
      if (n == 'Quick Slice' || n == 'Savage Roar') return true;
      if (n == 'Heart Gore') return hgLivre(atraso);
      if (n == 'Insignia Explosion') { ins = ins.filter(x => x > t); if (!ins.length) return false }
      const k = cargas[n] ?? CARGAS[n] ?? 1;
      return (k > 0 || t >= (pronto[n] || 0) + atraso) && t >= (proximo['mao' + n] || 0);
    }
    function hgLivre(atraso) {
      if (hgVolta && t >= hgVolta) { hgVolta = 0; hgCargas = 0 }
      return !!nivel['Heart Gore'] && gatilho && hgCargas < (tem('Heart Gore', 5) ? 5 : 3) && t >= hgPronto + atraso;
    }
    const vel = () => 1 + (f.vel + (up('swift') ? 20 + (est('Swift Contract', 20) ? 10 : 0) : 0)) / 100;
    function usaHG() {
      blood = blood.filter(x => x > t); conta('Heart Gore'); if (!hgCargas) hgVolta = t + 5 * rec;
      hgCargas++; gatilho = false; critou = false;
      simples('Heart Gore', {bonus: (tem('Heart Gore', 2) ? 1.318 : 1) * (blood.length ? 1.9 : 1), multiCerto: tem('Heart Gore', 4)});
      if (critou) gatilho = true; hgPronto = t + PASSO_HG / vel(); t += TEMPO['Heart Gore'] / vel();
    }
    function usar(n, mao) {
      if (n == 'Heart Gore') return usaHG();
      critou = false; let dura = TEMPO[n] || TEMPO.outra;
      if (n == 'Quick Slice') { const [nome, m, g] = CORRENTE[corrente]; corrente = (corrente + 1) % 3; conta(n); bate(n, arr(S(n).f, nivel[n]), S(n).c, {m, n: g, multi: tem(n, 3) ? 50 : 0, critico: tem(n, 4) ? .02 : 0}) }
      else if (n == 'Savage Roar') {
        if (roar) { conta('Savage Back Kick'); bate('Savage Back Kick', arr(S(n).f, nivel[n]), S(n).c, {m: 1.09, n: 2, critico: tem(n, 5) ? .02 : 0}); ganha(1) }
        else { conta(n); simples(n, {critico: tem(n, 5) ? .02 : 0}); if (tem(n, 4) && pronto['Shadowstrike']) pronto['Shadowstrike'] -= 1 }
        roar = !roar;
      } else {
        conta(n);
        const max = CARGAS[n] || 1, k = cargas[n] ?? max, agora = k > 0 && t >= (pronto[n] || 0) ? max : k;
        if (agora == max || t >= (pronto[n] || 0)) { pronto[n] = t + volta(n); cargas[n] = max - 1 } else cargas[n] = agora - 1;
        if (mao) proximo['mao' + n] = t + MAO;
        if (n == 'Insignia Explosion') {
          ins = ins.filter(x => x > t); const q = Math.min(5, ins.length), [fx, co] = S(n).n[q - 1];
          bate(n, arr(fx, nivel[n]), co, {multi: tem(n, 2) ? 50 : 0}); ins = tem(n, 3) ? ins.slice(0, Math.min(2, ins.length)) : []; if (q == 5) { hgCargas = 0; hgVolta = 0 }
        } else if (n == 'Illusive Clone') ate.clone = t + arr(S(n).p, nivel[n])[1];
        else if (n == 'Swift Contract') ate.swift = t + arr(S(n).p, nivel[n])[1];
        else {
          if (n == 'Savage Fang') { if (est(n, 15)) ate.fang = t + 10; ganha(5); if (est(n, 5)) blood.push(t + 7) }
          if (n == 'Assault Ambush' && est(n, 5)) ate.aa = t + 5;
          if (n == 'Ambush') { blood.push(t + 7); if (blood.length > 3) blood.shift() }
          if (n == 'Shadowstep' && est(n, 10)) ganha(1);
          if (S(n).f) simples(n, {n: n == 'Savage Fang' ? 3 : 1, certo: (n == 'Savage Fang' && est(n, 20)) || (n == 'Throw Shadowblade' && est(n, 15)), bonus: n == 'Ambush' ? tem(n, 1) ? 1.572 : 1.31 : n == "Triniel's Dagger" ? est(n, 10) ? 1.5 : 1.3 : 1});
          if (n == 'Shadowstrike' && tem(n, 2)) ate.ss = t + 10;
        }
      }
      if (MOVIMENTO.includes(n)) ate.estancia = t + 10;
      if (critou) gatilho = true;
      t += dura / vel();
    }

    const mao = teclas.filter(k => k.modo == 'mao'), macro = teclas.filter(k => k.modo == 'macro'), segura = teclas.filter(k => k.modo == 'segurar');
    const hgEm = k => k.some(x => x.pilha.includes('Heart Gore')), hgMacro = hgEm(macro) || hgEm(segura), hgMao = hgEm(mao);
    let pausa = 15, nada = 0;
    while (t < LUTA) {
      if (parado && t >= pausa) { t += 15 * parado / (1 - parado); pausa = t + 15; continue }
      if ((hgMacro && hgLivre(0)) || (hgMao && hgLivre(.35))) { usaHG(); continue }
      let feito = false;
      for (const k of mao) { const n = k.pilha.find(n => n != 'Heart Gore' && podeUsar(n, MAO)); if (n) { usar(n, true); feito = true; break } }
      if (feito) continue;
      // a macro aperta sem parar: o que tem recarga sai na hora em que volta; o resto alterna com a tecla segurada, uma por uma
      for (const k of macro) { const n = k.pilha.find(n => n != 'Heart Gore' && podeUsar(n, 0)); if (n && T[n].cd) { usar(n); feito = true; break } }
      if (feito) continue;
      const fila = [...segura, ...macro];
      for (let i = 0; i < fila.length && !feito; i++) { const k = fila[(vez + i) % fila.length], n = k.pilha.find(n => n != 'Heart Gore' && podeUsar(n, 0)); if (n) { vez = (vez + i + 1) % fila.length; usar(n); feito = true } }
      if (!feito) { t += .1; nada += .1 }
    }
    if (nivel['Apply Poison']) { const a = S('Apply Poison'), g = Math.max(0, arr(a.f, nivel['Apply Poison']) + a.c / 100 * f.flat + f.pveAtk + f.bossAtk + f.pen / 10 - A.def); por('Apply Poison', g * A.k * (1 + (f.atk + exAtk * .8) / 100) * (1 + f.arma / 100) * (1 + (f.db + f.pve + rsP) / 100 - A.t) / 10 * t * (1 - parado)) }
    return {t, dano, usos, nada, golpes};
  }

  /* ---- média de várias lutas; a mesma semente deixa comparar duas montagens ---- */
  function simular(f, nivel, teclas, {alvo = 'chefe', parado, espec = {}, vezes = 24, desde = 0} = {}) {
    let tt = 0, nada = 0; const dano = {}, usos = {};
    for (let i = 0; i < vezes; i++) { const r = luta(f, nivel, teclas, {alvo, parado, espec}, 1000 + (desde + i) * 7919); tt += r.t; nada += r.nada; for (const k in r.dano) dano[k] = (dano[k] || 0) + r.dano[k]; for (const k in r.usos) usos[k] = (usos[k] || 0) + r.usos[k] }
    const total = Object.values(dano).reduce((a, b) => a + b, 0);
    return {dps: total / tt, vazio: nada / tt, skills: Object.entries(dano).map(([n, v]) => ({n, parte: 100 * v / total, dps: v / tt, porMin: 60 * (usos[n] || 0) / tt})).sort((a, b) => b.dps - a.dps)};
  }
  return {carregar, ficha, simular, DEPENDE, SO_DEFESA, PADRAO, tem: c => c == 'Assassin', nomes: () => Object.keys(T || {}), opcoes: n => ((T || {})[n] || {}).o || []};
})();
if (typeof module != 'undefined') module.exports = DPS;
