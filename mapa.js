'use strict';
/* ---------- aba Mapa ----------
   Os pontos estão em dados/mapas (allthings.how, aion2pets.app e AION2 Hub). As imagens vêm do site do guia, para o Illume continuar leve.
   O desenho é um canvas só: pedaços do mapa, nomes, pontos e rotas. O painel ao lado escolhe o que aparece. */
const MAPA = (() => {
const SITE = 'https://er4z13l.github.io/guia-aion2/assets/', LADO = 256;
const MAPAS = [['Elyos', [['verteron', 'Verteron'], ['poeta', 'Poeta']]], ['Asmodianos', [['altgard', 'Altgard'], ['ishalgen', 'Ishalgen']]], ['Reshanta', [['lower-reshanta', 'Lower'], ['middle-reshanta', 'Middle']]]];
const CORES = ['#ff5ca8', '#5cd1ff', '#ffd25c', '#8cff5c', '#c08cff', '#ff8c5c', '#5cffc0', '#ff5c5c'], GENEROS = {Fera: '#ff8c5c', Cogni: '#5cd1ff', Natura: '#8cff5c', Varian: '#c08cff', Special: '#ffd25c'};
/* desenho das camadas que não têm ícone do jogo */
const FOLHA = 'M5 19c0-9 5-14 14-14 0 9-5 14-14 14zM5 19l7-7', GLIFO = {
  asvata: FOLHA, ohkra: FOLHA, conide: FOLHA, bau: 'M4 10h16v9H4zM4 10l2-5h12l2 5M10 13h4', aneis: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  selada: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3', chefe: 'M4 18h16M4 18L3 7l5 4 4-6 4 6 5-4-1 11', nomeado: 'M12 3l2.6 5.8 6.4.7-4.8 4.2 1.4 6.3L12 16.8 6.4 20l1.4-6.3L3 9.500l6.400-.7z'};
const dados = {}, vistas = {}, fotos = new Map(), carimbos = new Map();
let id = '', M = null, erro = '', cv = null, g = null, W = 0, H = 0, dpr = 1, v = {x: 0, y: 0, k: 1}, enquadrado = true, quadro = 0, imgOk = 0, imgErro = 0;
let ligadas = new Set(), parte = 'camadas', genero = '', perto = null, ficha = null, escolhidos = [], item = ['', 0];
let rotas = [], ativa = -1, desenhando = false, calculando = false, avisoRota = '', ajuste = {alcance: 60, paradas: 8, tamanho: 1500, salto: 300, volta: true, tela: false};

/* ---------- guardado neste PC: último mapa, o que estava ligado, cubos achados e rotas ---------- */
const guardado = () => ler('mapa', {}), guardar = o => gravar('mapa', {...guardado(), ...o});
const cubos = () => new Set(ler('cubos', {})[id] || []), nomeCubo = p => p[0] + ',' + p[1];
function marcarCubo(k) { const s = cubos(); s.delete(k) || s.add(k); gravar('cubos', {...ler('cubos', {}), [id]: [...s]}) }
const camada = k => M && M.camadas.find(c => c.id == k), padrao = () => M.camadas.filter(c => c.on).map(c => c.id);

async function abrirMapa(novo) {
  if (id) vistas[id] = enquadrado ? null : {...v};
  id = novo; erro = ''; M = dados[id] || null; ficha = perto = null; escolhidos = []; rotas = []; ativa = -1; desenhando = false; avisoRota = ''; item = ['', 0]; genero = ''; guardar({id});
  if ($('mapaBusca')) $('mapaBusca').value = '';
  if (!M) {
    montar();
    try { const m = await json(`dados/mapas/${novo}.json`); preparar(m); dados[novo] = m } catch (e) { if (id == novo) { erro = e.message; montar() } return }
    if (id != novo) return; M = dados[novo];
  }
  ligadas = new Set((guardado().ligadas || {})[id] || padrao());
  if (vistas[id]) { v = {...vistas[id]}; enquadrado = false } else enquadrar();
  montar();
}
/* a máscara diz quais pedaços do mapa existem em cada nível de aproximação */
function preparar(m) { m.mascara = {}; for (const [z, [c, l, b]] of Object.entries(m.partes)) m.mascara[z] = {c, l, b: Uint8Array.from(atob(b), x => x.charCodeAt(0))}; m.monstro = Object.fromEntries(m.monstros) }
const existe = (z, x, y) => { const m = M.mascara[z]; if (!m || x < 0 || y < 0 || x >= m.c || y >= m.l) return false; const i = y * m.c + x; return !!(m.b[i >> 3] & 1 << (i & 7)) };

/* ---------- posição e aproximação ---------- */
const cabe = () => Math.min(W / (M.box[2] - M.box[0]), H / (M.box[3] - M.box[1])) || .1, zoom = () => v.k / cabe();
const naTela = (x, y) => [(x - v.x) * v.k + W / 2, (y - v.y) * v.k + H / 2], noMapa = (sx, sy) => [(sx - W / 2) / v.k + v.x, (sy - H / 2) / v.k + v.y];
const prender = () => { const [a, b, c, d] = M.box; v.k = Math.min(Math.max(cabe() * 5, 2), Math.max(cabe() * .85, v.k)); v.x = Math.min(c, Math.max(a, v.x)); v.y = Math.min(d, Math.max(b, v.y)) };
function enquadrar() { if (!M) return; const [a, b, c, d] = M.box; v = {x: (a + c) / 2, y: (b + d) / 2, k: cabe()}; enquadrado = true; pedir() }
function aproximar(f, sx = W / 2, sy = H / 2) { const [x, y] = noMapa(sx, sy); enquadrado = false; v.k *= f; prender(); v.x = x - (sx - W / 2) / v.k; v.y = y - (sy - H / 2) / v.k; prender(); pedir() }
/* vai até o lugar com um movimento curto */
function irAte(x, y, k) {
  const de = {...v}, ate = {x, y, k}, t0 = performance.now(), dura = matchMedia('(prefers-reduced-motion:reduce)').matches || document.hidden ? 0 : 350; enquadrado = false; const vez = irAte.vez = (irAte.vez || 0) + 1;
  const passo = () => { if (vez != irAte.vez || !M) return; const t = dura ? Math.min(1, (performance.now() - t0) / dura) : 1, s = 1 - (1 - t) ** 3; v = {x: de.x + (ate.x - de.x) * s, y: de.y + (ate.y - de.y) * s, k: de.k * (ate.k / de.k) ** s}; prender(); desenho(); if (t < 1) requestAnimationFrame(passo) };
  passo();
}
function mostrarTudo(pts) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), a = Math.min(...xs), c = Math.max(...xs), b = Math.min(...ys), d = Math.max(...ys);
  irAte((a + c) / 2, (b + d) / 2, Math.min(cabe() * 4, Math.max(cabe(), .8 * Math.min(W / Math.max(c - a, 60), H / Math.max(d - b, 60)))));
}

/* ---------- desenho ---------- */
const pedir = () => { if (!quadro) quadro = requestAnimationFrame(() => { quadro = 0; desenho() }) };
function foto(url) {
  let i = fotos.get(url);
  if (!i) {
    i = new Image(); i.decoding = 'async'; i.onload = () => { i.pronta = true; imgOk++; carimbos.clear(); pedir() }; i.onerror = () => { i.falhou = true; if (++imgErro == 6 && !imgOk) montar() }; i.src = url; fotos.set(url, i);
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
  g.globalCompositeOperation = 'multiply'; g.fillStyle = /poeta|ishalgen/.test(id) ? '#d5def2' : '#8fa5cd'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; // a noite do Illume sobre o pergaminho
}
/* cada ponto é um carimbo já pronto: assim milhares deles não pesam */
function carimbo(chave, r, cor, img, glifo, forte) {
  const k = [chave, r, forte].join(), ja = carimbos.get(k); if (ja) return ja;
  const c = document.createElement('canvas'), l = r + 4, q = c.getContext('2d'); c.width = c.height = 2 * l * dpr; q.scale(dpr, dpr); q.translate(l, l);
  q.beginPath(); q.arc(0, 0, r, 0, 7); q.fillStyle = img || glifo ? '#070d16ee' : cor; q.shadowColor = '#000a'; q.shadowBlur = 3; q.fill(); q.shadowBlur = 0;
  if (img && img.pronta) { q.save(); q.beginPath(); q.arc(0, 0, r - 1, 0, 7); q.clip(); q.drawImage(img, -r + 1, -r + 1, 2 * r - 2, 2 * r - 2); q.restore() }
  else if (glifo) { const e = r / 15; q.save(); q.scale(e, e); q.translate(-12, -12); q.strokeStyle = cor; q.lineWidth = 2; q.lineJoin = q.lineCap = 'round'; q.stroke(new Path2D(glifo)); q.restore() }
  q.beginPath(); q.arc(0, 0, r, 0, 7); q.strokeStyle = forte ? '#fff' : cor; q.lineWidth = forte ? 2.5 : img || glifo ? 1.8 : 1; q.stroke();
  carimbos.set(k, c); return c;
}
const figura = c => c.img ? foto(`${SITE}icons/${c.img}.webp`) : null;
/* de longe, camada com muitos pontos vira bolinha; de perto, ícone */
const raio = c => { const z = zoom(); return c.id == 'spots' ? (z < 2.2 ? 1.5 : 3) : c.pts.length > 100 && z < 2 ? 3 : c.pts.length > 300 && z < 3.2 ? 4 : z < 1.6 ? 9 : 13 };
function visiveis(pts, f, folga = 16) { const [x0, y0] = noMapa(-folga, -folga), [x1, y1] = noMapa(W + folga, H + folga); for (const p of pts) if (p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1) f(p, ...naTela(p[0], p[1])) }
const pintarPonto = (c, sx, sy) => { const l = c.width / dpr; g.drawImage(c, sx - l / 2, sy - l / 2, l, l) };
function desenho() {
  if (!g || !W) return; g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!M) { g.fillStyle = '#0a121e'; g.fillRect(0, 0, W, H); return }
  if (enquadrado) { const [a, b, c, d] = M.box; v = {x: (a + c) / 2, y: (b + d) / 2, k: cabe()} }
  terreno(); const achados = cubos();
  for (const c of [...M.camadas].filter(c => ligadas.has(c.id)).sort((a, b) => b.pts.length - a.pts.length)) {
    const r = raio(c), s = carimbo(c.id, r, c.cor, r > 5 && figura(c), r > 5 && GLIFO[c.id]);
    visiveis(c.pts, (p, sx, sy) => { const ja = c.id == 'cubos' && achados.has(nomeCubo(p)); if (ja) g.globalAlpha = .35; pintarPonto(s, sx, sy); g.globalAlpha = 1 });
  }
  for (const e of escolhidos) { const r = e.img ? (zoom() < 1.6 ? 10 : 14) : zoom() < 1.6 && e.pts.length > 60 ? 4 : 6, s = carimbo(e.k, r, e.cor, e.img && foto(e.img), ''); visiveis(e.pts, (p, sx, sy) => pintarPonto(s, sx, sy)) }
  desenhoRotas(); nomes();
  if (perto) { const [sx, sy] = naTela(perto.p[0], perto.p[1]); g.beginPath(); g.arc(sx, sy, perto.r + 3, 0, 7); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); etiqueta(perto.nome, sx, sy - perto.r - 12) }
  posicionarFicha();
}
function letra(t, x, y, cor, tam, fonte) { g.font = `600 ${tam}px ${fonte}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 3.5; g.strokeStyle = '#070d16d9'; g.strokeText(t, x, y); g.fillStyle = cor; g.fillText(t, x, y) }
function etiqueta(t, x, y) { g.font = '600 12.5px "Segoe UI",sans-serif'; const l = g.measureText(t).width + 14; x = Math.min(W - l / 2 - 4, Math.max(l / 2 + 4, x)); y = Math.max(14, y); g.fillStyle = '#070d16f0'; g.strokeStyle = '#7ebeff66'; g.lineWidth = 1; g.beginPath(); g.roundRect(x - l / 2, y - 11, l, 22, 6); g.fill(); g.stroke(); g.fillStyle = '#eaf1f8'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y + .5) }
/* nomes: as regiões sempre; os locais exatos, só de perto. Nenhum cobre outro */
function nomes() {
  const postos = [], z = zoom();
  for (const [n, x, y, grande] of [...M.lugares].sort((a, b) => b[3] - a[3])) {
    if (!grande && z < 3) continue; const [sx, sy] = naTela(x, y), l = n.length * (grande ? 4.1 : 3.4) + 4; if (sx < -l || sx > W + l || sy < -9 || sy > H + 9) continue;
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
  let melhor = null, d = folga; const ver = (pts, r, faz) => visiveis(pts, (p, x, y) => { const e = Math.hypot(x - sx, y - sy) - Math.min(r, 8); if (e < d) { d = e; melhor = {p, r, ...faz(p)} } });
  for (const e of escolhidos) ver(e.pts, e.img ? 14 : 6, p => ({nome: p[2] || e.nome, sub: e.sub, k: e.k}));
  for (const c of M.camadas) if (ligadas.has(c.id) && c.id != 'spots') ver(c.pts, raio(c), p => ({nome: typeof p[2] == 'string' ? p[2] : c.id == 'cubos' ? 'Cubo escondido' : c.nome, sub: typeof p[2] == 'string' && p[2] != c.nome ? c.nome : c.id == 'cubos' ? `Aparece em 1 de ${p[2]} locais possíveis` : '', cubo: c.id == 'cubos' ? nomeCubo(p) : ''}));
  return melhor;
}
const acharParada = (sx, sy) => rotas[ativa] ? rotas[ativa].p.findIndex(q => { const [x, y] = naTela(q[0], q[1]); return Math.hypot(x - sx, y - sy) < 13 }) : -1;
function acharRota(sx, sy) { const p = noMapa(sx, sy); return rotas.findIndex(r => trechos(r).some(([a, b]) => aoTrecho(p, a, b) * v.k < 7)) }
function posicionarFicha() {
  const f = $('mapaFicha'); if (!f || f.hidden || !ficha) return; const [x, y] = naTela(ficha.p[0], ficha.p[1]), l = f.offsetWidth, a = f.offsetHeight;
  f.style.left = Math.max(6, Math.min(W - l - 6, x - l / 2)) + 'px'; f.style.top = (y - a - 20 > 6 ? y - a - 20 : Math.min(H - a - 6, y + 20)) + 'px'; f.style.visibility = x < 0 || y < 0 || x > W || y > H ? 'hidden' : '';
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
    else if (p) ficha = p; else { const r = acharRota(...q); if (r >= 0 && r != ativa) { ativa = r; parte = 'rota' } ficha = null }
    montar();
  });
  c.addEventListener('dblclick', e => { if (M && !desenhando) aproximar(1.8, ...em(e)) });
  c.addEventListener('wheel', e => { if (!M) return; e.preventDefault(); irAte.vez = (irAte.vez || 0) + 1; aproximar(2 ** (-Math.sign(e.deltaY) * Math.min(1, Math.abs(e.deltaY) / 100) * .35), ...em(e)) }, {passive: false});
  c.addEventListener('keydown', e => {
    if (!M) return; const p = 80 / v.k, t = {ArrowLeft: [-p, 0], ArrowRight: [p, 0], ArrowUp: [0, -p], ArrowDown: [0, p]}[e.key];
    if (t) { enquadrado = false; v.x += t[0]; v.y += t[1]; prender(); pedir() } else if (e.key == '+' || e.key == '=') aproximar(1.4); else if (e.key == '-') aproximar(1 / 1.4); else if (e.key == '0') enquadrar(); else return; e.preventDefault();
  });
  new ResizeObserver(() => { const r = c.parentNode.getBoundingClientRect(); if (!r.width || (r.width == W && r.height == H)) return; W = r.width; H = r.height; dpr = Math.min(2, devicePixelRatio || 1); c.width = W * dpr; c.height = H * dpr; carimbos.clear(); if (M) prender(); desenho() }).observe(c.parentNode);
}

/* ---------- busca, monstros, pets e itens ---------- */
const semAcento = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const petImg = p => `${SITE}pets/${p.s}.webp`, pontosPet = p => p.m.flatMap(n => (M.monstro[n] || []).map(q => [q[0], q[1], `${p.n} · ${n}`]));
function escolher(k, nome, sub, pts, img = '', cor = '') {
  if (escolhidos.some(e => e.k == k)) return; const usadas = escolhidos.map(e => e.cor);
  escolhidos.push({k, nome, sub, pts, img, cor: cor || CORES.find(c => !usadas.includes(c)) || CORES[escolhidos.length % CORES.length]}); ficha = null; if (pts.length) mostrarTudo(pts);
}
function achar(t) {
  const b = semAcento(t.trim()); if (!M || b.length < 2) return null; const bate = n => { const i = semAcento(n).indexOf(b); return i < 0 ? 0 : i ? 1 : 2 };
  const l = [...M.lugares.map(([n, x, y]) => [n, 'lugar', `lugar:${x},${y}`]), ...M.camadas.filter(c => c.id != 'cubos' && ['Viagem e lojas', 'Mundo'].includes(c.grupo)).flatMap(c => c.pts.filter(p => p[2]).map(p => [p[2], c.nome, `ponto:${c.id}:${p[0]},${p[1]}`])),
    ...M.pets.map(p => [p.n, 'pet', 'pet:' + p.s]), ...M.monstros.map(([n, p]) => [n, `monstro · ${p.length} ${p.length > 1 ? 'pontos' : 'ponto'}`, 'monstro:' + n])];
  const vistos = new Set(); return l.map(x => [bate(x[0]), ...x]).filter(x => x[0] && !vistos.has(x[1] + x[2]) && vistos.add(x[1] + x[2])).sort((a, b) => b[0] - a[0] || a[1].length - b[1].length).slice(0, 9);
}
function pegar(v) {
  const [tipo, ...r] = v.split(':'), resto = r.join(':');
  if (tipo == 'pet') { const p = M.pets.find(x => x.s == resto); escolher(v, p.n, 'pet', pontosPet(p), petImg(p), GENEROS[p.g]) }
  else if (tipo == 'monstro') escolher(v, resto, 'monstro', M.monstro[resto]);
  else { const [c, q] = tipo == 'ponto' ? r : ['', resto], [x, y] = q.split(',').map(Number); if (c) { ligar(c, true); const p = camada(c).pts.find(p => p[0] == x && p[1] == y); ficha = {p, nome: p[2], sub: camada(c).nome} } else ficha = null; irAte(x, y, cabe() * 3.4) }
}
function ligar(k, sim = !ligadas.has(k)) { sim ? ligadas.add(k) : ligadas.delete(k); if (k == 'cubos' && !sim) ligadas.delete('spots'); salvarLigadas() }
function salvarLigadas() { guardar({ligadas: {...guardado().ligadas, [id]: [...ligadas]}}); ficha = null }

/* ---------- rotas: junta os pontos por área, cobre cada área com poucas paradas e tira as que rendem pouco ---------- */
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), trechos = r => r.p.slice(1).map((q, i) => [r.p[i], q]).concat(r.volta && r.p.length > 2 ? [[r.p[r.p.length - 1], r.p[0]]] : []), tamanho = r => trechos(r).reduce((s, [a, b]) => s + dist(a, b), 0);
function aoTrecho(p, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], q = dx * dx + dy * dy, t = q ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / q)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy) }
const COLETA = c => ['Cubos', 'Ervas', 'Minérios', 'Outros'].includes(c.grupo) && c.id != 'spots' || c.id == 'rastro';
const alvos = () => [...M.camadas.filter(c => COLETA(c) && ligadas.has(c.id)), ...escolhidos];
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
  const [x0, y0] = noMapa(0, 0), [x1, y1] = noMapa(W, H), P = alvos().flatMap(c => c.pts).filter(p => !ajuste.tela || (p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1)), de = id;
  if (P.length < 4) { avisoRota = !alvos().length ? 'Ligue o que você quer juntar.' : ajuste.tela ? 'Há poucos pontos nesta parte do mapa. Afaste um pouco ou use o mapa inteiro.' : 'Há poucos pontos ligados para montar uma rota.'; return }
  calculando = true; avisoRota = ''; montar(); await new Promise(r => setTimeout(r, 40));
  let l = []; for (const a of areas(P, ajuste.salto).filter(a => a.length > 2).sort((a, b) => b.length - a.length)) { l.push(...rotasDaArea(a)); await new Promise(r => setTimeout(r)); if (de != id) { calculando = false; return } }
  l.forEach(r => r.n = soma(rende(r).map(x => x[1]))); l.sort((a, b) => b.n - a.n); const boas = l.filter(r => r.n > 4); calculando = desenhando = false;
  rotas = (boas.length ? boas : l).slice(0, 30).map((r, i) => ({...r, cor: CORES[i % CORES.length]})); ativa = rotas.length ? 0 : -1; if (!rotas.length) avisoRota = 'Não achei uma área com pontos juntos o bastante. Ligue mais coisas ou aumente a distância nos ajustes.'; else if (ajuste.tela) pedir(); else enquadrar(); montar(); const fim = $('mapaCorpo').querySelector('.mapa-salvar'); if (fim) fim.scrollIntoView({block: 'nearest'});
}
const salvas = () => ler('rotas', {})[id] || {}, salvarRotas = o => gravar('rotas', {...ler('rotas', {}), [id]: o});

/* ---------- painel ---------- */
const sinal = c => c.img && c.id != 'spots' ? `<img src="${SITE}icons/${c.img}.webp" alt="" loading="lazy">` : GLIFO[c.id] ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${GLIFO[c.id]}"/></svg>` : '<i></i>';
const chave = (c, total = c.pts.length) => bt('mapaCamada', c.id, `<span class="sinal">${sinal(c)}</span><span class="n">${esc(c.nome)}</span><small>${num(total)}</small>`, 'camada', `style="--c:${c.cor}" aria-pressed="${ligadas.has(c.id)}"`);
function telaCamadas() {
  const grupos = [...new Set(M.camadas.map(c => c.grupo))], c = camada('cubos'), feitos = c ? c.pts.filter(p => cubos().has(nomeCubo(p))).length : 0;
  const achados = !c ? '' : `<div class="mapa-cubos"><div class="barra"><i style="width:${100 * feitos / c.pts.length}%"></i></div><small>${feitos ? `Você achou ${feitos} de ${c.pts.length}. ${bt('mapaLimpar', '', 'Desmarcar todos', 'link')}` : 'Clique num cubo do mapa para marcar como achado.'}</small></div>`;
  return `<div class="fila mapa-atalhos">${bt('mapaPadrao', '', 'Mostrar o padrão', 'link')}${bt('mapaNada', '', 'Esconder tudo', 'link')}</div>`
    + grupos.map(n => `<h4>${esc(n)}</h4><div class="camadas ${['Ervas', 'Minérios'].includes(n) ? 'duas' : ''}">${M.camadas.filter(c => c.grupo == n).map(c => chave(c)).join('')}</div>${n == 'Cubos' ? achados : ''}`).join('');
}
function telaBichos() {
  const itens = Object.keys(M.itens), l = item[0] ? M.itens[item[0]] : [], faixas = [...new Set(l.map(x => x[1]))].sort((a, b) => b - a), p = escolhidos.map(e => M.pets.find(p => 'pet:' + p.s == e.k)).filter(Boolean).pop();
  return (itens.length ? `<h4>Onde cai</h4><div class="chips">${itens.map(n => bt('mapaItem', n, esc(n), `mini ${item[0] == n ? '' : 'fraco'}`, `aria-pressed="${item[0] == n}"`)).join('')}</div>${l.length ? `<label class="mapa-faixa">Chance de <select data-mapa="chance">${faixas.map(f => `<option value="${f}" ${f == item[1] ? 'selected' : ''}>${num(f)}% ou mais</option>`).join('')}</select> <small>${l.filter(x => x[1] >= item[1]).length} monstros</small></label>` : ''}` : '')
    + (p ? `<div class="mapa-pet"><img src="${esc(petImg(p))}" alt=""><div><b>${esc(p.n)}</b><small>${esc(p.g == 'Special' ? 'Especial' : p.g)} · ${esc(p.r)}</small><small>Nasce de ${esc(p.m.join(', '))}</small>${p.ab.length ? `<small>${esc(p.ab.join(', '))}</small>` : ''}${Object.keys(p.st).length ? `<small>No nível máximo: ${esc(Object.entries(p.st).map(x => x.join(' ')).join(', '))}</small>` : ''}</div></div>` : '')
    + (M.pets.length ? `<h4>Pets <small>clique para ver onde o monstro dele nasce</small></h4><div class="chips">${['', ...Object.keys(GENEROS).filter(x => M.pets.some(p => p.g == x))].map(x => bt('mapaGenero', x, x == 'Special' ? 'Especial' : x || 'Todos', `mini ${genero == x ? '' : 'fraco'}`, `aria-pressed="${genero == x}"`)).join('')}</div>
      <div class="mapa-pets">${M.pets.filter(p => !genero || p.g == genero).map(p => bt('mapaPet', p.s, `<img src="${esc(petImg(p))}" alt="" loading="lazy"><span>${esc(p.n)}</span>`, 'pet', `style="--c:${GENEROS[p.g] || '#fff'}" aria-pressed="${escolhidos.some(e => e.k == 'pet:' + p.s)}"`)).join('')}</div>` : '<p class="nota">Este mapa não tem pets na lista. Para achar um monstro, use a busca.</p>');
}
function telaRota() {
  const r = rotas[ativa], ganha = r && r.p.length > 1 ? rende(r) : [], ligavel = M.camadas.filter(COLETA), g = Object.keys(salvas()), regua = (k, nome, a, b, p) => `<label>${nome} <output>${ajuste[k]}</output><input type="range" data-mapa="${k}" min="${a}" max="${b}" step="${p}" value="${ajuste[k]}"></label>`, par = (k, sim, nao) => `<span class="troca">${[[true, sim], [false, nao]].map(([x, n]) => bt('mapaAjuste', `${k}:${+x}`, n, ajuste[k] == x ? 'sel' : '', `aria-pressed="${ajuste[k] == x}"`)).join('')}</span>`;
  return `<p class="nota">Escolha o que juntar e o Illume liga os pontos num caminho curto.</p>${ligavel.length ? `<div class="camadas duas">${ligavel.map(c => chave(c)).join('')}</div>` : ''}${escolhidos.length ? `<small>Também entram: ${esc(escolhidos.map(e => e.nome).join(', '))}.</small>` : ''}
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
const telaFicha = f => `<button type="button" class="mini fraco" data-a="mapaFecha" aria-label="Fechar">×</button><b>${esc(f.nome)}</b>${f.sub ? `<small>${esc(f.sub)}</small>` : ''}${f.cubo ? bt('mapaCubo', f.cubo, cubos().has(f.cubo) ? 'Desmarcar' : 'Marcar como achado', `mini ${cubos().has(f.cubo) ? 'fraco' : ''}`) : ''}${f.parada >= 0 ? bt('mapaTiraParada', f.parada, 'Tirar esta parada', 'mini fraco') : ''}`;
const PARTES = {camadas: ['Mostrar', telaCamadas], bichos: ['Pets e itens', telaBichos], rota: ['Rota', telaRota]};
function telaBusca() { const l = achar($('mapaBusca').value); return !l ? '' : l.length ? l.map(x => bt('mapaPega', x[3], `<b>${esc(x[1])}</b><small>${esc(x[2])}</small>`, 'achado')).join('') : '<p class="nota">Nada com esse nome neste mapa.</p>' }

/* a moldura não muda: assim o canvas continua o mesmo entre um desenho e outro */
const moldura = () => `<section class="atlas"><aside class="painel mapa-lado"><div id="mapaQual"></div><div class="mapa-busca"><input id="mapaBusca" type="search" placeholder="Buscar lugar, monstro ou pet" aria-label="Buscar lugar, monstro ou pet" autocomplete="off"><div id="mapaAchou"></div></div><div id="mapaPartes"></div><div id="mapaCorpo"></div></aside>
  <div class="mapa-tela"><canvas id="mapaCanvas" tabindex="0" role="img" aria-label="Mapa. Arraste para mover e use a roda do mouse para aproximar"></canvas><div id="mapaSel"></div><div class="mapa-zoom">${[['1.5', 'Aproximar', 'M12 5v14M5 12h14'], ['0.667', 'Afastar', 'M5 12h14'], ['0', 'Ver o mapa todo', 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5']].map(([z, n, d]) => bt('mapaZoom', z, `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`, 'fraco', `aria-label="${n}" title="${n}"`)).join('')}</div><div id="mapaFicha" hidden></div><div id="mapaAviso"></div><small class="mapa-fonte">Pontos: allthings.how, aion2pets.app e AION2 Hub. Arte: NCSOFT</small></div></section>`;
function montar() {
  const c = $('mapaCanvas'); if (!c) return;
  if (c != cv) { cv = c; g = c.getContext('2d'); W = H = 0; ['mapaQual', 'mapaAchou', 'mapaPartes', 'mapaCorpo', 'mapaSel', 'mapaFicha', 'mapaAviso'].forEach(k => delete pintado[k]); ligarGestos(c) }
  if (!id) { const de = D && D.perfil.faccao || ''; abrirMapa(guardado().id || (/asmo/i.test(de) ? 'altgard' : 'verteron')); return }
  pintar('mapaQual', MAPAS.map(([n, l]) => `<div class="mapa-qual"><small>${n}</small><span>${l.map(([k, t]) => bt('mapaIr', k, t, `mini ${k == id ? '' : 'fraco'}`, k == id ? 'aria-current="true"' : '')).join('')}</span></div>`).join(''));
  pintar('mapaPartes', `<div class="troca">${Object.entries(PARTES).map(([k, [n]]) => bt('mapaParte', k, n, parte == k ? 'sel' : '', `aria-pressed="${parte == k}"`)).join('')}</div>`);
  const nome = $('mapaNome'), escrito = nome && nome.value, abertos = [...$('mapaCorpo').querySelectorAll('details')].some(d => d.open), foco = document.activeElement && document.activeElement.closest('#mapaCorpo [data-a]'), rolou = c.closest('.atlas').querySelector('.mapa-lado').scrollTop;
  pintar('mapaCorpo', M ? PARTES[parte][1]() : erro ? '' : '<p class="nota">Abrindo o mapa…</p>');
  if (escrito && $('mapaNome')) $('mapaNome').value = escrito; if (abertos && $('mapaCorpo').querySelector('details')) $('mapaCorpo').querySelector('details').open = true; c.closest('.atlas').querySelector('.mapa-lado').scrollTop = rolou;
  if (foco && !foco.isConnected) { const n = [...$('mapaCorpo').querySelectorAll('[data-a]')].find(b => b.dataset.a == foco.dataset.a && b.dataset.v == foco.dataset.v); if (n) n.focus({preventScroll: true}) }
  pintar('mapaAchou', M ? telaBusca() : '');
  pintar('mapaSel', escolhidos.map(e => bt('mapaTira', e.k, `${e.img ? `<img src="${esc(e.img)}" alt="">` : '<i></i>'}${esc(e.nome)} <small>${e.pts.length}</small> ×`, 'mini fraco', `style="--c:${e.cor}" title="Tirar do mapa"`)).join(''));
  $('mapaFicha').hidden = !ficha; pintar('mapaFicha', ficha ? telaFicha(ficha) : '');
  pintar('mapaAviso', erro ? `<div class="painel"><p>${esc(erro)}</p>${bt('mapaIr', id, 'Tentar de novo', 'mini')}</div>` : imgErro > 5 && !imgOk ? '<div class="painel"><p>A imagem do mapa não chegou. Confira a internet; os pontos continuam funcionando.</p></div>' : '');
  c.classList.toggle('pondo', desenhando); pedir();
}

const ACOES = {
  mapaIr: k => { if (k != id || erro) abrirMapa(k) }, mapaParte: k => { parte = k; if (k != 'rota') desenhando = false; $('mapaCorpo').parentNode.scrollTop = 0 }, mapaZoom: f => { +f ? aproximar(+f) : enquadrar(); return false },
  mapaCamada: k => ligar(k), mapaPadrao: () => { ligadas = new Set(padrao()); salvarLigadas() }, mapaNada: () => { ligadas.clear(); salvarLigadas() },
  mapaCubo: k => { marcarCubo(k); ficha = null }, mapaLimpar: () => gravar('cubos', {...ler('cubos', {}), [id]: []}), mapaFecha: () => { ficha = null },
  mapaPega: k => { pegar(k); $('mapaBusca').value = '' }, mapaTira: k => { escolhidos = escolhidos.filter(e => e.k != k); if (k.startsWith('item:')) item = ['', 0] },
  mapaPet: s => { const k = 'pet:' + s; escolhidos.some(e => e.k == k) ? ACOES.mapaTira(k) : pegar(k) }, mapaGenero: x => { genero = x },
  mapaItem: n => { const era = item[0] == n; ACOES.mapaTira('item:' + item[0]); if (!era) { item = [n, 0]; porItem(Math.max(...M.itens[n].map(x => x[1]))) } },
  mapaAjuste: x => { const [k, s] = x.split(':'); ajuste[k] = !!+s; if (k == 'volta' && rotas[ativa]) rotas[ativa].volta = ajuste.volta }, mapaSugerir: () => { sugerir() },
  mapaDesenhar: () => { desenhando = !desenhando; avisoRota = ''; ficha = null; if (desenhando && !(rotas[ativa] && rotas[ativa].minha)) novaRota(); if (!desenhando && rotas[ativa] && !rotas[ativa].p.length) ACOES.mapaApagaRota() },
  mapaRota: i => { ativa = +i; mostrarTudo(rotas[ativa].p.length ? rotas[ativa].p : [[v.x, v.y]]) }, mapaDesfaz: () => { rotas[ativa].p.pop(); ficha = null }, mapaTiraParada: i => { rotas[ativa].p.splice(i, 1); rotas[ativa].minha = true; ficha = null },
  mapaApagaRota: () => { rotas.splice(ativa, 1); ativa = Math.min(ativa, rotas.length - 1); ficha = null; if (!rotas.length) desenhando = false }, mapaApagaTodas: () => { rotas = []; ativa = -1; desenhando = false; ficha = null },
  mapaSalvar: () => { const n = $('mapaNome').value.trim(); if (!n) { $('mapaNome').focus(); return false } salvarRotas({...salvas(), [n]: rotas.filter(r => r.p.length > 1).map(r => ({p: r.p, volta: r.volta}))}); $('mapaNome').value = ''; avisar(`Rota "${n}" guardada.`) },
  mapaAbreRota: n => { rotas = salvas()[n].map((r, i) => ({p: r.p.map(q => [...q]), volta: r.volta, cor: CORES[i % CORES.length], minha: true})); ativa = rotas.length ? 0 : -1; desenhando = false; if (rotas.length) mostrarTudo(rotas.flatMap(r => r.p)) },
  mapaTiraRota: n => { const o = {...salvas()}; delete o[n]; salvarRotas(o) },
};
function porItem(min) { item[1] = min; escolhidos = escolhidos.filter(e => !e.k.startsWith('item:')); escolher('item:' + item[0], item[0], 'item', M.itens[item[0]].filter(x => x[1] >= min).flatMap(([n, q]) => (M.monstro[n] || []).map(p => [p[0], p[1], `${n} · ${num(q)}%`]))) }
document.addEventListener('input', e => { if (e.target.id == 'mapaBusca') pintar('mapaAchou', M ? telaBusca() : ''); const k = e.target.dataset.mapa; if (k in ajuste) { ajuste[k] = +e.target.value; e.target.previousElementSibling.textContent = e.target.value } });
document.addEventListener('change', e => { if (e.target.dataset.mapa == 'chance') { porItem(+e.target.value); montar() } });
document.addEventListener('keydown', e => { if (e.target.id == 'mapaBusca' && e.key == 'Enter') { const b = $('mapaAchou').querySelector('button'); if (b) b.click() } else if (e.key == 'Escape' && ficha && aba == 'Mapa') { ficha = null; montar() } });
return {tela: moldura, montar, ACOES};
})();
