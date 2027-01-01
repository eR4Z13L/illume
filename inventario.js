/* Inventário: a bolsa, o baú do personagem e o Server Storage, com busca por nome e o total de cada item nos três lugares */
const LUGARES_INV = ['Bolsa', 'Baú do personagem', 'Server Storage'], GRAUS_INV = ['Epic', 'Unique', 'Special', 'Legend', 'Rare', 'Common'];
const TIPOS_INV = ['Melhoria', 'Equipamento', 'Consumíveis', 'Baús e bilhetes', 'Materiais', 'Moedas', 'Outros'];
/* nos códigos 5xx, o terceiro e o quarto número dizem o que o item é; o segundo só diz se ele é negociável ou preso ao personagem */
const USO_INV = {Melhoria: '11 13 16 19 34 35 38 65 66 68 69 70', Consumíveis: '01 05 06 07 08 10 14 18 27', 'Baús e bilhetes': '03 20 21 37 61 67 72'}, TIPO_DO_CODIGO = Object.fromEntries(Object.entries(USO_INV).flatMap(([t, l]) => l.split(' ').map(c => [c, t])));
/* o que costuma faltar para melhorar o personagem, e a página do Illume que diz onde gastar */
const UTEIS_INV = [[/^(Superior |Unstable )?Stigma Shard$/, 'Skills'], [/^Gear Change Voucher|^Ludra Gear Voucher$/, 'Equipamento'], [/^Special Growth Voucher: .*Genus Insight$/, 'Genus'], [/^Sync Stone/, 'Equipamento'], [/^Potential Stone/, 'Equipamento'], [/^Amplify Stone/, 'Equipamento'], [/^Transfer Stone/, 'Equipamento'], [/^Philosopher's Stone/, 'Equipamento'], [/Accessory Selection Chest$/, 'Equipamento'], [/^Daevanion Crystal/, 'Daevanion'], [/^(Small )?Odyle Energy$/, 'Growth']];
const semAcentoInv = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const DIA_INV = 864e5, LOGO_INV = 14; // dias: daqui para frente o item entra em "Vence logo"
let invOnde = '', invTipo = '', invBusca = '', invUteis = false;
const temInv = () => !visita() && !coreano() && ler('temInv', false);
function tipoInv(id, tipo) {
  const c = String(id);
  return tipo == 'EQUIP' || '123'.includes(c[0]) || c.startsWith('81') ? 'Equipamento' : tipo == 'CURRENCY' || c[0] == '9' ? 'Moedas' : c[0] == '6' ? /^6[0-9]1[89]/.test(c) ? 'Melhoria' : 'Materiais' : TIPO_DO_CODIGO[c.slice(2, 4)] || 'Outros';
}
/* um por item, somando as pilhas: n são as quantidades nos três lugares. O preso e o negociável ficam separados, como no jogo */
function itensInv() {
  const I = medidor.r && medidor.r.inventario; if (!I) return null;
  const l = new Map();
  I.lugares.forEach((pilhas, i) => { for (const [id, n, fim] of pilhas) {
    const v = Date.parse(fim || ''); if (v <= Date.now()) continue; // já sumiu no jogo
    if (!l.has(id)) { const [nome = '', grau = '', tipo = '', img = ''] = I.itens[id] || []; l.set(id, {id, nome: nome.replace(/ \(Bound\)$/, '') || `Item ${id}`, preso: / \(Bound\)$/.test(nome), semNome: !nome, grau, img, tipo: tipoInv(id, tipo), n: [0, 0, 0], vence: []}) }
    const x = l.get(id); x.n[i] += n; if (v) { const d = x.vence.find(y => y.v == v); if (d) d.n += n; else x.vence.push({v, n}) }
  } });
  for (const x of l.values()) x.vence.sort((a, b) => a.v - b.v);
  const g = x => (GRAUS_INV.indexOf(x.grau) + 7) % 7;
  return [...l.values()].sort((a, b) => a.semNome - b.semNome || TIPOS_INV.indexOf(a.tipo) - TIPOS_INV.indexOf(b.tipo) || g(a) - g(b) || a.nome.localeCompare(b.nome) || a.id - b.id);
}
const faltaInv = v => { const h = (v - Date.now()) / 36e5; return h < 1 ? 'em menos de 1 hora' : h < 48 ? `em ${Math.floor(h)} hora${h < 2 ? '' : 's'}` : `em ${Math.floor(h / 24)} dias` };
const diaInv = v => new Date(v).toLocaleString('pt-BR', {weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'}).replace('.', '');
const quantosInv = x => invOnde === '' ? soma(x.n) : x.n[+invOnde];
const figuraInv = x => `<span class="inv-fig g-${esc(x.grau)}">${x.img ? `<img src="${esc(/^https?:/.test(x.img) ? x.img : OFICIAL + x.img + '.png')}" alt="" loading="lazy" decoding="async" width="40" height="40">` : ''}</span>`;
function linhaInv(x) {
  const onde = LUGARES_INV.map((l, i) => [l, x.n[i]]).filter(y => y[1]);
  return `<li>${figuraInv(x)}<div><b class="nome-tit g-${esc(x.grau)}">${esc(x.nome)}</b><small>${onde.map(([l, n]) => l + (onde.length > 1 ? ` ${num(n)}` : '')).join(', ')}${x.preso ? ', não negociável' : ''}</small>${x.vence.length ? `<small class="inv-vence ${x.vence[0].v - Date.now() < LOGO_INV * DIA_INV ? 'logo' : ''}">${x.vence[0].n < soma(x.n) ? `${num(x.vence[0].n)} ${x.vence[0].n == 1 ? 'vence' : 'vencem'}` : 'Vence'} ${faltaInv(x.vence[0].v)}</small>` : ''}</div><strong>${num(quantosInv(x))}</strong></li>`;
}
function listaInv(l) {
  const b = semAcentoInv(invBusca.trim()), v = l.filter(x => quantosInv(x) && (!invTipo || x.tipo == invTipo) && (!b || semAcentoInv(x.nome).includes(b)));
  if (!v.length) return `<p class="nota">${b ? `Nada com “${esc(invBusca.trim())}” ${invOnde === '' ? 'nos três lugares' : 'em ' + LUGARES_INV[+invOnde]}${invTipo ? `, em ${invTipo}` : ''}.` : 'Nada aqui.'}</p>`;
  return TIPOS_INV.map(t => [t, v.filter(x => x.tipo == t)]).filter(x => x[1].length).map(([t, i]) => `<h4 class="inv-tipo">${t} <small>${i.length}</small></h4><ul class="inv-lista">${i.map(linhaInv).join('')}</ul>`).join('');
}
/* o que some do jogo nos próximos dias, do que vence primeiro para o último. Uma linha por item e data */
function venceInv(l) {
  const v = l.flatMap(x => x.vence.filter(y => y.v - Date.now() < LOGO_INV * DIA_INV).map(y => ({x, ...y}))).sort((a, b) => a.v - b.v); if (!v.length) return '';
  return `<section class="painel inv-logo"><div class="titulo"><div><h2>Vence logo</h2><small>Some do jogo nos próximos ${LOGO_INV} dias. Use antes da data.</small></div></div><ul class="inv-lista">${v.map(({x, v, n}) => `<li>${figuraInv(x)}<div><b class="nome-tit g-${esc(x.grau)}">${esc(x.nome)}</b><small>${LUGARES_INV.filter((_, i) => x.n[i]).join(', ')}</small><small class="inv-vence logo">${faltaInv(v)}, ${diaInv(v)}</small></div><strong>${num(n)}</strong></li>`).join('')}</ul></section>`;
}
function uteisInv(l) {
  const s = new Map(); for (const x of l) { const u = UTEIS_INV.find(u => u[0].test(x.nome)); if (!u) continue; const a = s.get(x.nome); if (a) a.total += soma(x.n); else s.set(x.nome, {...x, total: soma(x.n), pag: u[1]}) }
  const v = [...s.values()]; if (!v.length) return '';
  const mostra = invUteis ? v : v.slice(0, 8);
  return `<section class="painel"><div class="titulo"><div><h2>Para melhorar o personagem</h2><small>O total nos três lugares. Clique para ver onde usar.</small></div></div><div class="inv-uteis">${mostra.map(x => bt('aba', x.pag, `${figuraInv(x)}<span><b>${esc(x.nome)}</b><small>${NOME_ABA[x.pag] || x.pag}</small></span><strong>${num(x.total)}</strong>`, 'fraco')).join('')}</div>${v.length > 8 ? bt('invUteis', '', invUteis ? 'Mostrar menos' : `Mostrar os ${v.length}`, 'mini fraco', `aria-expanded="${invUteis}"`) : ''}</section>`;
}
function telaInventario() {
  const l = itensInv(), alto = altoSem('Inventário', 'O que está na sua bolsa e nos seus dois baús.');
  if (!l) return alto + `<section class="painel" role="status"><p>${medidor.leu ? 'O Aion2Dps ainda não leu a sua bolsa. Com ele aberto, entre no jogo com este personagem.' : 'Lendo a sua bolsa…'}</p></section>`;
  const aqui = l.filter(quantosInv), abas = [['', 'Tudo', l.length], ...LUGARES_INV.map((n, i) => [String(i), n, l.filter(x => x.n[i]).length])], semNome = l.filter(x => x.semNome).length, Q = medidor.r.inventario.quando;
  const op = (a, k, t, agora) => bt(a, k, t, 'mini op ' + (k === agora ? 'sel' : ''), `aria-pressed="${k === agora}"`);
  return `${alto}${venceInv(l)}${uteisInv(l)}<section class="painel"><div class="abas-bos inv-abas">${abas.map(([k, n, q]) => bt('invOnde', k, `<b>${n}</b><small>${num(q)} ${q == 1 ? 'item' : 'itens'}</small>`, k === invOnde ? 'sel' : '', `aria-pressed="${k === invOnde}"`)).join('')}</div>
    <div class="fila inv-filtros"><input id="invBusca" type="search" placeholder="Buscar pelo nome em inglês" aria-label="Buscar item pelo nome em inglês" autocomplete="off" value="${esc(invBusca)}">${op('invTipo', '', 'Todos', invTipo)}${TIPOS_INV.filter(t => t == invTipo || aqui.some(x => x.tipo == t)).map(t => op('invTipo', t, t, invTipo)).join('')}</div>
    <div id="invLista">${listaInv(l)}</div>
    <p class="nota">${Q ? `Lido do jogo há ${haCon(Date.parse(Q))}. ` : ''}A lista se atualiza enquanto o Aion2Dps estiver aberto.${semNome ? ` ${semNome == 1 ? '1 item aparece' : `${semNome} itens aparecem`} só com o número, porque o nome ainda não é conhecido.` : ''}</p></section>`;
}
const ACOES_INV = {invOnde: v => { invOnde = v; if (invTipo && !(itensInv() || []).some(x => x.tipo == invTipo && quantosInv(x))) invTipo = '' }, invTipo: v => { invTipo = v }, invUteis: () => { invUteis = !invUteis }};
document.addEventListener('input', e => { if (e.target.id != 'invBusca') return; invBusca = e.target.value; const l = itensInv(); if (l) $('invLista').innerHTML = listaInv(l) });
