/* Bosses: um card por dungeon e, dentro, o que cada boss faz. A barra repete a do jogo: esvazia da direita para a esquerda, com um risco onde vem cada mecânica */
let BOSSES = {}, lugarBos = '', qualBos = '';
const lugaresBos = () => (BOSSES.grupos || []).flatMap(g => g.lugares), umBos = l => l.bosses.find(b => b.id == qualBos) || l.bosses[0];
/* os pontos de vida do boss, do maior para o menor, com o nome do que vem em cada um */
function pontosBos(b) {
  const por = {};
  b.mecanicas.forEach(m => (m.vida || []).forEach(v => (por[v] = por[v] || []).push(m)));
  return Object.keys(por).map(Number).sort((a, b) => b - a).map(v => ({v, mec: por[v], mata: por[v].some(m => m.mata)}));
}
const riscosBos = b => !pontosBos(b).length ? '' : `<span class="vida-bos mini-bos" aria-hidden="true">${pontosBos(b).map(p => `<i class="${p.mata ? 'mata' : ''}" style="left:${p.v}%"></i>`).join('')}</span>`;
/* cada nome ocupa o trecho da vida que vai do ponto dele até o seguinte */
function barraBos(b) {
  const P = pontosBos(b); if (!P.length) return '';
  return `<ol class="vida-bos" aria-label="Vida do boss, de 100% até 0">${P.map((p, i) => { const fim = P[i + 1] ? P[i + 1].v : 0; return `<li class="${p.mata ? 'mata' : ''}" style="left:${fim}%;width:${p.v - fim}%"><b>${p.v}%</b><span>${p.mec.map(m => esc(m.nome)).join(' e ')}</span></li>` }).join('')}</ol>`;
}
const MATA = etiqueta('Mata', '#ff9c70');
function mecanicaBos(m) {
  const marca = [m.mata ? MATA : '', m.modo ? etiqueta(`Só no ${esc(m.modo)}`, '#8f9bff') : ''].join(' ');
  return `<li class="mec-bos ${m.mata ? 'mata' : ''}">${m.vida ? `<div class="hora-bos">${m.vida.map(v => `<b>${v}%</b>`).join('')}</div>` : ''}<div><h3>${esc(m.nome)} ${marca}</h3>${m.quando ? `<small>${esc(m.quando)}</small>` : ''}
    <p class="faz-bos">${esc(m.faca)}</p>${m.sinal ? `<p class="sinal-bos"><span>Sinal:</span> ${esc(m.sinal)}</p>` : ''}${m.certeza < 2 ? '<small class="pouco-bos">Só um guia fala disto</small>' : ''}</div></li>`;
}
function fichaBos(b) {
  const naVida = b.mecanicas.filter(m => m.vida).sort((x, y) => y.vida[0] - x.vida[0]), resto = b.mecanicas.filter(m => !m.vida);
  const lista = (titulo, l) => l.length ? `<section><h4>${titulo}</h4><ul class="mecs-bos">${l.map(mecanicaBos).join('')}</ul></section>` : '';
  const golpes = b.ataques ? `<section><h4>Golpes comuns</h4><dl class="golpes-bos">${b.ataques.map(a => `<div><dt>${esc(a.nome)}</dt><dd>${esc(a.faca)}</dd></div>`).join('')}</dl></section>` : '';
  const duvidas = b.duvidas ? `<section class="duvidas-bos"><h4>Ainda sem certeza</h4>${b.duvidas.map(d => `<p>${esc(d)}</p>`).join('')}</section>` : '';
  return `<article class="painel ficha-bos" id="fichaBos"><h2>${esc(b.nome)}</h2><p class="resumo-bos">${esc(b.resumo)}</p>${barraBos(b)}
    <div class="cols-bos ${naVida.length ? '' : 'sem-vida'}">${naVida.length ? `<div>${lista('Pela vida do boss', naVida)}</div>` : ''}<div>${lista(naVida.length ? 'Em qualquer momento da luta' : 'Mecânicas', resto)}${golpes}${duvidas}</div></div></article>`;
}
function lugarAbertoBos(l) {
  const b = umBos(l), num = x => l.bosses.some(y => y != x && y.ordem == x.ordem) ? 'O grupo se divide' : x.opcional ? 'Opcional' : x.final ? 'Último' : `${x.ordem}º`;
  return `<div class="alto-bos">${bt('bosLugar', '', 'Todas as dungeons', 'fraco')}<h1>${esc(l.nome)}</h1>${l.furia ? `<p>O boss final fica furioso em <b>${esc(l.furia)}</b></p>` : ''}</div>
    ${l.nota || l.geral ? `<ul class="regras-bos">${[l.nota, ...(l.geral || [])].filter(Boolean).map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    <div class="abas-bos" role="group" aria-label="Bosses">${l.bosses.map(x => bt('bosQual', x.id, `<small>${num(x)}</small><b>${esc(x.nome)}</b>`, x == b ? 'sel' : '', `id="bos-${x.id}" aria-pressed="${x == b}"`)).join('')}</div>${fichaBos(b)}`;
}
const cartaoBos = l => bt('bosLugar', l.id, `<b>${esc(l.nome)}</b><span class="lista-bos">${l.bosses.map(b => `<span class="${b.final ? 'final' : ''}"><span>${esc(b.nome)}</span>${riscosBos(b)}</span>`).join('')}</span>`, 'cartao-bos');
function telaBosses() {
  const l = lugaresBos().find(x => x.id == lugarBos); if (l) return lugarAbertoBos(l);
  const fechadas = BOSSES.grupos.flatMap(g => g.fechadas || []);
  return `${altoSem('Bosses', 'Escolha a dungeon para ver o que cada boss faz e como passar. Nas barrinhas, cada risco é um ponto da vida do boss em que vem uma mecânica; laranja é a que mata.')}
    <div class="grupos-bos">${BOSSES.grupos.map(g => `<section class="g-${g.id}"><h2>${esc(g.nome)}</h2><div class="cartoes-bos">${g.lugares.map(cartaoBos).join('')}</div></section>`).join('')}</div>
    ${fechadas.length ? `<details class="painel fechadas-bos"><summary>Fora do Global por enquanto (${fechadas.length})</summary><ul>${fechadas.map(f => `<li><b>${esc(f.nome)}</b><span>${esc(f.bosses)}</span><small>${esc(f.nota || '')}</small></li>`).join('')}</ul></details>` : ''}
    <p class="nota">Os textos juntam guias de jogadores da Coreia e do Global. A vida em que cada mecânica vem pode variar um pouco na sua luta.</p>`;
}
const ACOES_BOS = {bosLugar: v => { lugarBos = v; qualBos = ''; desenhar(); scrollTo(0, 0) }, bosQual: v => { qualBos = v; desenhar() }};
