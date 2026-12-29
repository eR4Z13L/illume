'use strict';
/* ---------- aba Mapa ----------
   Os pontos estão em dados/mapas (allthings.how, aion2pets.app, MetaBot.gg e AION2 Hub). As imagens vêm do site do guia, para o Illume continuar leve;
   as que faltam lá estão na pasta mapa. O desenho é um canvas só: pedaços do mapa, nomes, pontos e rotas. Por cima dele ficam a barra, com o mapa aberto, e o painel, que recolhe. */
const MAPA = (() => {
const SITE = 'https://er4z13l.github.io/guia-aion2/assets/', LADO = 256;
const MAPAS = [['Elyos', [['verteron', 'Verteron'], ['poeta', 'Poeta']]], ['Asmodianos', [['altgard', 'Altgard'], ['ishalgen', 'Ishalgen']]], ['Reshanta', [['lower-reshanta', 'Lower Reshanta'], ['middle-reshanta', 'Middle Reshanta']]]];
const FORA_DO_GLOBAL = {'middle-reshanta': 'Em 16/12/2026 este mapa ainda não estava no jogo Global, segundo o AION2 Hub.'};
const CORES = ['#ff5ca8', '#5cd1ff', '#ffd25c', '#8cff5c', '#c08cff', '#ff8c5c', '#5cffc0', '#ff5c5c'];
/* tipo do pet: a cor e o que cada um deles dá no nível 3 (é igual para todos do tipo) */
const TIPOS = {Fera: ['#ff8c5c', 'velocidade montado +3, Accuracy +2 e Dexterity +1'], Cogni: ['#5cd1ff', 'HP +30, Critical Hit +2 e Might +1'], Natura: ['#8cff5c', 'Stamina +9, Critical Hit Resist +2 e Precision +1'], Varian: ['#c08cff', 'corrida montado gasta 0,3% menos, Evasion +2 e Constitution +1']};
const COLHEITA = ['Odyle e minérios', 'Ervas e madeira', 'Ingredientes de cozinha'], ACHAVEL = {cubos: 'cubos', rastro: 'penas', selada: 'masmorras'}; // o que renasce, e o que se acha uma vez só
/* desenho das camadas que não têm ícone do jogo */
const GEMA = 'M7 4h10l4 6-9 10L3 10zM3 10h18M9 10l3 10 3-10-3-6z', ARVORE = 'M12 21v-6M12 15c-5 0-7-3-6-6s3-5 6-5 5 2 6 5-1 6-6 6zM12 12l3-3', CONCHA = 'M12 20L3 11c1-5 5-7 9-7s8 2 9 7zM12 20V4M12 20L7 5.500M12 20l5-14.500', LEGUME = 'M4 20c1-6 3-10 7-11 3 0 5 2 4 5-1 3-5 5-11 6zM13 9c0-3 2-5 4-5M15 11c2 0 4-1 5-3';
const GLIFO = {
  diamond: GEMA, sapphire: GEMA, ruby: GEMA, orichalcum: 'M4 17l3-8 5-4 6 3 2 8-4 4H8zM7 9l5 3 6-4M12 12l-1 8', yggdrasil: ARVORE, asvata: ARVORE, kukuru: LEGUME, ohkra: LEGUME, inina: CONCHA, conide: CONCHA,
  mono: 'M9 20V8l3-5 3 5v12M6 20h12M12 10v5', oficio: 'M5 8h9c0 3 2 4 5 4v2h-6l1 4H7l1-4C5 14 4 11 5 8zM14 8l3-4',
  chefe: 'M4 18h16M4 18L3 7l5 4 4-6 4 6 5-4-1 11', nomeado: 'M12 3l2.6 5.8 6.4.7-4.8 4.2 1.4 6.3L12 16.8 6.4 20l1.4-6.3L3 9.500l6.400-.7z'};
const dados = {}, vistas = {}, fotos = new Map(), carimbos = new Map();
let id = '', M = null, erro = '', cv = null, g = null, W = 0, H = 0, dpr = 1, area = {x0: 0, y0: 0, x1: 0, y1: 0}, v = {x: 0, y: 0, k: 1}, enquadrado = true, quadro = 0, imgOk = 0, imgErro = 0;
let ligadas = new Set(), parte = 'camadas', genero = '', filtro = '', porNome = false, escolhendo = false, perto = null, ficha = null, escolhidos = [], item = ['', 0];
let rotas = [], ativa = -1, desenhando = false, calculando = false, avisoRota = '', ajuste = {alcance: 60, paradas: 8, tamanho: 1500, salto: 300, volta: true, tela: false};

/* ---------- guardado neste PC: último mapa, o que estava ligado, o painel, o que já foi achado ou colhido, e rotas ---------- */
const guardado = () => ler('mapa', {}), guardar = o => gravar('mapa', {...guardado(), ...o});
const PADRAO = 2; // mudou o que vem ligado: quem já usava recebe o padrão novo uma vez (em abrirMapa); cubos achados e rotas ficam em outro lugar e não mudam
const estreito = () => innerWidth <= 860, painelAberto = () => guardado().painel ?? !estreito();
const camada = k => M && M.camadas.find(c => c.id == k), padrao = () => M.camadas.filter(c => c.on).map(c => c.id), chavePonto = p => p[0] + ',' + p[1], colhe = c => COLHEITA.includes(c.grupo);
/* marcas do mapa aberto, lidas uma vez e refeitas quando algo muda */
let marcas = {};
const achadosDe = k => marcas[k] ||= new Set(k == 'cubos' ? ler('cubos', {})[id] : (ler('feitos', {})[id] || {})[k]), colhidos = () => marcas.colhidos ||= ler('colhidos', {})[id] || {}, tempos = () => marcas.tempos ||= guardado().tempos || {}, tenho = () => marcas.tenho ||= new Set(ler('petsTenho', []));
function salvarAchados(k, l) { k == 'cubos' ? gravar('cubos', {...ler('cubos', {}), [id]: l}) : gravar('feitos', {...ler('feitos', {}), [id]: {...(ler('feitos', {})[id] || {}), [k]: l}}); marcas = {} }
function salvarColhidos(o) { gravar('colhidos', {...ler('colhidos', {}), [id]: o}); marcas = {} }
function marcar(c, k) {
  if (colhe(c)) { const o = {...colhidos()}, q = c.id + ':' + k; q in o ? delete o[q] : o[q] = Date.now(); return salvarColhidos(o) }
  const s = new Set(achadosDe(c.id)); s.delete(k) || s.add(k); salvarAchados(c.id, [...s]);
}
/* quanto falta para renascer, em ms: null = não foi colhido; Infinity = colhido, mas a pessoa não disse quanto demora */
function falta(c, p) { const t = colhidos()[c.id + ':' + chavePonto(p)]; return !t ? null : tempos()[c.id] ? t + tempos()[c.id] * 6e4 - Date.now() : Infinity }
const marcado = (c, p) => c.id in ACHAVEL ? achadosDe(c.id).has(chavePonto(p)) : colhe(c) && falta(c, p) != null;
const esperando = () => Object.entries(colhidos()).filter(([k]) => tempos()[k.split(':')[0]]);
/* o que já renasceu perde a marca */
function renascer() { const o = Object.fromEntries(Object.entries(colhidos()).filter(([k, t]) => !(t + (tempos()[k.split(':')[0]] || Infinity) * 6e4 <= Date.now()))); if (Object.keys(o).length == Object.keys(colhidos()).length) return false; salvarColhidos(o); return true }
const emMin = ms => ms == Infinity ? '' : ms > 9e4 ? `${Math.ceil(ms / 6e4)} min` : `${Math.max(1, Math.ceil(ms / 1e3))} s`;

async function abrirMapa(novo) {
  if (id) vistas[id] = enquadrado ? null : {...v};
  id = novo; erro = ''; M = dados[id] || null; ficha = perto = null; escolhidos = []; rotas = []; ativa = -1; desenhando = false; avisoRota = ''; item = ['', 0]; genero = filtro = ''; escolhendo = false; marcas = {}; guardar(guardado().padrao == PADRAO ? {id} : {id, padrao: PADRAO, ligadas: {}});
  if ($('mapaBusca')) $('mapaBusca').value = '';
  if (!M) {
    montar();
    try { const m = await json(`dados/mapas/${novo}.json`); preparar(m); dados[novo] = m } catch (e) { if (id == novo) { erro = e.message; montar() } return }
    if (id != novo) return; M = dados[novo];
  }
  renascer(); ligadas = new Set((guardado().ligadas || {})[id] || padrao());
  if (vistas[id]) { v = {...vistas[id]}; enquadrado = false } else enquadrar();
  montar();
}
/* a máscara diz quais pedaços do mapa existem em cada nível de aproximação */
function preparar(m) { m.mascara = {}; for (const [z, [c, l, b]] of Object.entries(m.partes)) m.mascara[z] = {c, l, b: Uint8Array.from(atob(b), x => x.charCodeAt(0))}; m.monstro = Object.fromEntries(m.monstros); m.lugarDe = Object.fromEntries(m.monstros.map(x => [x[0], x[2]])) }
const existe = (z, x, y) => { const m = M.mascara[z]; if (!m || x < 0 || y < 0 || x >= m.c || y >= m.l) return false; const i = y * m.c + x; return !!(m.b[i >> 3] & 1 << (i & 7)) };

/* ---------- posição e aproximação ---------- */
/* a área livre: o pedaço do mapa que o painel e a barra não cobrem. É nela que o mapa se enquadra e que as fichas aparecem */
function medir() {
  const p = $('mapaPainel'), b = $('mapaBarra'); if (!p || !W) return; const aberto = !p.hidden;
  area = estreito() ? {x0: 0, y0: 0, x1: W, y1: (aberto ? p : b).offsetTop - 6} : {x0: aberto ? p.offsetLeft + p.offsetWidth + 10 : 0, y0: 0, x1: W, y1: H};
}
const medida = i => M.box[i + 2] - M.box[i], cabe = () => Math.max(.02, Math.min((area.x1 - area.x0 - 12) / medida(0), (area.y1 - area.y0 - 12) / medida(1))), zoom = () => v.k / Math.max(.02, Math.min(W / medida(0), H / medida(1)));
const naTela = (x, y) => [(x - v.x) * v.k + W / 2, (y - v.y) * v.k + H / 2], noMapa = (sx, sy) => [(sx - W / 2) / v.k + v.x, (sy - H / 2) / v.k + v.y];
const desvio = () => [(area.x0 + area.x1 - W) / 2, (area.y0 + area.y1 - H) / 2], olhar = (x, y, k) => { const [a, b] = desvio(); return {x: x - a / k, y: y - b / k, k} }; // põe o ponto no meio da área livre
const prender = () => { const [a, b, c, d] = M.box, [p, q] = desvio(); v.k = Math.min(Math.max(cabe() * 5, 2), Math.max(cabe() * .85, v.k)); v.x = Math.min(c, Math.max(a, v.x + p / v.k)) - p / v.k; v.y = Math.min(d, Math.max(b, v.y + q / v.k)) - q / v.k };
const inteiro = () => { const [a, b, c, d] = M.box; return olhar((a + c) / 2, (b + d) / 2, cabe()) };
function enquadrar() { if (!M) return; irAte.vez = (irAte.vez || 0) + 1; v = inteiro(); enquadrado = true; pedir() }
function aproximar(f, sx = (area.x0 + area.x1) / 2, sy = (area.y0 + area.y1) / 2) { const [x, y] = noMapa(sx, sy); enquadrado = false; v.k *= f; prender(); v.x = x - (sx - W / 2) / v.k; v.y = y - (sy - H / 2) / v.k; prender(); pedir() }
/* vai até o lugar com um movimento curto */
function irAte(x, y, k) {
  const de = {...v}, ate = olhar(x, y, k), t0 = performance.now(), dura = matchMedia('(prefers-reduced-motion:reduce)').matches || document.hidden ? 0 : 350; enquadrado = false; const vez = irAte.vez = (irAte.vez || 0) + 1;
  const passo = () => { if (vez != irAte.vez || !M) return; const t = dura ? Math.min(1, (performance.now() - t0) / dura) : 1, s = 1 - (1 - t) ** 3; v = {x: de.x + (ate.x - de.x) * s, y: de.y + (ate.y - de.y) * s, k: de.k * (ate.k / de.k) ** s}; prender(); desenho(); if (t < 1) requestAnimationFrame(passo) };
  passo();
}
function mostrarTudo(pts) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), a = Math.min(...xs), c = Math.max(...xs), b = Math.min(...ys), d = Math.max(...ys);
  irAte((a + c) / 2, (b + d) / 2, Math.min(cabe() * 4, Math.max(cabe(), .8 * Math.min((area.x1 - area.x0) / Math.max(c - a, 60), (area.y1 - area.y0) / Math.max(d - b, 60)))));
}

/* ---------- desenho ---------- */
const pedir = () => { if (!quadro) quadro = requestAnimationFrame(() => { quadro = 0; desenho() }) };
function foto(url) {
  let i = fotos.get(url);
  if (!i) {
    i = new Image(); i.decoding = 'async'; const chao = url.includes('/tiles/'); i.onload = () => { i.pronta = true; imgOk += chao; if (!chao) carimbos.clear(); pedir() }; i.onerror = () => { i.falhou = true; if (chao && ++imgErro == 6 && !imgOk) montar() }; i.src = url; fotos.set(url, i);
    if (fotos.size > 500) for (const [u, x] of fotos) { if (u.includes('/tiles/') && x.pronta) { fotos.delete(u); if (fotos.size <= 400) break } }
  }
  return i;
}
const pedaco = (z, x, y) => foto(SITE + M.url.replace('{z}', z).replace('{x}', x).replace('{y}', y));
function terreno() {
  g.fillStyle = /poeta|ishalgen/.test(id) ? '#1b2943' : '#d6cfbe'; g.fillRect(0, 0, W, H); // fora da folha: nesses dois o desenho vai até a borda
  const z = Math.max(0, Math.min(M.zx, Math.round(M.zm + Math.log2(v.k * dpr)))), n = LADO * 2 ** (M.zm - z), [x0, y0] = noMapa(0, 0), [x1, y1] = noMapa(W, H);
  for (let y = Math.floor(y0 / n); y <= y1 / n; y++) for (let x = Math.floor(x0 / n); x <= x1 / n; x++) {
    if (!existe(z, x, y)) continue;
    const [sx, sy] = naTela(x * n, y * n), t = n * v.k + .6; let i = pedaco(z, x, y), a = 0;
    if (i.pronta) { g.drawImage(i, sx, sy, t, t); continue }
    for (a = 1; a <= z; a++) { const px = x >> a, py = y >> a, u = SITE + M.url.replace('{z}', z - a).replace('{x}', px).replace('{y}', py), p = a > 1 ? foto(u) : fotos.get(u); // enquanto não chega, usa o pedaço maior, menos nítido
      if (p && p.pronta) { const f = LADO / 2 ** a; g.drawImage(p, (x - (px << a)) * f, (y - (py << a)) * f, f, f, sx, sy, t, t); break } }
  }
  g.globalCompositeOperation = 'multiply'; g.fillStyle = /poeta|ishalgen/.test(id) ? '#d5def2' : '#b3c2e0'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; // a noite do Illume sobre o pergaminho
}
/* cada ponto é um carimbo já pronto: assim milhares deles não pesam */
function carimbo(chave, r, cor, img, glifo, forte) {
  const k = [chave, r, forte].join(), ja = carimbos.get(k); if (ja) return ja;
  const c = document.createElement('canvas'), l = r + 4, q = c.getContext('2d'); c.width = c.height = 2 * l * dpr; q.scale(dpr, dpr); q.translate(l, l);
  q.beginPath(); q.arc(0, 0, r, 0, 7); q.fillStyle = img && img.pronta || glifo ? '#070d16ee' : cor; q.shadowColor = '#000a'; q.shadowBlur = 3; q.fill(); q.shadowBlur = 0;
  if (img && img.pronta) { q.save(); q.beginPath(); q.arc(0, 0, r - 1, 0, 7); q.clip(); q.drawImage(img, -r + 1, -r + 1, 2 * r - 2, 2 * r - 2); q.restore() }
  else if (glifo) { const e = r / 15, d = new Path2D(glifo); q.save(); q.scale(e, e); q.translate(-12, -12); q.strokeStyle = q.fillStyle = cor; q.lineWidth = 1.8; q.lineJoin = q.lineCap = 'round'; q.globalAlpha = .28; q.fill(d); q.globalAlpha = 1; q.stroke(d); q.restore() }
  q.beginPath(); q.arc(0, 0, r, 0, 7); q.strokeStyle = forte ? '#fff' : cor; q.lineWidth = forte ? 2.5 : img || glifo ? 1.8 : 1; q.stroke();
  carimbos.set(k, c); return c;
}
const icone = c => c.img[0] == '@' ? `mapa/${c.img.slice(1)}.webp` : `${SITE}icons/${c.img}.webp`, figura = c => c.img ? foto(icone(c)) : null;
/* de longe, camada com muitos pontos vira bolinha; de perto, ícone */
const raio = c => { const z = zoom(); return c.id == 'spots' ? (z < 2.2 ? 1.5 : 3) : c.pts.length > 100 && z < 2 ? 3 : c.pts.length > 300 && z < 3.2 ? 4 : z < 1.6 ? 9 : 13 };
function visiveis(pts, f, folga = 16) { const [x0, y0] = noMapa(-folga, -folga), [x1, y1] = noMapa(W + folga, H + folga); for (const p of pts) if (p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1) f(p, ...naTela(p[0], p[1])) }
const pintarPonto = (c, sx, sy) => { const l = c.width / dpr; g.drawImage(c, sx - l / 2, sy - l / 2, l, l) };
function desenho() {
  if (!g || !W) return; g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!M) { g.fillStyle = '#0a121e'; g.fillRect(0, 0, W, H); return }
  if (enquadrado) v = inteiro();
  terreno(); const some = guardado().esconder;
  for (const c of [...M.camadas].filter(c => ligadas.has(c.id)).sort((a, b) => b.pts.length - a.pts.length)) {
    const r = raio(c), s = carimbo(c.id, r, c.cor, r > 5 && figura(c), r > 5 && GLIFO[c.id]);
    const conta = c.id in ACHAVEL || colhe(c);
    visiveis(c.pts, (p, sx, sy) => {
      const ja = conta && marcado(c, p); if (ja && some) return; if (ja) g.globalAlpha = .35; pintarPonto(s, sx, sy); g.globalAlpha = 1;
      const f = ja && colhe(c) ? falta(c, p) : Infinity; if (f < Infinity) { g.beginPath(); g.arc(sx, sy, r + 2, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * (1 - f / (tempos()[c.id] * 6e4))); g.strokeStyle = '#5fd79a'; g.lineWidth = 2.5; g.stroke() } // o anel fecha quando a planta volta
    });
  }
  for (const e of escolhidos) { const r = e.img ? (zoom() < 1.6 ? 10 : 14) : zoom() < 1.6 && e.pts.length > 60 ? 4 : 6, s = carimbo(e.k, r, e.cor, e.img && foto(e.img), ''); visiveis(e.pts, (p, sx, sy) => pintarPonto(s, sx, sy)) }
  desenhoRotas(); nomes();
  if (perto) { const [sx, sy] = naTela(perto.p[0], perto.p[1]); g.beginPath(); g.arc(sx, sy, perto.r + 3, 0, 7); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); etiqueta(perto.nome, sx, sy - perto.r - 12) }
  posicionarFicha();
}
function letra(t, x, y, cor, tam, fonte) { g.font = `600 ${tam}px ${fonte}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 3.5; g.strokeStyle = '#070d16d9'; g.strokeText(t, x, y); g.fillStyle = cor; g.fillText(t, x, y) }
function etiqueta(t, x, y) { g.font = '600 12.5px "Segoe UI",sans-serif'; const l = g.measureText(t).width + 14; x = Math.min(area.x1 - l / 2 - 4, Math.max(area.x0 + l / 2 + 4, x)); y = Math.max(14, y); g.fillStyle = '#070d16f0'; g.strokeStyle = '#7ebeff66'; g.lineWidth = 1; g.beginPath(); g.roundRect(x - l / 2, y - 11, l, 22, 6); g.fill(); g.stroke(); g.fillStyle = '#eaf1f8'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y + .5) }
/* nomes: as regiões sempre; os locais exatos, só de perto. Nenhum cobre outro */
function nomes() {
  const postos = [], z = zoom(), tele = z >= 3 && ligadas.has('tele') ? camada('tele')?.pts || [] : [];
  for (const [n, x, y, grande] of [...M.lugares].sort((a, b) => b[3] - a[3])) {
    if (!grande && z < 3) continue; let [sx, sy] = naTela(x, y); if (tele.some(p => Math.hypot(p[0] - x, p[1] - y) * v.k < 15)) sy += 24; const l = n.length * (grande ? 4.1 : 3.4) + 4; if (sx < -l || sx > W + l || sy < -9 || sy > H + 9) continue;
    if (postos.some(p => Math.abs(p[0] - sx) < p[2] + l && Math.abs(p[1] - sy) < 17)) continue; postos.push([sx, sy, l]);
    grande ? letra(n, sx, sy, '#f6e6c3', 14, '"Palatino Linotype",Georgia,serif') : letra(n, sx, sy, '#cfe0f2', 11.5, '"Segoe UI",sans-serif');
  }
}
function desenhoRotas() {
  const linha = (r, forte) => {
    const p = r.p.map(q => naTela(q[0], q[1])); if (!p.length) return;
    g.beginPath(); p.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); if (r.volta && p.length > 2) g.closePath(); g.lineJoin = g.lineCap = 'round';
    g.strokeStyle = '#070d16cc'; g.lineWidth = forte ? 7 : 5; g.stroke(); g.strokeStyle = r.cor; g.globalAlpha = forte ? 1 : .55; g.lineWidth = forte ? 3.5 : 2.5; g.stroke(); g.globalAlpha = 1;
    if (forte) p.forEach((q, i) => { g.beginPath(); g.arc(q[0], q[1], 10, 0, 7); g.fillStyle = r.cor; g.fill(); g.strokeStyle = '#070d16'; g.lineWidth = 2; g.stroke(); g.font = '700 11px "Segoe UI",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#070d16'; g.fillText(i + 1, q[0], q[1] + .5) });
  };
  rotas.forEach((r, i) => i != ativa && linha(r, false)); if (rotas[ativa]) linha(rotas[ativa], true);
}

/* ---------- o que está debaixo do mouse ou do dedo ---------- */
function acharPonto(sx, sy, folga = 12) {
  let melhor = null, d = folga; const some = guardado().esconder, ver = (pts, r, faz) => visiveis(pts, (p, x, y) => { const e = Math.hypot(x - sx, y - sy) - Math.min(r, 8); if (e < d) { const q = faz(p); if (q) { d = e; melhor = {p, r, ...q} } } });
  for (const e of escolhidos) ver(e.pts, e.img ? 14 : 6, p => ({nome: p[2] || e.nome, sub: e.sub, monstro: p[3]}));
  for (const c of M.camadas) if (ligadas.has(c.id) && c.id != 'spots') ver(c.pts, raio(c), p => some && marcado(c, p) ? null : fichaDe(c, p));
  return melhor;
}
/* o que um ponto conta de si: nome, o que é, onde fica e se dá para marcar */
function fichaDe(c, p) {
  const nome = c.id == 'cubos' ? 'Cubo escondido' : typeof p[2] == 'string' ? p[2] : c.nome, onde = p[3] || '';
  return {p, nome, sub: [nome != c.nome && c.id != 'cubos' && c.nome, onde].filter(Boolean).join(' · '), nota: c.id == 'cubos' ? `Cada vez nasce num lugar só, entre ${p[2]} possíveis.` : '', c: c.id in ACHAVEL || colhe(c) ? c.id : ''};
}
const acharParada = (sx, sy) => rotas[ativa] ? rotas[ativa].p.findIndex(q => { const [x, y] = naTela(q[0], q[1]); return Math.hypot(x - sx, y - sy) < 13 }) : -1;
function acharRota(sx, sy) { const p = noMapa(sx, sy); return rotas.findIndex(r => trechos(r).some(([a, b]) => aoTrecho(p, a, b) * v.k < 7)) }
function posicionarFicha() {
  const f = $('mapaFicha'); if (!f || f.hidden || !ficha) return; const [x, y] = naTela(ficha.p[0], ficha.p[1]), l = f.offsetWidth, a = f.offsetHeight, b = $('mapaBarra');
  let fx = Math.max(area.x0 + 6, Math.min(area.x1 - l - 6, x - l / 2)), fy = y - a - 20 > 6 ? y - a - 20 : Math.min(area.y1 - a - 6, y + 20);
  if (!estreito() && fx < b.offsetLeft + b.offsetWidth && fy < b.offsetTop + b.offsetHeight + 6) fy = b.offsetTop + b.offsetHeight + 8; // com o painel fechado, a barra continua no canto
  f.style.left = fx + 'px'; f.style.top = Math.max(6, fy) + 'px'; f.style.visibility = x < area.x0 - 8 || y < 0 || x > W || y > area.y1 + 8 ? 'hidden' : '';
}

/* ---------- arrastar, aproximar e tocar ---------- */
function ligarGestos(c) {
  const dedos = new Map(); let mexeu = false, parada = -1, abertura = 0, inicio = [0, 0];
  const em = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] };
  c.addEventListener('pointerdown', e => {
    if (!M || e.button) return; const q = em(e); irAte.vez = (irAte.vez || 0) + 1; c.setPointerCapture(e.pointerId); dedos.set(e.pointerId, q); mexeu = false; inicio = q; parada = dedos.size == 1 ? acharParada(...q) : -1;
    if (dedos.size == 2) { const [a, b] = [...dedos.values()]; abertura = Math.hypot(a[0] - b[0], a[1] - b[1]) }
  });
  c.addEventListener('pointermove', e => {
    if (!M) return; const q = em(e), antes = dedos.get(e.pointerId);
    if (!antes) { const p = acharPonto(...q, 6); c.style.cursor = desenhando ? 'crosshair' : p || acharParada(...q) >= 0 || acharRota(...q) >= 0 ? 'pointer' : ''; if ((p && p.p) != (perto && perto.p)) { perto = p; pedir() } return }
    if (Math.hypot(q[0] - inicio[0], q[1] - inicio[1]) > 5) mexeu = true; dedos.set(e.pointerId, q); if (!mexeu) return; perto = null;
    if (parada >= 0) { rotas[ativa].p[parada] = noMapa(...q).map(Math.round); rotas[ativa].minha = true; return pedir() }
    if (dedos.size == 2) { const [a, b] = [...dedos.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (abertura) aproximar(d / abertura, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); abertura = d; return }
    enquadrado = false; v.x -= (q[0] - antes[0]) / v.k; v.y -= (q[1] - antes[1]) / v.k; prender(); pedir();
  });
  const soltar = e => { const tinha = dedos.delete(e.pointerId); abertura = 0; return tinha };
  c.addEventListener('pointercancel', soltar); c.addEventListener('pointerleave', () => { if (perto && !dedos.size) { perto = null; pedir() } });
  c.addEventListener('pointerup', e => {
    if (!soltar(e) || !M) return; const q = em(e), era = parada; parada = -1; if (mexeu) { if (era >= 0) montar(); return } const p = acharPonto(...q);
    if (era >= 0) ficha = {p: rotas[ativa].p[era], nome: `Parada ${era + 1}`, sub: `rota ${ativa + 1}`, parada: era};
    else if (desenhando) { if (!rotas[ativa]) novaRota(); rotas[ativa].p.push(p ? p.p.slice(0, 2) : noMapa(...q).map(Math.round)); rotas[ativa].minha = true; ficha = null }
    else if (p && p.c && guardado().toque) { marcar(camada(p.c), chavePonto(p.p)); ficha = null }
    else if (p) ficha = p; else { const r = acharRota(...q); if (r >= 0 && r != ativa) { ativa = r; parte = 'rota' } ficha = null }
    montar();
  });
  c.addEventListener('dblclick', e => { if (M && !desenhando) aproximar(1.8, ...em(e)) });
  c.addEventListener('wheel', e => { if (!M) return; e.preventDefault(); irAte.vez = (irAte.vez || 0) + 1; aproximar(2 ** (-Math.sign(e.deltaY) * Math.min(1, Math.abs(e.deltaY) / 100) * .35), ...em(e)) }, {passive: false});
  c.addEventListener('keydown', e => {
    if (!M) return; const p = 80 / v.k, t = {ArrowLeft: [-p, 0], ArrowRight: [p, 0], ArrowUp: [0, -p], ArrowDown: [0, p]}[e.key];
    if (t) { enquadrado = false; v.x += t[0]; v.y += t[1]; prender(); pedir() } else if (e.key == '+' || e.key == '=') aproximar(1.4); else if (e.key == '-') aproximar(1 / 1.4); else if (e.key == '0') enquadrar(); else return; e.preventDefault();
  });
  new ResizeObserver(() => { const n = c.parentNode, l = n.offsetWidth, a = n.offsetHeight; if (!l || (l == W && a == H)) return; W = l; H = a; medir(); dpr = Math.min(2, devicePixelRatio || 1); c.width = W * dpr; c.height = H * dpr; carimbos.clear(); if (M) prender(); desenho() }).observe(c.parentNode);
}

/* ---------- busca, monstros, pets e itens ---------- */
const semAcento = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const petImg = p => p.i ? `mapa/pet-${p.s}.webp` : `${SITE}pets/${p.s}.webp`, comNivel = (n, nv) => nv ? `${n} · nível ${nv}` : n, pontosPet = p => p.m.flatMap(([n, nv]) => (M.monstro[n] || []).map(q => [q[0], q[1], comNivel(n, nv), n]));
function escolher(k, nome, sub, pts, img = '', cor = '') {
  if (escolhidos.some(e => e.k == k)) return; const usadas = escolhidos.map(e => e.cor);
  escolhidos.push({k, nome, sub, pts, img, cor: cor || CORES.find(c => !usadas.includes(c)) || CORES[escolhidos.length % CORES.length]}); ficha = null; if (pts.length) mostrarTudo(pts);
}
function achar(t) {
  const b = semAcento(t.trim()); if (!M || b.length < 2) return null; const bate = n => { const i = semAcento(n).indexOf(b); return i < 0 ? 0 : i ? 1 : 2 };
  const l = [...M.lugares.map(([n, x, y]) => [n, 'lugar', `lugar:${x},${y}`]), ...M.camadas.map(c => [c.nome, `${num(c.pts.length)} no mapa`, 'camada:' + c.id]), ...M.camadas.filter(c => c.id != 'cubos').flatMap(c => c.pts.filter(p => typeof p[2] == 'string').map(p => [p[2], [c.nome, p[3]].filter(Boolean).join(' · '), `ponto:${c.id}:${chavePonto(p)}`])),
    ...M.pets.map(p => [p.n, 'pet', 'pet:' + p.s]), ...M.monstros.map(([n, p, z]) => [n, `monstro · ${z || `${p.length} no mapa`}`, 'monstro:' + n])];
  const vistos = new Set(); return l.map(x => [bate(x[0]), ...x]).filter(x => x[0] && !vistos.has(x[1] + x[2]) && vistos.add(x[1] + x[2])).sort((a, b) => b[0] - a[0] || a[1].length - b[1].length).slice(0, 9);
}
function pegar(v) {
  const [tipo, ...r] = v.split(':'), resto = r.join(':');
  if (tipo == 'pet') { const p = M.pets.find(x => x.s == resto); escolher(v, p.n, `dá alma do pet ${p.n}`, pontosPet(p), petImg(p), (TIPOS[p.g] || CORES)[0]) }
  else if (tipo == 'monstro') escolher(v, resto, M.lugarDe[resto] || 'monstro', M.monstro[resto].map(p => [p[0], p[1], resto, resto]));
  else if (tipo == 'camada') { ligar(resto, true); mostrarTudo(camada(resto).pts) }
  else { const [c, q] = tipo == 'ponto' ? r : ['', resto], [x, y] = q.split(',').map(Number); if (c) { ligar(c, true); const p = camada(c).pts.find(p => p[0] == x && p[1] == y); ficha = fichaDe(camada(c), p) } else ficha = null; irAte(x, y, cabe() * 3.4) }
}
function ligar(k, sim = !ligadas.has(k)) { sim ? ligadas.add(k) : ligadas.delete(k); if (k == 'cubos' && !sim) ligadas.delete('spots'); salvarLigadas() }
function salvarLigadas() { guardar({ligadas: {...guardado().ligadas, [id]: [...ligadas]}}); ficha = null }

/* ---------- rotas: junta os pontos por área, cobre cada área com poucas paradas e tira as que rendem pouco ---------- */
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), trechos = r => r.p.slice(1).map((q, i) => [r.p[i], q]).concat(r.volta && r.p.length > 2 ? [[r.p[r.p.length - 1], r.p[0]]] : []), tamanho = r => trechos(r).reduce((s, [a, b]) => s + dist(a, b), 0);
function aoTrecho(p, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], q = dx * dx + dy * dy, t = q ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / q)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy) }
const COLETA = c => colhe(c) || c.id in ACHAVEL;
const alvos = () => [...M.camadas.filter(c => COLETA(c) && ligadas.has(c.id)).map(c => ({nome: c.nome, pts: c.pts.filter(p => !marcado(c, p))})), ...escolhidos]; // o que já foi achado ou colhido fica fora da rota
const rende = r => alvos().map(c => [c.nome, c.pts.filter(p => trechos(r).some(([a, b]) => aoTrecho(p, a, b) <= ajuste.alcance)).length]).filter(x => x[1]);
const novaRota = () => { rotas.push({p: [], volta: ajuste.volta, cor: CORES[rotas.length % CORES.length], minha: true}); ativa = rotas.length - 1 };
/* a menor volta: troca pares de trechos enquanto encurtar */
function ordem(C) {
  const o = C.map((_, i) => i), n = o.length;
  for (let vez = 0, melhora = true; melhora && vez < 60; vez++) { melhora = false; for (let i = 1; i < n - 1; i++) for (let j = i + 1; j < n; j++) { const a = C[o[i - 1]], b = C[o[i]], c = C[o[j]], d = C[o[(j + 1) % n]]; if (dist(a, c) + dist(b, d) < dist(a, b) + dist(c, d) - 1e-6) { o.splice(i, j - i + 1, ...o.slice(i, j + 1).reverse()); melhora = true } } }
  return o.map(i => C[i]);
}
function areas(P, d) {
  const cel = new Map(), k = (x, y) => x + ',' + y; P.forEach((q, i) => { const c = k(Math.floor(q[0] / d), Math.floor(q[1] / d)); cel.has(c) ? cel.get(c).push(i) : cel.set(c, [i]) });
  const visto = new Uint8Array(P.length), r = [];
  P.forEach((_, i) => { if (visto[i]) return; const a = [], fila = [i]; visto[i] = 1; while (fila.length) { const p = P[fila.pop()]; a.push(p); const x = Math.floor(p[0] / d), y = Math.floor(p[1] / d); for (let X = x - 1; X <= x + 1; X++) for (let Y = y - 1; Y <= y + 1; Y++) for (const j of cel.get(k(X, Y)) || []) if (!visto[j] && dist(p, P[j]) <= d) { visto[j] = 1; fila.push(j) } } r.push(a) });
  return r;
}
function repartir(P, n) {
  const C = [P[0].slice()]; while (C.length < Math.min(n, P.length)) C.push(P.reduce((m, q) => { const d = Math.min(...C.map(c => dist(q, c))); return d > m[0] ? [d, q] : m }, [-1])[1].slice());
  let em = []; for (let vez = 0; vez < 14; vez++) { em = P.map(q => C.reduce((m, c, i) => { const d = dist(q, c); return d < m[0] ? [d, i] : m }, [1e12, 0])[1]); C.forEach((c, i) => { const l = P.filter((_, j) => em[j] == i); if (l.length) { c[0] = l.reduce((s, q) => s + q[0], 0) / l.length; c[1] = l.reduce((s, q) => s + q[1], 0) / l.length } }) }
  return C.map((_, i) => P.filter((_, j) => em[j] == i)).filter(l => l.length);
}
function umaRota(P, forcar) {
  const R = ajuste.alcance, passo = Math.ceil(P.length / 250), cand = P.filter((_, i) => i % passo == 0), cobre = cand.map(c => P.flatMap((q, j) => dist(c, q) <= R ? [j] : [])), falta = new Set(P.keys()); let paradas = [];
  while (falta.size && paradas.length < 40) { let m = -1, q = 0; cobre.forEach((l, i) => { const n = l.reduce((s, j) => s + falta.has(j), 0); if (n > q) { q = n; m = i } }); if (m < 0 || (q < 2 && paradas.length > 1)) break; paradas.push(cand[m].slice(0, 2)); cobre[m].forEach(j => falta.delete(j)) }
  if (forcar) paradas = paradas.slice(0, ajuste.paradas); if (paradas.length < 2) return null;
  let p = ordem(paradas); if (!ajuste.volta && p.length > 2) { let m = 0; p.forEach((q, i) => { if (dist(q, p[(i + 1) % p.length]) > dist(p[m], p[(m + 1) % p.length])) m = i }); p = [...p.slice(m + 1), ...p.slice(0, m + 1)] }
  const r = {p, volta: ajuste.volta}, pega = r => { const t = trechos(r); return P.reduce((s, q) => s + t.some(([a, b]) => aoTrecho(q, a, b) <= R), 0) };
  for (let tem = pega(r); r.p.length > 3;) { const len = tamanho(r); let pior = null; r.p.forEach((_, i) => { const x = {p: r.p.filter((_, j) => j != i), volta: r.volta}, poupa = len - tamanho(x); if (poupa <= 0) return; const n = pega(x), e = (tem - n) / poupa; if (!pior || e < pior.e) pior = {e, x, n} }); if (!pior || pior.e * len >= .35 * tem) break; r.p = pior.x.p; tem = pior.n }
  return r;
}
function rotasDaArea(P) { for (let n = 1; ; n++) { const fim = n >= 12, l = []; let ok = true; for (const parte of n == 1 ? [P] : repartir(P, n)) { if (parte.length < 3) continue; const r = umaRota(parte, fim); if (!r) continue; l.push(r); if (!fim && (tamanho(r) > ajuste.tamanho * 1.15 || r.p.length > ajuste.paradas)) { ok = false; break } } if (ok || fim) return l } }
async function sugerir() {
  const [x0, y0] = noMapa(area.x0, area.y0), [x1, y1] = noMapa(area.x1, area.y1), P = alvos().flatMap(c => c.pts).filter(p => !ajuste.tela || (p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1)), de = id;
  if (P.length < 4) { avisoRota = !alvos().length ? 'Ligue o que você quer juntar.' : ajuste.tela ? 'Há poucos pontos nesta parte do mapa. Afaste um pouco ou use o mapa inteiro.' : 'Há poucos pontos ligados para montar uma rota.'; return }
  calculando = true; avisoRota = ''; montar(); await new Promise(r => setTimeout(r, 40));
  let l = []; for (const a of areas(P, ajuste.salto).filter(a => a.length > 2).sort((a, b) => b.length - a.length)) { l.push(...rotasDaArea(a)); await new Promise(r => setTimeout(r)); if (de != id) { calculando = false; return } }
  l.forEach(r => r.n = soma(rende(r).map(x => x[1]))); l.sort((a, b) => b.n - a.n); const boas = l.filter(r => r.n > 4); calculando = desenhando = false;
  rotas = (boas.length ? boas : l).slice(0, 30).map((r, i) => ({...r, cor: CORES[i % CORES.length]})); ativa = rotas.length ? 0 : -1; if (!rotas.length) avisoRota = 'Não achei uma área com pontos juntos o bastante. Ligue mais coisas ou aumente a distância nos ajustes.'; else if (ajuste.tela) pedir(); else enquadrar(); montar(); const fim = $('mapaCorpo').querySelector('.mapa-salvar'); if (fim) fim.scrollIntoView({block: 'nearest'});
}
const salvas = () => ler('rotas', {})[id] || {}, salvarRotas = o => gravar('rotas', {...ler('rotas', {}), [id]: o});

/* ---------- painel ---------- */
const sinal = c => c.img ? `<img src="${icone(c)}" alt="" loading="lazy" onerror="this.outerHTML='<i></i>'">` : GLIFO[c.id] ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${GLIFO[c.id]}"/></svg>` : '<i></i>';
const quantos = c => { const n = COLETA(c) ? c.pts.filter(p => marcado(c, p)).length : 0; return n ? `${num(n)} de ${num(c.pts.length)}` : num(c.pts.length) };
const chave = c => bt('mapaCamada', c.id, `<span class="sinal">${sinal(c)}</span><span>${esc(c.nome)}<small>${quantos(c)}</small></span>`, 'camada', `style="--c:${c.cor}" aria-pressed="${ligadas.has(c.id)}"`);
const caixa = (k, nome) => `<label class="liga mapa-caixa"><input type="checkbox" data-mapa="${k}" ${guardado()[k] ? 'checked' : ''}><i></i>${nome}</label>`;
function telaCamadas() {
  const grupos = [...new Set(M.camadas.map(c => c.grupo))], achou = Object.keys(ACHAVEL).filter(k => camada(k) && achadosDe(k).size), pegou = Object.keys(colhidos()).length, espera = esperando().length;
  const pe = n => n == 'Exploração' && camada('cubos') ? `<small class="mapa-dica">Clique num cubo, numa pena ou numa masmorra selada para marcar o que já achou.${achou.map(k => ` ${bt('mapaLimpar', k, `Desmarcar ${ACHAVEL[k]}`, 'link')}`).join('')}</small>`
    : n == COLHEITA[0] ? `<small class="mapa-dica">Nestes pontos a planta ou o minério pode nascer, mas nem todos têm ao mesmo tempo. Clique num para marcar “peguei”.${pegou ? ` <b>${pegou} ${pegou == 1 ? 'colhido' : 'colhidos'}${espera ? `, ${espera} contando o tempo` : ''}.</b> ${bt('mapaLimpar', 'colhidos', 'Desmarcar', 'link')}` : ''}</small>` : '';
  return `${FORA_DO_GLOBAL[id] ? `<p class="mapa-fora">${FORA_DO_GLOBAL[id]}</p>` : ''}<div class="fila mapa-atalhos">${bt('mapaPadrao', '', 'Mostrar o padrão', 'link')}${bt('mapaNada', '', 'Esconder tudo', 'link')}</div>`
    + grupos.map(n => { const l = M.camadas.filter(c => c.grupo == n), todas = l.every(c => ligadas.has(c.id)); return `<div class="mapa-grupo"><h4>${n}</h4>${l.length > 1 ? bt('mapaGrupo', n, todas ? 'Esconder' : 'Mostrar tudo', 'link', `aria-label="${todas ? 'Esconder' : 'Mostrar tudo de'} ${n}"`) : ''}</div><div class="camadas duas">${l.map(chave).join('')}</div>${pe(n)}` }).join('')
    + (M.camadas.some(COLETA) ? `<div class="mapa-grupo"><h4>Ao marcar</h4></div>${caixa('esconder', 'Esconder do mapa o que já marquei')}${caixa('toque', 'Marcar com um clique só, sem abrir a ficha')}` : '')
    + '<small class="mapa-creditos">Pontos: allthings.how, aion2pets.app, MetaBot.gg e AION2 Hub. Arte: NCSOFT.</small>';
}
const campoFiltro = dica => `<input id="mapaFiltro" type="search" placeholder="${dica}" aria-label="${dica}" autocomplete="off">`, passa = (...n) => { const b = semAcento(filtro.trim()); return !b || n.some(x => semAcento(x).includes(b)) };
function telaPets() {
  if (!M.pets.length) return `<p class="nota">As fontes não listam nenhum pet em ${esc(M.nome)}. Eles nascem em Verteron, Altgard e Reshanta: troque de mapa no alto.</p>`;
  const tem = tenho(), n = x => M.pets.filter(p => !x || p.g == x).length;
  return `<p class="nota">Cada monstro da lista dá 1 alma do pet. 25 almas levam ao nível 2 e mais 75, ao 3. Clique no pet para ver onde matar.</p>
    <div class="chips mapa-tipos">${['', ...Object.keys(TIPOS).filter(n)].map(x => bt('mapaGenero', x, `${x || 'Todos'} <small>${n(x)}</small>`, `mini ${genero == x ? '' : 'fraco'}`, `aria-pressed="${genero == x}"`)).join('')}</div>${genero ? `<p class="nota">${genero} no nível 3 dá ${TIPOS[genero][1]}.</p>` : ''}
    ${campoFiltro('Filtrar por pet, monstro ou lugar')}<div class="mapa-ordem"><span class="troca">${[[false, 'Por nível'], [true, 'Por nome']].map(([x, t]) => bt('mapaOrdem', +x, t, porNome == x ? 'sel' : '', `aria-pressed="${porNome == x}"`)).join('')}</span><small>${M.pets.filter(p => tem.has(p.s)).length} de ${M.pets.length} marcados</small></div>${caixa('semTenho', 'Esconder os que já completei')}<div id="mapaLista"></div>`;
}
function listaPets() {
  const tem = tenho(), l = M.pets.filter(p => (!genero || p.g == genero) && !(guardado().semTenho && tem.has(p.s)) && passa(p.n, ...p.m.flatMap(([n]) => [n, M.lugarDe[n] || '']))), nv = p => p.m[0][1] || 999; if (!porNome) l.sort((a, b) => nv(a) - nv(b));
  return l.length ? l.map(p => {
    const sel = escolhidos.some(e => e.k == 'pet:' + p.s), [m, n] = p.m[0], ja = tem.has(p.s), linha = ([m, n]) => `<li><span>${esc(comNivel(m, n))}</span><small>${esc(M.lugarDe[m] || '')}</small></li>`;
    return `<div class="pet ${ja ? 'ja' : ''}" style="--c:${(TIPOS[p.g] || ['#fff'])[0]}">${bt('mapaPet', p.s, `<img src="${esc(petImg(p))}" alt="" loading="lazy"><span><b>${esc(p.n)}</b><small>${esc(comNivel(m, n))}${p.m.length > 1 ? ` e mais ${p.m.length - 1}` : ''}</small></span>`, '', `aria-pressed="${sel}"`)}${bt('mapaTenho', p.s, '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>', 'pet-ok', `aria-pressed="${ja}" aria-label="Já completei ${esc(p.n)}" title="Já completei"`)}${sel ? `<ul><li><small>${p.g} · nível 3 dá ${(TIPOS[p.g] || ['', ''])[1]}</small></li>${p.m.map(linha).join('')}</ul>` : ''}</div>`;
  }).join('') : `<p class="nota">${filtro ? 'Nenhum pet com esse nome.' : 'Nenhum pet para mostrar.'}</p>`;
}
function telaMonstros() {
  const itens = Object.keys(M.itens), l = item[0] ? M.itens[item[0]] : [], faixas = [...new Set(l.map(x => x[1]))].sort((a, b) => b - a);
  return (itens.length ? `<h4>Quem solta</h4><div class="chips">${itens.map(n => bt('mapaItem', n, esc(n), `mini ${item[0] == n ? '' : 'fraco'}`, `aria-pressed="${item[0] == n}"`)).join('')}</div>${l.length ? `<label class="mapa-faixa">Chance de <select data-mapa="chance">${faixas.map(f => `<option value="${f}" ${f == item[1] ? 'selected' : ''}>${num(f)}% ou mais</option>`).join('')}</select> <small>${l.filter(x => x[1] >= item[1]).length} monstros</small></label>` : ''}` : '')
    + `<h4>Todos os monstros <small>${M.monstros.length}</small></h4>${campoFiltro('Filtrar por monstro ou lugar')}<div id="mapaLista"></div>`;
}
const listaMonstros = () => M.monstros.filter(([n, , z]) => passa(n, z)).map(([n, p, z]) => bt('mapaMonstro', n, `<b>${esc(n)}</b><small>${esc([z, `${p.length} ${p.length > 1 ? 'pontos' : 'ponto'}`].filter(Boolean).join(' · '))}</small>`, 'bicho', `aria-pressed="${escolhidos.some(e => e.k == 'monstro:' + n)}"`)).join('') || '<p class="nota">Nenhum monstro com esse nome.</p>';
function telaRota() {
  const r = rotas[ativa], ganha = r && r.p.length > 1 ? rende(r) : [], ligavel = M.camadas.filter(COLETA), g = Object.keys(salvas()), regua = (k, nome, a, b, p) => `<label>${nome} <output>${ajuste[k]}</output><input type="range" data-mapa="${k}" min="${a}" max="${b}" step="${p}" value="${ajuste[k]}"></label>`, par = (k, sim, nao) => `<span class="troca">${[[true, sim], [false, nao]].map(([x, n]) => bt('mapaAjuste', `${k}:${+x}`, n, ajuste[k] == x ? 'sel' : '', `aria-pressed="${ajuste[k] == x}"`)).join('')}</span>`;
  return `<p class="nota">Escolha o que juntar e o Illume liga os pontos num caminho curto. O que você já marcou fica de fora.</p>${ligavel.length ? `<div class="camadas duas">${ligavel.map(c => chave(c)).join('')}</div>` : ''}${escolhidos.length ? `<small>Também entram: ${esc(escolhidos.map(e => e.nome).join(', '))}.</small>` : ''}
    <div class="mapa-modo">${par('tela', 'O que está na tela', 'Mapa inteiro')}${par('volta', 'Dar a volta', 'Só ida')}</div>
    <div class="fila">${bt('mapaSugerir', '', calculando ? 'Calculando…' : 'Sugerir rotas', '', calculando ? 'disabled' : '')}${bt('mapaDesenhar', '', desenhando ? 'Terminar' : 'Desenhar à mão', desenhando ? '' : 'fraco', `aria-pressed="${desenhando}"`)}</div>
    ${avisoRota ? `<p class="falta" role="alert">${esc(avisoRota)}</p>` : ''}${desenhando ? '<p class="nota">Clique no mapa para pôr as paradas, na ordem.</p>' : ''}
    ${rotas.length ? `<h4>${rotas.length > 1 ? `${rotas.length} rotas` : 'Sua rota'}</h4><div class="chips">${rotas.map((r, i) => bt('mapaRota', i, `<i style="background:${r.cor}"></i>${i + 1}`, `mini rota ${i == ativa ? '' : 'fraco'}`, `aria-pressed="${i == ativa}" aria-label="Rota ${i + 1}"`)).join('')}</div>` : ''}
    ${r ? `<div class="mapa-rende"><b>Rota ${ativa + 1}: ${r.p.length} ${r.p.length == 1 ? 'parada' : 'paradas'}</b>${ganha.length ? ganha.map(([n, q]) => `<div class="li"><span>${esc(n)}</span><b>${q}</b></div>`).join('') : '<small>Nenhum ponto ligado perto do caminho.</small>'}</div>
      <div class="fila">${r.minha ? bt('mapaDesfaz', '', 'Tirar a última', 'mini fraco') : ''}${bt('mapaApagaRota', '', 'Apagar esta', 'mini fraco')}${rotas.length > 1 ? bt('mapaApagaTodas', '', 'Apagar todas', 'mini fraco') : ''}</div>
      <div class="fila mapa-salvar"><input id="mapaNome" placeholder="Nome para guardar" aria-label="Nome para guardar" maxlength="40">${bt('mapaSalvar', '', 'Guardar', 'mini')}</div>` : ''}
    ${g.length ? `<h4>Guardadas</h4>${g.map(n => `<div class="li"><span>${bt('mapaAbreRota', n, esc(n), 'link')}</span>${bt('mapaTiraRota', n, '×', 'mini fraco', `aria-label="Apagar ${esc(n)}"`)}</div>`).join('')}` : ''}
    <details><summary>Ajustes da rota</summary>${regua('alcance', 'Distância até o ponto', 20, 150, 10)}${regua('paradas', 'Paradas por rota', 3, 12, 1)}${regua('tamanho', 'Tamanho da rota', 500, 4000, 100)}${regua('salto', 'Distância entre as áreas', 100, 600, 20)}<small>Valem na próxima sugestão.</small></details>`;
}
/* a ficha do ponto clicado. O tempo de renascimento é da pessoa: nenhuma fonte publica esse número */
function telaFicha(f) {
  const c = f.c && camada(f.c), ja = c && marcado(c, f.p), k = c && `${c.id}:${chavePonto(f.p)}`, solta = f.monstro ? Object.entries(M.itens).flatMap(([n, l]) => l.filter(x => x[0] == f.monstro).map(x => `${n} ${num(x[1])}%`)) : [], almas = f.monstro ? M.pets.filter(p => p.m.some(x => x[0] == f.monstro)).map(p => p.n) : [];
  return `<button type="button" class="mini fraco" data-a="mapaFecha" aria-label="Fechar">×</button><b>${esc(f.nome)}</b>${f.sub ? `<small>${esc(f.sub)}</small>` : ''}${f.nota ? `<small>${esc(f.nota)}</small>` : ''}${almas.length ? `<small>Alma de: ${esc(almas.join(', '))}</small>` : ''}${solta.length ? `<small>Solta: ${esc(solta.join(', '))}</small>` : ''}
    ${!c ? '' : colhe(c) ? `${ja && falta(c, f.p) < Infinity ? '<small class="bom">Volta em <span id="mapaResta"></span></small>' : ''}${bt('mapaMarca', k, ja ? 'Não peguei' : 'Peguei agora', `mini ${ja ? 'fraco' : ''}`)}<label class="mapa-tempo">Renasce em <input id="mapaTempo" type="number" inputmode="numeric" min="1" max="1440" data-camada="${c.id}" value="${tempos()[c.id] || ''}" placeholder="?"> min</label>${tempos()[c.id] ? '' : `<small>O Illume ainda não sabe esse tempo. Quando você souber, escreva aqui: vale para todo ponto de ${esc(c.nome)}.</small>`}` : bt('mapaMarca', k, ja ? 'Desmarcar' : 'Marcar como achado', `mini ${ja ? 'fraco' : ''}`)}${f.parada >= 0 ? bt('mapaTiraParada', f.parada, 'Tirar esta parada', 'mini fraco') : ''}`;
}
const PARTES = {camadas: ['Mostrar', telaCamadas], pets: ['Pets', telaPets, listaPets], monstros: ['Monstros', telaMonstros, listaMonstros], rota: ['Rota', telaRota]};
function telaBusca() { const l = achar($('mapaBusca').value); return !l ? '' : l.length ? l.map(x => bt('mapaPega', x[3], `<b>${esc(x[1])}</b><small>${esc(x[2])}</small>`, 'mapa-achado')).join('') : '<p class="nota">Nada com esse nome neste mapa.</p>' }
const capa = k => `style="--capa:url(${SITE}maps/${k}-thumb.jpg)"`, desenhoBt = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const telaMapas = () => MAPAS.map(([n, l]) => `<section><h4>${n}</h4>${l.map(([k, t]) => bt('mapaIr', k, `<b>${t}</b>${k == id ? '<small>aberto agora</small>' : FORA_DO_GLOBAL[k] ? '<small>ainda não no Global</small>' : ''}`, 'mapa-capa', `${capa(k)} ${k == id ? 'aria-current="true"' : ''}`)).join('')}</section>`).join('');

/* a moldura não muda: assim o canvas continua o mesmo entre um desenho e outro */
const moldura = () => `<section class="atlas" aria-label="Mapa de Atreia"><div class="mapa-barra" id="mapaBarra"><button type="button" class="mapa-capa" id="mapaQual" data-a="mapaEscolher" aria-controls="mapaMapas"></button><button type="button" class="fraco" id="mapaAbre" data-a="mapaPainel" aria-controls="mapaPainel"></button></div>
  <div id="mapaMapas" role="group" aria-label="Escolher o mapa" hidden></div>
  <aside class="mapa-painel" id="mapaPainel" aria-label="O que mostrar no mapa"><div class="mapa-busca"><input id="mapaBusca" type="search" placeholder="Buscar lugar, monstro, pet ou loja" aria-label="Buscar lugar, monstro, pet ou loja" autocomplete="off"><div id="mapaAchou"></div></div><div id="mapaPartes"></div><div id="mapaCorpo"></div></aside>
  <div class="mapa-tela"><canvas id="mapaCanvas" tabindex="0" role="img" aria-label="Mapa. Arraste para mover e use a roda do mouse para aproximar. No teclado: setas, mais, menos e zero"></canvas></div><div id="mapaSel"></div><div class="mapa-zoom">${[['1.5', 'Aproximar', 'M12 5v14M5 12h14'], ['0.667', 'Afastar', 'M5 12h14'], ['0', 'Ver o mapa todo', 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5']].map(([z, n, d]) => bt('mapaZoom', z, desenhoBt(d), 'fraco', `aria-label="${n}" title="${n}"`)).join('')}</div><div id="mapaFicha" hidden></div><div id="mapaAviso"></div><small class="mapa-fonte">Pontos: allthings.how, aion2pets.app, MetaBot.gg e AION2 Hub. Arte: NCSOFT</small></section>`;
/* troca o conteúdo sem perder o foco: quem usa o teclado continua no mesmo botão ou campo */
function repintar(k, html) {
  const a = document.activeElement, dentro = a && a.closest && a.closest('#' + k), {a: acao, v: valor} = dentro ? a.dataset : {}, campo = dentro && a.id; pintar(k, html); if (!dentro || a.isConnected) return;
  const n = campo ? $(campo) : [...$(k).querySelectorAll('[data-a]')].find(b => b.dataset.a == acao && b.dataset.v == valor); (n || $('mapaCanvas')).focus({preventScroll: true});
}
function pintarLista() { const f = PARTES[parte][2]; if (M && f && $('mapaLista')) repintar('mapaLista', f()) }
function montar() {
  const c = $('mapaCanvas'); if (!c) return;
  if (c != cv) { cv = c; g = c.getContext('2d'); W = H = 0; ['mapaQual', 'mapaAbre', 'mapaMapas', 'mapaAchou', 'mapaPartes', 'mapaCorpo', 'mapaLista', 'mapaSel', 'mapaFicha', 'mapaAviso'].forEach(k => delete pintado[k]); ligarGestos(c) }
  if (!id) { const de = D ? faccao() : ''; abrirMapa(guardado().id || (/asmo/i.test(de) ? 'altgard' : 'verteron')); return }
  const [lado, , nome] = MAPAS.flatMap(([f, l]) => l.map(x => [f, ...x])).find(x => x[1] == id), aberto = painelAberto(), at = c.closest('.atlas'), qual = $('mapaQual'), abre = $('mapaAbre');
  pintar('mapaQual', `<small>${lado}</small><b>${nome}</b><span>Trocar ${desenhoBt('M6 9l6 6 6-6')}</span>`); qual.style.setProperty('--capa', `url(${SITE}maps/${id}-thumb.jpg)`); qual.setAttribute('aria-expanded', escolhendo);
  pintar('mapaAbre', desenhoBt(aberto ? 'M15 6l-6 6 6 6' : 'M4 6h16M4 12h16M4 18h16') + (aberto ? 'Recolher' : 'Abrir painel')); abre.setAttribute('aria-expanded', aberto);
  $('mapaMapas').hidden = !escolhendo; if (escolhendo) repintar('mapaMapas', telaMapas());
  $('mapaPainel').hidden = !aberto; at.classList.toggle('aberto', aberto); medir();
  repintar('mapaPartes', Object.entries(PARTES).map(([k, [n]]) => bt('mapaParte', k, n, parte == k ? 'sel' : '', `aria-pressed="${parte == k}"`)).join(''));
  const corpo = $('mapaCorpo'), titulo = $('mapaNome'), escrito = titulo && titulo.value, abertos = [...corpo.querySelectorAll('details')].some(d => d.open), rolou = corpo.scrollTop, antes = pintado.mapaCorpo;
  repintar('mapaCorpo', M ? PARTES[parte][1]() : erro ? '' : '<p class="nota">Abrindo o mapa…</p>'); if (pintado.mapaCorpo !== antes) delete pintado.mapaLista; pintarLista();
  if (escrito && $('mapaNome')) $('mapaNome').value = escrito; if (abertos && corpo.querySelector('details')) corpo.querySelector('details').open = true; if ($('mapaFiltro') && $('mapaFiltro').value != filtro) $('mapaFiltro').value = filtro; corpo.scrollTop = rolou;
  pintar('mapaAchou', M ? telaBusca() : '');
  repintar('mapaSel', escolhidos.map(e => bt('mapaTira', e.k, `${e.img ? `<img src="${esc(e.img)}" alt="">` : '<i></i>'}${esc(e.nome)} <small>${e.pts.length}</small> ×`, 'mini fraco', `style="--c:${e.cor}" aria-label="Tirar ${esc(e.nome)} do mapa"`)).join(''));
  $('mapaFicha').hidden = !ficha; repintar('mapaFicha', ficha ? telaFicha(ficha) : ''); contar();
  pintar('mapaAviso', erro ? `<div class="painel"><p>${esc(erro)}</p>${bt('mapaIr', id, 'Tentar de novo', 'mini')}</div>` : imgErro > 5 && !imgOk ? '<div class="painel sem-foto"><p>A imagem do mapa não chegou. Confira a internet; os pontos continuam funcionando.</p></div>' : '');
  c.classList.toggle('pondo', desenhando); pedir();
}
/* o relógio das plantas: só trabalha com a aba aberta e alguma contando */
function contar() { const r = $('mapaResta'); if (r && ficha && ficha.c) r.textContent = emMin(falta(camada(ficha.c), ficha.p) ?? 0) }
setInterval(() => { if (aba != 'Mapa' || document.hidden || !M || !$('mapaCanvas') || !esperando().length) return; if (renascer()) montar(); else { contar(); pedir() } }, 1000);

const ACOES = {
  mapaIr: k => { if (escolhendo) { escolhendo = false; $('mapaQual').focus({preventScroll: true}) } if (k != id || erro) abrirMapa(k) }, mapaParte: k => { if (parte != k) filtro = ''; parte = k; if (k != 'rota') desenhando = false; $('mapaCorpo').scrollTop = 0 },
  mapaEscolher: () => { escolhendo = !escolhendo; montar(); if (escolhendo) ($('mapaMapas').querySelector('[aria-current]') || $('mapaMapas').querySelector('button')).focus({preventScroll: true}); return false }, mapaPainel: () => { guardar({painel: !painelAberto()}); escolhendo = false }, mapaZoom: f => { +f ? aproximar(+f) : enquadrar(); return false },
  mapaCamada: k => ligar(k), mapaPadrao: () => { ligadas = new Set(padrao()); salvarLigadas() }, mapaNada: () => { ligadas.clear(); salvarLigadas() },
  mapaGrupo: n => { const l = M.camadas.filter(c => c.grupo == n), todas = l.every(c => ligadas.has(c.id)); l.forEach(c => todas ? ligadas.delete(c.id) : ligadas.add(c.id)); salvarLigadas() },
  mapaMarca: k => { const [c, p] = k.split(':'); marcar(camada(c), p); if (!colhe(camada(c)) || tempos()[c]) ficha = null }, mapaLimpar: k => k == 'colhidos' ? salvarColhidos({}) : salvarAchados(k, []), mapaFecha: () => { ficha = null },
  mapaPega: k => { pegar(k); $('mapaBusca').value = '' }, mapaTira: k => { escolhidos = escolhidos.filter(e => e.k != k); if (k.startsWith('item:')) item = ['', 0] },
  mapaPet: s => { const k = 'pet:' + s; escolhidos.some(e => e.k == k) ? ACOES.mapaTira(k) : pegar(k) }, mapaGenero: x => { genero = x }, mapaOrdem: x => { porNome = !!+x }, mapaTenho: s => { const t = new Set(tenho()); t.delete(s) || t.add(s); gravar('petsTenho', [...t]); marcas = {} },
  mapaMonstro: n => { const k = 'monstro:' + n; escolhidos.some(e => e.k == k) ? ACOES.mapaTira(k) : pegar(k) },
  mapaItem: n => { const era = item[0] == n; ACOES.mapaTira('item:' + item[0]); if (!era) { item = [n, 0]; porItem(Math.max(...M.itens[n].map(x => x[1]))) } },
  mapaAjuste: x => { const [k, s] = x.split(':'); ajuste[k] = !!+s; if (k == 'volta' && rotas[ativa]) rotas[ativa].volta = ajuste.volta }, mapaSugerir: () => { sugerir() },
  mapaDesenhar: () => { desenhando = !desenhando; avisoRota = ''; ficha = null; if (desenhando && !(rotas[ativa] && rotas[ativa].minha)) novaRota(); if (!desenhando && rotas[ativa] && !rotas[ativa].p.length) ACOES.mapaApagaRota() },
  mapaRota: i => { ativa = +i; mostrarTudo(rotas[ativa].p.length ? rotas[ativa].p : [[v.x, v.y]]) }, mapaDesfaz: () => { rotas[ativa].p.pop(); ficha = null }, mapaTiraParada: i => { rotas[ativa].p.splice(i, 1); rotas[ativa].minha = true; ficha = null },
  mapaApagaRota: () => { rotas.splice(ativa, 1); ativa = Math.min(ativa, rotas.length - 1); ficha = null; if (!rotas.length) desenhando = false }, mapaApagaTodas: () => { rotas = []; ativa = -1; desenhando = false; ficha = null },
  mapaSalvar: () => { const n = $('mapaNome').value.trim(); if (!n) { $('mapaNome').focus(); return false } salvarRotas({...salvas(), [n]: rotas.filter(r => r.p.length > 1).map(r => ({p: r.p, volta: r.volta}))}); $('mapaNome').value = ''; avisar(`Rota "${n}" guardada.`) },
  mapaAbreRota: n => { rotas = salvas()[n].map((r, i) => ({p: r.p.map(q => [...q]), volta: r.volta, cor: CORES[i % CORES.length], minha: true})); ativa = rotas.length ? 0 : -1; desenhando = false; if (rotas.length) mostrarTudo(rotas.flatMap(r => r.p)) },
  mapaTiraRota: n => { const o = {...salvas()}; delete o[n]; salvarRotas(o) },
};
function porItem(min) { item[1] = min; escolhidos = escolhidos.filter(e => !e.k.startsWith('item:')); escolher('item:' + item[0], item[0], 'solta ' + item[0], M.itens[item[0]].filter(x => x[1] >= min).flatMap(([n, q]) => (M.monstro[n] || []).map(p => [p[0], p[1], `${n} · ${num(q)}%`, n]))) }
document.addEventListener('input', e => { if (e.target.id == 'mapaBusca') pintar('mapaAchou', M ? telaBusca() : ''); else if (e.target.id == 'mapaFiltro') { filtro = e.target.value; pintarLista() } const k = e.target.dataset.mapa; if (k in ajuste && e.target.type == 'range') { ajuste[k] = +e.target.value; e.target.previousElementSibling.textContent = e.target.value } });
document.addEventListener('change', e => {
  const k = e.target.dataset.mapa; if (k == 'chance') { porItem(+e.target.value); montar() } else if (k && e.target.type == 'checkbox') { guardar({[k]: e.target.checked}); montar() }
  else if (e.target.id == 'mapaTempo') { const n = Math.min(1440, Math.max(0, Math.round(+e.target.value || 0))); guardar({tempos: {...tempos(), [e.target.dataset.camada]: n}}); marcas = {}; renascer(); montar() }
});
document.addEventListener('keydown', e => {
  if (aba != 'Mapa') return;
  if (e.target.id == 'mapaBusca' && e.key == 'Enter') { const b = $('mapaAchou').querySelector('button'); if (b) b.click() }
  else if (e.key == 'Escape' && escolhendo) { escolhendo = false; montar(); $('mapaQual').focus({preventScroll: true}) }
  else if (e.key == 'Escape' && ficha) { ficha = null; montar() }
});
addEventListener('storage', () => { marcas = {} }); // outra aba do Illume marcou alguma coisa
document.addEventListener('pointerdown', e => { if (escolhendo && !e.target.closest('#mapaMapas,#mapaQual')) { escolhendo = false; montar() } });
/* as capas dos mapas que já estão no Global, para o Início */
const vitrine = acao => MAPAS.flatMap(x => x[1]).filter(([k]) => !FORA_DO_GLOBAL[k]).map(([k, t]) => bt(acao, k, `<b>${t}</b>`, 'mapa-capa', capa(k))).join('');
return {tela: moldura, montar, vitrine, ACOES};
})();
