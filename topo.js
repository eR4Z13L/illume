'use strict';
/* ---------- leitura do personagem: quem foi lido, de onde, quando e o que mudou ---------- */
/* eu: o personagem aberto; meta: o jogador escolhido, lido junto enquanto é ele a base. n: quantas mudanças vieram (null: primeira leitura) */
let L = {eu: {}, meta: {}}, auto = false;

const semRepetidos = (a, b) => { const r = [...b]; return a.filter(x => { const i = r.indexOf(x); if (i < 0) return true; r.splice(i, 1); return false }) }; // o que há em a e não em b
/* compara duas leituras do mesmo personagem. k é a mesma chave das missões (skill, peça ou tabuleiro) */
function diferencas(a, b) {
  if (!a || !b) return [];
  const r = [], add = (k, o, de, para, img = '') => r.push({k, o, de: String(de || '—'), para: String(para || '—'), img}), cp = x => x.perfil ? x.perfil.cp : x.cp, nivel = x => x.perfil ? x.perfil.nivel : x.nivel;
  if (cp(a) != cp(b) && cp(a) && cp(b)) add('cp', 'Combat Power', num(cp(a)), `${num(cp(b))} (${cp(b) > cp(a) ? '+' : ''}${num(cp(b) - cp(a))})`);
  if (nivel(a) && nivel(a) != nivel(b)) add('nivel', 'Nível', nivel(a), nivel(b));
  for (const s of b.skills) { const v = a.skills.find(x => x.n == s.n); if ((v ? v.v : 0) != s.v) add('sk:' + s.n, s.n, v ? v.v : 0, s.v, s.i) }
  for (const x of b.itens) {
    const y = a.itens.find(i => i.slot == x.slot), k = 'p:' + x.slot, nome = PECA[x.slot] || 'Peça'; if (!y) { add(k, nome, 'vazio', `${x.nome} +${x.mais}`, x.img); continue }
    if (y.nome != x.nome) { add(k, nome, `${y.nome} +${y.mais}`, `${x.nome} +${x.mais}`, x.img); continue }
    if (y.mais != x.mais) add(k, nome, '+' + y.mais, '+' + x.mais, x.img);
    if ((y.ampl || 0) != (x.ampl || 0)) add(k, `${nome} · amplificação`, '+' + (y.ampl || 0), '+' + (x.ampl || 0), x.img);
    for (const [t, f] of [['soul bind', i => i.sub.map(v => v.join(' '))], ['pedra', i => i.mg.map(v => v.slice(0, 2).join(' '))], ['skills', i => i.skills.map(s => `${s.n} +${s.v}`)], ['Theostone', i => i.god.map(g => g.replace('Theostone: ', ''))]]) {
      const sai = semRepetidos(f(y), f(x)), entra = semRepetidos(f(x), f(y)); if (sai.length + entra.length) add(k, `${nome} · ${t}`, sai.join(', '), entra.join(', '), x.img);
    }
  }
  for (const y of a.itens) if (!b.itens.some(x => x.slot == y.slot)) add('p:' + y.slot, PECA[y.slot] || 'Peça', y.nome, 'vazio', y.img);
  for (const [t, l] of Object.entries(b.dae || {})) {
    const abertos = x => ((x.dae || {})[t] || []).filter(n => n.o && n.t != 'Start').map(n => n.ef[0] || n.nome), ids = x => new Set(((x.dae || {})[t] || []).filter(n => n.o).map(n => n.id)), A = ids(a), N = ids(b);
    if (!(a.dae || {})[t] || !abertos(b).length && !abertos(a).length) continue;
    const texto = q => contar(l.filter(q).map(n => n.ef[0] || n.nome)).map(([n, v]) => v > 1 ? `${v}× ${n}` : n).join(', '), sai = texto(n => A.has(n.id) && !N.has(n.id)), entra = texto(n => N.has(n.id) && !A.has(n.id));
    if (sai || entra) add('dae:' + t, `Daevanion · ${((D && D.tabuleiros) || {})[t] || t}`, sai, entra);
  }
  const [antes, agora] = [a, b].map(x => { const f = x.perfil && x.perfil.faccao; return f ? lerPantheon(x, f) : null });
  if (antes && agora) for (const t in agora.por) { const texto = p => Object.entries(p.por[t]).map(([g, v]) => `${g} ${v}`).join(', '); if (texto(antes) != texto(agora)) add('pan:' + t, 'Pantheon · ' + TIPOS_PAN[t][0], antes.colosso && t == 'colosso' ? antes.colosso.n : texto(antes), agora.colosso && t == 'colosso' ? agora.colosso.n : texto(agora)) }
  return r;
}
/* um aviso curto no canto, para o que deu certo sem mudar de página */
function recado(html, ms) { $('recado').innerHTML = `<button type="button" class="mini fraco" data-a="fecharRecado" aria-label="Fechar">×</button>` + html; $('recado').hidden = false; clearTimeout(recado.fim); recado.fim = setTimeout(() => $('recado').hidden = true, ms) }
function avisar(t) { recado(`<p>${esc(t)}</p>`, 5000) }
function registrar(eu, nome, l) { if (l.length) gravar('historico', [{t: Date.now(), eu, nome, l: l.slice(0, 60)}, ...ler('historico', [])].slice(0, 30)) }

const deLeitura = (j, c) => ({nome: j.perfil.nome, servidor: j.perfil.servidor, classe: j.perfil.classe, nivel: j.perfil.nivel, cp: j.perfil.cp, img: j.perfil.img, atributos: j.atributos, itens: j.itens, skills: j.skills, dae: j.dae, c: c.c, s: c.s, r: c.r, quando: Date.now()});
function chegouMeta(j, ha) { const novo = deLeitura(j, jogador), l = diferencas(jogador, novo); jogador = novo; jogador.quando -= ha; gravar('alvo', jogador); registrar(false, jogador.nome, l); return l }
/* o personagem da própria pessoa pode vir do jogo, pelo arquivo que o Aion2Dps grava. A página oficial entra se ela preferir, se o medidor não leu nada em um dia, ou para dizer o nome e o desenho de uma peça nova */
const peloJogo = () => ler('fonte', 'jogo') == 'jogo', doJogoAgora = () => D && D.fonte == 'jogo';
/* o jogo conta os cristais de verdade. Não dá para saber ainda se ele conta também os guardados, então um total maior, já visto ou escrito, continua valendo */
function cristaisDoJogo(l) { for (const [b, v] of Object.entries(l || {})) { const s = ler('cristais' + b, null); if (!s || v > s.v || s.de == 'estimado') gravar('cristais' + b, {v, de: 'jogo'}) } }
function chegouEu(j, ha) {
  const outraFonte = D && (D.fonte == 'jogo') != (j.fonte == 'jogo'), l = outraFonte ? [] : diferencas(D, j), primeira = !D || outraFonte; cristaisDoJogo(j.cristais); guardarDae(); D = j; guardarDae(); quando = Date.now() - ha; gravar('leitura', D); gravar('quando', quando); registrar(true, D.perfil.nome, l);
  const hoje = new Date().toLocaleDateString('sv'), cps = ler('cps', []).filter(x => x.d != hoje); if (D.perfil.cp) gravar('cps', [...cps, {d: hoje, cp: D.perfil.cp}].slice(-90));
  return primeira ? null : l;
}
async function atualizar(manual = false) {
  if (lendo || !perfil) return;
  const de = perfil.c, outro = base == 'jogador' && jogador && jogador.c && !coreano() ? jogador : null, antes = D && !coreano() ? missoes().L : [], mudou = {}; let pausa = CADA;
  const uma = async (q, c, chegou) => {
    L[q] = {...L[q], lendo: true, erro: '', n: null};
    try { const j = await json('api/personagem', {c: c.c, s: c.s, r: c.r, ...(manual ? {tudo: 1} : {}), ...(q == 'eu' && !visita() && c.r != 'kr' ? {n: D ? D.perfil.nome : c.nome, ...(peloJogo() ? {jogo: 1} : {})} : {})}); if (!perfil || de != perfil.c) return; const ha = 1000 * (j.ha || 0); delete j.ha; artes(j.itens); mudou[q] = chegou(j, ha); L[q] = {quando: Date.now() - ha, n: mudou[q] && mudou[q].length} }
    catch (e) { if (!perfil || de != perfil.c) return; if (e.limite) pausa = ESPERA_LIMITE; L[q] = {...L[q], lendo: false, erro: e.message} }
    desenhar();
  };
  lendo = true; erro = ''; const todas = [uma('eu', perfil, chegouEu), ...(outro ? [uma('meta', outro, chegouMeta)] : [])]; desenhar();
  await Promise.all(todas); if (!perfil || de != perfil.c) return;
  erro = L.eu.erro || ''; acertar(); await pedirPlano(); if (!perfil || de != perfil.c) return; pedirNiveis();
  if (antes.length && mudou.eu) conferir(antes, mudou.eu);
  lendo = false; proxima = Date.now() + pausa * 1000; desenhar(); contarNovidades(manual, mudou);
}
const tempo = s => s < 60 ? s + 's' : s < 3600 ? `${Math.floor(s / 60)}min` : s < 86400 ? `${Math.floor(s / 3600)}h` : `${Math.floor(s / 86400)} dias`;
const hora = t => new Date(t).toLocaleString('pt-BR', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'});
function relogio() {
  const agora = Date.now(), lido = {eu: quando, meta: jogador && jogador.quando};
  for (const el of document.querySelectorAll('[data-lido]')) {
    const q = el.dataset.lido, x = L[q], ha = lido[q] && tempo(Math.max(0, Math.round((agora - lido[q]) / 1000))), t = x.lendo ? 'lendo agora…' : x.erro ? `não atualizou${ha ? ` · dados de ${ha} atrás` : ''}` : ha ? `lido há ${ha}` : 'ainda não lido'; if (el.textContent != t) el.textContent = t;
  }
  const falta = Math.max(0, Math.round((proxima - agora) / 1000)), c = $('contagem');
  if (c) c.textContent = !auto ? 'Auto' : lendo ? '…' : `${Math.floor(falta / 60)}:${String(falta % 60).padStart(2, '0')}`;
  pintarHoje(); virarSem();
  if (auto && perfil && !lendo && !falta && !document.hidden && !arrasto && !$('janela').open && $('palco').hidden) atualizar();
}

/* ---------- avisos do que mudou ---------- */
const umaMudanca = (m, extra = '') => `<div class="muda">${m.img ? `<img src="${esc(m.img)}" alt="">` : `<i>${icone(m.k.startsWith('dae') ? 'Daevanion' : m.k.startsWith('pan') ? 'Pantheon' : 'Personagem')}</i>`}<div><b>${esc(m.o)}</b>${typeof extra == 'string' ? extra : ''}<span><span class="de">${esc(m.de)}</span>${SETA}<span class="para">${esc(m.para)}</span></span></div></div>`;
const quantas = n => `${n} mudança${n > 1 ? 's' : ''}`;
function contarNovidades(manual, mudou) {
  const quem = [['eu', D && D.perfil.nome], ['meta', jogador && jogador.nome]].filter(([q]) => q in mudou || L[q].erro && manual), total = soma(quem.map(([q]) => (mudou[q] || []).length)); if (!quem.length || (!manual && !total)) return;
  recado(quem.map(([q, nome]) => { const l = mudou[q] || []; return `<div><h4>${esc(nome)} <small>${L[q].erro ? `<span class="falta">não atualizou</span><br>${esc(L[q].erro)}` : l.length ? quantas(l.length) : 'nada mudou'}</small></h4>${l.slice(0, 4).map(umaMudanca).join('')}${l.length > 4 ? `<small>e mais ${l.length - 4}</small>` : ''}</div>` }).join('')
    + (total ? bt('janela', 'historico', 'Ver tudo', 'mini fraco') : quem.every(([q]) => L[q].erro) ? '<p class="nota">O que está na tela é da última leitura que deu certo.</p>' : `<p class="nota">${doJogoAgora() ? `Li o que o Aion2Dps gravou do seu jogo. O que você mudar lá aparece quando você voltar para o Illume, ou a cada ${CADA / 60} minutos com o Auto ligado.` : 'Li a página oficial agora. Se você acabou de mexer no jogo, ela pode demorar um pouco para mostrar.'}</p>`), total ? 14000 : 7000);
}

/* ---------- menu do lado: as páginas por assunto ---------- */
/* aberto, mostra os nomes; fino, só os desenhos, e abre por cima da página com o mouse ou o teclado. Fica fino sozinho em janela estreita e no Mapa, que precisam da largura.
   No celular vira uma barra embaixo com as mais usadas, e "Menu" sobe a lista toda */
const GRUPOS = [['', ['Início', 'Objetivos', 'Mapa']], ['Semana', ['Season', 'Abismo', 'Arena', 'Nightmare', 'Growth']], ['Evolução', ['Personagem', 'Inventário', 'Equipamento', 'Arcanas', 'Skills', 'Daevanion', 'Pantheon', 'Títulos', 'Genus']], ['Combate', ['Bosses', 'Calculadora', 'Lutas']], ['Comparar', ['Builds', 'Classes']], ['Ajustes', ['Aion2Dps']]], NOME_ABA = {Personagem: 'Visão geral', Genus: 'Genus Insight', Growth: 'Growth Dungeon', Classes: 'Outras classes'};
const NO_CELULAR = ['Início', 'Objetivos', 'Equipamento', 'Mapa', 'Builds']; // as quatro primeiras que existirem
const itemMenu = t => bt('aba', t, `${icone(t)}<span>${NOME_ABA[t] || t}</span>`);
const telaAbas = () => GRUPOS.map(([g, l]) => [g == 'Evolução' && visita() ? 'Perfil aberto' : g, l.filter(t => abasVisiveis().includes(t))]).filter(x => x[1].length).map(([g, l]) => `<div class="grupo" role="group" aria-label="${g || 'Principal'}">${g ? `<small>${g}</small>` : ''}${l.map(t => itemMenu(t) + (t == 'Mapa' ? LOGO : '')).join('')}</div>`).join('');
const telaBaixo = () => NO_CELULAR.filter(t => abasVisiveis().includes(t)).slice(0, 4).map(itemMenu).join('') + bt('gaveta', '', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg><span>Menu</span>', '', 'aria-controls="lado" aria-expanded="false"');
/* a página aberta é marcada sem refazer o menu: o foco do teclado e o rolar da lista continuam onde estavam */
function marcarAba() {
  for (const b of document.querySelectorAll('#abas button,#baixo [data-a=aba]')) { const e = b.dataset.v == aba; b.classList.toggle('sel', e); if (e) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current') }
  const p = $('prende'), fino = document.documentElement.classList.contains('menu-fino'), diz = fino ? 'Deixar o menu aberto' : 'Recolher o menu'; p.title = diz; p.setAttribute('aria-label', diz); p.setAttribute('aria-expanded', !fino);
}
function gaveta(abre) { document.body.classList.toggle('gaveta', abre); const b = document.querySelector('#baixo [data-a=gaveta]'); if (b) b.setAttribute('aria-expanded', abre) }
const ACOES_MENU = {
  menuFino: () => { const l = $('lado'); gravar('menu', document.documentElement.classList.toggle('menu-fino') ? 'fino' : 'aberto'); l.classList.add('agora'); for (const e of ['mouseleave', 'focusout']) l.addEventListener(e, () => l.classList.remove('agora'), {once: true}); marcarAba(); return false }, // recolhe na hora, mesmo com o mouse em cima
  gaveta: () => { gaveta(!document.body.classList.contains('gaveta')); return false },
};
document.addEventListener('click', e => { if (document.body.classList.contains('gaveta') && (!e.target.closest('#lado,#baixo') || e.target.closest('[data-a=aba],.ev-logo'))) gaveta(false) }, true);
document.addEventListener('keydown', e => { if (e.key == 'Escape') gaveta(false) });

/* ---------- a barra do alto: quem está aberto, a meta e a leitura ---------- */
/* é a mesma em todas as páginas e não muda de tamanho ao rolar: à esquerda o personagem e de onde vieram os dados, depois a meta, e à direita o Atualizar com o Auto */
const ABRE = '<svg class="abre" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5"/></svg>';
function telaQuem() {
  if (!perfil) return bt('boasVindas', '', icone('Personagem') + 'Escolher personagem', 'dono vago');
  const vendo = visita(), q = D ? D.perfil : perfil, img = q.img || perfil.img;
  return `<div class="dono ${vendo ? 'vendo' : ''}">${bt('janela', 'eu', '', 'cobre', `title="Trocar de personagem" aria-label="${esc(q.nome)}: trocar de personagem"`)}<span class="rosto ${L.eu.lendo ? 'lendo' : ''}">${img ? `<img src="${esc(img)}" alt="">` : ''}</span><div class="dono-diz"><p><b>${esc(q.nome)}</b>${ABRE}<span>${q.cp ? 'CP ' + num(q.cp) : esc(q.servidor || '')}</span></p><p class="dono-sub"><small>${esc([vendo ? 'só vendo' : '', coreano() ? 'Coreia' : '', q.classe].filter(Boolean).join(', '))}</small>${estadoDe('eu')}</p></div></div>`;
}
const telaAcoes = () => !perfil ? '' : `<div class="atualiza ${auto ? 'ligado' : ''}"><button type="button" data-a="atualizar" ${lendo ? 'disabled' : ''} aria-label="${lendo ? 'Lendo o personagem' : 'Atualizar'}" title="${base == 'jogador' && jogador ? esc(`Lê ${D ? D.perfil.nome : 'o seu personagem'} e ${jogador.nome} na página oficial`) : `Lê o personagem ${doJogoAgora() ? 'pelo que o Aion2Dps gravou do jogo' : 'na página oficial'}`}"><svg class="${lendo ? 'gira' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 6.3M20 4v7h-7"/></svg><span>${lendo ? 'Lendo…' : 'Atualizar'}</span></button><label title="${auto ? 'Automático ligado: o tempo é o que falta para a próxima leitura' : `Automático: lê de novo a cada ${CADA / 60} minutos enquanto a página estiver aberta`}"><input type="checkbox" id="auto" role="switch" aria-label="Atualizar sozinho a cada ${CADA / 60} minutos" ${auto ? 'checked' : ''}><i></i><span id="contagem">Auto</span></label></div>`;
const estadoDe = q => { const x = L[q]; return `<span class="lido"><i class="${x.lendo ? 'lendo' : x.erro ? 'ruim' : ''}"></i><span data-lido="${q}" class="${x.erro ? 'falta' : ''}" title="${esc(x.erro || '')}"></span>${q == 'eu' && D && D.fonte ? bt('janela', 'fonte', D.fonte == 'jogo' ? 'no jogo' : 'na página oficial', 'link', 'title="De onde vêm os seus dados"') : ''}${q != 'eu' && !x.lendo && !x.erro && x.n != null ? x.n ? bt('janela', 'historico', quantas(x.n), 'link') : '<span>· nada mudou</span>' : ''}</span>` };
/* no perfil de outra pessoa, o caminho de volta fica sempre no mesmo lugar */
function telaFaixa() {
  if (!perfil || !visita()) return '';
  return `<div class="visita"><span>Você está vendo o perfil de <b>${esc((D ? D.perfil : perfil).nome)}</b></span>${bt('principalAbrir', '', 'Voltar ao meu', 'mini')}${D && D.perfil.classe == minhaClasse() && !coreano() ? bt('visitaMeta', '', 'Usar como meta', 'mini fraco') : ''}${coreano() ? '' : bt('principalTrocar', '', 'Este é o meu personagem', 'link')}</div>`;
}
/* ---------- a meta: uma escolha só para o site todo. No alto fica um botão com a que está valendo; ele abre a janela com todas ---------- */
/* dano, danocp e cp têm os melhores da classe como referência; "skills" são os níveis que a pessoa escreveu; "jogador" e as builds dela copiam alguém.
   Nessas três, não perder CP é uma chave à parte. Por dentro são duas coisas: base (de quem vêm as metas) e focoSoul (o que pesa na conta) */
const metaAtual = () => semComparar() ? 'ninguem' : focoCp() == 'cp' ? 'cp' : base == 'padrao' ? focoCp() : base;
const metasProntas = () => faixaCp() ? ['dano', 'danocp', 'cp'] : ['dano'];
const nomeMeta = k => FOCOS[k] ? FOCOS[k][0] : k == 'skills' ? 'Minhas skills' : k == 'jogador' ? jogador ? jogador.nome : 'Um jogador' : k == 'ninguem' ? 'Nenhuma' : (acharBuild(k) || {nome: ''}).nome;
const dizMeta = k => FOCOS[k] ? FOCOS[k][2] : k == 'skills' ? 'Daevanion, Arcanas e peças seguem os níveis que você escreveu' : k == 'ninguem' ? 'escolha uma para ver o que melhorar' : `as skills, as Arcanas e o Daevanion de ${nomeMeta(k)}`;
/* o desenho de cada meta, igual no botão do alto, na janela e no Início: o rosto, quando é uma pessoa */
const DESENHO_META = {dano: 'M20 4l-10.500 10.500M20 4h-4.500L7 12.500l4.500 4.500L20 8.500zM5 14.500l4.500 4.500M7 17l-3 3', danocp: 'M12 3l7 2.500v5.500c0 4.500-3 8-7 10-4-2-7-5.500-7-10V5.500zM12 7.500v8M9.500 12.500h5', cp: 'M4 20h16M4 15l5-5 4 3.500L20 6M15.500 6H20v4.500', ninguem: 'M5 12h14'};
const figuraMeta = v => `<span class="rosto simbolo">${v == 'jogador' && jogador && jogador.img ? `<img src="${esc(jogador.img)}" alt="">` : DESENHO_META[v] ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${DESENHO_META[v]}"/></svg>` : icone(v == 'jogador' ? 'Personagem' : v == 'skills' ? 'Skills' : 'Builds')}</span>`;
const metaCopia = k => !['ninguem', ...Object.keys(FOCOS)].includes(k); // segue os níveis escritos, um jogador ou uma build
function barraDaMeta() {
  if (!perfil || !D || coreano()) return '';
  const k = metaAtual();
  return `<button type="button" class="meta-bt" data-a="janela" data-v="meta" aria-haspopup="dialog" title="${esc(dizMeta(k))}">${figuraMeta(k)}<span><small>Meta${metaCopia(k) && focoCp() == 'danocp' ? ', sem perder CP' : ''}</small><b>${esc(nomeMeta(k))}</b></span>${ABRE}</button>`;
}
/* na janela, embaixo das escolhas: o que só vale para a meta que copia alguém */
function maisDaMeta() {
  const k = metaAtual(); if (!metaCopia(k)) return '';
  const minhas = k == 'skills' && Object.keys(metas).filter(sk);
  return `<div class="mais-meta">${faixaCp() ? bt('seguraCp', '', '<i aria-hidden="true"></i>sem perder CP', 'chave ' + (focoCp() == 'danocp' ? 'sel' : ''), `aria-pressed="${focoCp() == 'danocp'}" title="Deixa de fora o que baixaria o seu Combat Power"`) : ''}${minhas ? `<small>${minhas.length ? `${minhas.filter(cumprida).length} de ${minhas.length} skills no nível que você quer` : 'nenhum nível escrito ainda'}</small>${bt('metaVai', 'Skills', 'Mudar os níveis', 'link')}` : ''}${alvo ? selo(alvo.r == 'kr' ? 'coreia' : 'global') + estadoDe('meta') : ''}${B && k != 'skills' ? bt('metaVai', B.id, 'Ver a build', 'link') : ''}</div>`;
}
const ACOES_META = {
  meta: v => { if (v == 'jogador' && !jogador) { abrirJanela('meta'); return false } if ($('janela').open) fecharJanela(); if (!FOCOS[v]) { usarBase(v); return false } gravar('focoSoul', v); if (base != 'padrao') { usarBase('padrao'); return false } },
  seguraCp: () => { gravar('focoSoul', focoSoul() == 'danocp' ? 'dano' : 'danocp'); pintarJanela(); $('janela').querySelector('.chave').focus() },
  metaVai: v => { fecharJanela(); return v == 'Skills' ? irPara(v) : ACOES.verBuild(v) },
};

/* ---------- versão nova do Illume ---------- */
/* o aviso fica embaixo do nome do site: o "Atualizar" do outro lado lê o personagem, e este troca o programa */
let versaoNova = null, instalando = false, erroNova = '';
const telaVersao = () => versaoNova ? bt('janela', 'versao', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg><span>Versão nova</span>', 'nova', 'title="Saiu uma versão nova do Illume: veja o que mudou e instale"') : '';
async function pedirVersao() { if (instalando) return; try { versaoNova = await json('api/versao') } catch { return } pintar('nova', telaVersao()) } // sem resposta: fica como estava
async function instalarNova() {
  instalando = true; erroNova = ''; pintarJanela();
  try {
    const r = await (await fetch('api/atualizar', {method: 'POST', headers: {'X-Illume': '1'}})).json(); if (r.erro) throw new Error(r.erro);
    sessionStorage.setItem('atualizou', 1); location.reload();
  } catch (e) { instalando = false; erroNova = e.name == 'TypeError' ? 'O Illume está desligado. Abra o programa de novo.' : e.message; if (janela == 'versao' && $('janela').open) pintarJanela(); else avisar('O Illume não atualizou: ' + erroNova) }
}
function contarAtualizacao() { if (sessionStorage.getItem('atualizou')) { sessionStorage.removeItem('atualizou'); avisar('Illume atualizado.') } }

/* ---------- janelas: escolher personagem, jogador ou build, e o histórico ---------- */
const lugarDe = c => `${c.servidor} (${String(c.r).toUpperCase()})${c.nivel ? ` · nível ${c.nivel}` : ''}`;
const achado = (acao, v, c, extra = '') => `<span class="achado">${`<button type="button" class="fraco" data-a="${acao}" data-v="${v}"><span class="rosto">${c.img ? `<img src="${esc(c.img)}" alt="" loading="lazy">` : ''}</span><span><b>${esc(c.nome)}</b><small>${esc(lugarDe(c))}</small></span></button>`}${extra}</span>`;
const formBusca = (quem, dica) => `<form data-busca="${quem}"><input placeholder="${dica}" aria-label="${dica}" autocomplete="off" maxlength="30"><button>Procurar</button></form><div class="achados" aria-live="polite"></div>`;
const recentes = (k, acao) => { const l = ler(k, []); return l.length ? `<h4>Usados antes</h4><div class="achados">${l.map((c, i) => achado(acao, `${k}:${i}`, c, bt('esquecer', `${k}:${i}`, '×', 'mini fraco', 'title="Tirar da lista" aria-label="Tirar da lista"'))).join('')}</div>` : '' };
const JANELAS = {
  eu: () => ['Trocar de personagem', formBusca('eu', 'Nome do personagem') + recentes('recentesEu', 'abrir') + (D && D.fonte ? `<p class="fila">${bt('janela', 'fonte', 'De onde vêm os seus dados', 'mini fraco')}</p>` : '')],
  fonte: () => {
    const usa = peloJogo() ? 'jogo' : 'oficial', op = (v, img, nome, sub) => `<button type="button" class="fraco ${v == usa ? 'sel' : ''}" data-a="fonte" data-v="${v}" aria-pressed="${v == usa}"><span class="rosto emblema">${icone(img)}</span><span><b>${nome}</b><small>${sub}</small></span></button>`, falta = [...new Set((D.faltam || []).map(s => PECA[s] || 'uma Arcana'))];
    return ['De onde vêm os seus dados', `<div class="escolhas">${op('jogo', 'Lutas', 'Meu jogo', `o que o Aion2Dps leu · há ${tempo(D.medidor ?? 0)}`)}${op('oficial', 'Mapa', 'Página oficial', 'a ficha pública do site do Aion')}</div>
      ${usa == 'jogo' && D.fonte != 'jogo' ? '<p class="nota">O Aion2Dps não lê o seu personagem há mais de um dia, então usei a página oficial. Com ele aberto, entre no personagem.</p>' : ''}${falta.length && D.fonte == 'jogo' ? `<p class="nota">Ainda não conheço por inteiro: ${esc(falta.join(', '))}. Aperte Atualizar para perguntar à página oficial.</p>` : ''}
      <p class="nota">Pelo jogo, CP, peças, Arcanas, skills, atributos e Daevanion aparecem assim que você volta do jogo, sem esperar o site. Nomes e desenhos de peça nova ainda vêm da página oficial, uma vez só. Os outros jogadores vêm sempre dela.</p><p class="fila">${bt('conAbrir', '', 'Ver a conexão com o Aion2Dps', 'mini fraco')}</p>`];
  },
  meta: () => {
    const k = metaAtual(), op = (v, sub) => `<button type="button" class="fraco ${v == k ? 'sel' : ''}" data-a="meta" data-v="${v}" aria-pressed="${v == k}">${figuraMeta(v)}<span><b>${esc(nomeMeta(v))}</b><small>${esc(sub)}</small></span></button>`;
    return ['Escolher a meta', `<div class="escolhas">${metasProntas().map(v => op(v, dizMeta(v))).join('')}${op('skills', 'os níveis que você escreve na página Skills')}${jogador ? op('jogador', `jogador${jogador.cp ? ', CP ' + num(jogador.cp) : ''}`) : ''}${minhasBuilds().filter(p => p.classe == classe()).map(p => op(p.id, 'sua build')).join('')}${op('ninguem', 'só a visão geral do personagem')}</div>${maisDaMeta()}
      <h4>${jogador ? 'Outro jogador' : 'Um jogador'} <small>da classe ${esc(classe())}</small></h4>` + formBusca('alvo', 'Nome do jogador') + recentes('recentesAlvo', 'alvo') + `<p class="fila">${bt('janelaNova', '', 'Criar build do zero', 'mini fraco')}</p>`];
  },
  versao: () => ['Versão nova do Illume', `<h4>O que mudou</h4><ul class="novidades">${versaoNova.mudancas.slice(0, 8).map(m => `<li>${esc(m)}</li>`).join('')}</ul>${versaoNova.mudancas.length > 8 ? `<p class="nota">e mais ${versaoNova.mudancas.length - 8}</p>` : ''}
    <p class="nota">Leva alguns segundos e a página recarrega sozinha. Seus personagens, builds e metas continuam como estão.</p>${erroNova ? `<p class="falta" role="alert">${esc(erroNova[0].toUpperCase() + erroNova.slice(1))}</p>` : ''}
    <p class="fila">${bt('instalarNova', '', instalando ? 'Instalando…' : erroNova ? 'Tentar de novo' : 'Instalar agora', '', instalando ? 'disabled' : '')}${instalando ? '' : bt('fecharJanela', '', 'Depois', 'fraco')}</p>`],
  historico: () => ['O que mudou', ler('historico', []).map(h => `<div class="momento"><h4>${esc(h.nome)} <small>${h.eu ? 'seu personagem' : 'jogador da meta'} · ${hora(h.t)}</small></h4>${h.l.map(umaMudanca).join('')}</div>`).join('') || '<p>Nenhuma mudança registrada ainda. Cada leitura que trouxer algo novo aparece aqui.</p>'],
};
let janela = '';
function pintarJanela() { const [titulo, corpo] = JANELAS[janela](); $('janela').innerHTML = `<div class="titulo"><h2>${titulo}</h2>${bt('fecharJanela', '', '×', 'mini fraco', 'aria-label="Fechar"')}</div>${corpo}` }
function abrirJanela(k) { janela = k; $('recado').hidden = true; pintarJanela(); if (!$('janela').open) $('janela').showModal(); const i = $('janela').querySelector('input'); if (i) i.focus() }
const fecharJanela = () => $('janela').close();

async function procurar(form) {
  const quem = form.dataset.busca, n = form.querySelector('input').value.trim(), a = form.nextElementSibling; if (!n) return;
  a.innerHTML = '<p class="nota">procurando…</p>';
  try { achados[quem] = await json('api/buscar', {n}) } catch (e) { a.innerHTML = `<p class="falta">${esc(e.message)}</p>`; return }
  const acao = {eu: 'abrir', alvo: 'alvo', palco: 'palcoEscolher'}[quem];
  a.innerHTML = achados[quem].length ? achados[quem].slice(0, 12).map((c, i) => achado(acao, `${quem}:${i}`, c)).join('') : '<p class="nota">Nenhum personagem com esse nome. Confira as letras: o nome precisa ser o mesmo do jogo.</p>';
}
async function usarAlvo(c) {
  const de = perfil && perfil.c; if (!D) return; if (janela != 'meta' || !$('janela').open) abrirJanela('meta');
  const a = $('janela').querySelector('form + .achados'), diz = (t, cls) => a.innerHTML = `<p class="${cls}">${esc(t)}</p>`; diz(`lendo ${c.nome}…`, 'nota'); let j;
  try { j = await json('api/personagem', {c: c.c, s: c.s, r: c.r}) } catch (e) { return diz(e.message, 'falta') }
  if (!perfil || de != perfil.c) return;
  if (j.perfil.classe != classe()) return diz(`${c.nome} é ${j.perfil.classe}. Escolha alguém da classe ${classe()}.`, 'falta');
  artes(j.itens); const novo = deLeitura(j, c); lembrar('recentesAlvo', {...c, img: novo.img});
  if (jogador && jogador.c == c.c) registrar(false, novo.nome, diferencas(jogador, novo));
  jogador = novo; gravar('alvo', jogador); L.meta = {quando: Date.now(), n: null}; fecharJanela(); usarBase('jogador');
}

/* ---------- abertura e boas-vindas ---------- */
/* a abertura curta cobre o carregamento, uma vez por visita; as boas-vindas aparecem só até a pessoa escolher o personagem dela */
const ASTRO = '<svg class="astro" viewBox="-60 -60 120 120" aria-hidden="true"><g class="raios"><path d="M0-56v-8M0 56v8M-56 0h-8M56 0h8M-38-38l-5-5M38-38l5-5M-38 38l-5 5M38 38l5 5"/></g><circle class="anel" r="46" pathLength="1"/><path class="estrela" pathLength="1" d="M0-40L9-9 40 0 9 9 0 40-9 9-40 0-9-9z"/></svg>';
const letras = t => [...t].map((l, i) => `<span style="--i:${i}">${l}</span>`).join('');
let passoPalco = '';
function pintarPalco(passo, texto = '') {
  const p = $('palco'); passoPalco = passo; p.className = 'p-' + passo; p.hidden = false; const pr = ler('principal', null);
  p.innerHTML = `<div class="ceu" aria-hidden="true"></div><div class="caixa">${{
    buscar: () => `${ASTRO}<h1 aria-label="Illume">${letras('Illume')}</h1><p class="lema">O próximo passo do seu personagem em Aion 2.</p>${texto ? `<p class="falta">${esc(texto)}</p>` : ''}
      ${pr ? `<div class="achados">${achado('palcoEscolher', 'principal', pr)}</div><p class="nota">ou procure outro</p>` : ''}${formBusca('palco', 'Nome do seu personagem')}
      <div class="fila">${bt('palcoSair', 'Builds', 'Montar uma build sem personagem', 'link')}${bt('palcoSair', 'Mapa', 'Só ver o mapa', 'link')}${bt('palcoSair', 'Classes', 'Só ver as classes', 'link')}</div>`,
    lendo: () => `<span class="rosto enorme lendo">${perfil.img ? `<img src="${esc(perfil.img)}" alt="">` : ''}</span><h1>${esc(perfil.nome)}</h1><p class="lema" role="status">Lendo a página oficial</p><ul class="etapas">${['Equipamento', 'Skills', 'Arcanas', 'Daevanion'].map((t, i) => `<li style="--i:${i}">${icone(t)}${t}</li>`).join('')}</ul>`,
    pronto: () => { const q = D.perfil; return `<span class="rosto enorme">${q.img ? `<img src="${esc(q.img)}" alt="">` : ''}</span><h1>${esc(q.nome)}</h1><p class="lema">${esc([q.classe, 'nível ' + q.nivel, q.servidor].join(' · '))}</p><b class="cp" id="cpPalco">${num(q.cp || 0)}</b><small>Combat Power</small>
      <h4>Qual é a sua meta?</h4><div class="opcoes">${CLASSES.classes[q.classe] ? metasProntas().map(v => `<button type="button" class="fraco" data-a="palcoPronto" data-v="${v}"><img src="${iconeClasse(q.classe)}" alt=""><b>${nomeMeta(v)}</b><small>${dizMeta(v)}</small></button>`).join('') : ''}<button type="button" class="fraco" data-a="palcoPronto" data-v="jogador"><span class="mais">+</span><b>Um jogador</b><small>siga a build de alguém que você conhece</small></button><button type="button" class="fraco" data-a="palcoPronto" data-v="ninguem"><span class="mais">–</span><b>Nenhuma</b><small>só uma visão geral do seu personagem</small></button></div><p class="nota">Dá para trocar quando quiser, no topo da página.</p>` },
  }[passo]()}</div>`;
  if (passo == 'buscar' && !pr) p.querySelector('input').focus({preventScroll: true});
  if (passo == 'pronto') subirNumero($('cpPalco'), D.perfil.cp || 0);
}
function subirNumero(el, ate) {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const t0 = performance.now(), passo = t => { const x = Math.min(1, (t - t0) / 1100); el.textContent = num(Math.round(ate * (1 - (1 - x) ** 3))); if (x < 1 && el.isConnected) requestAnimationFrame(passo) }; requestAnimationFrame(passo);
}
function fecharPalco() { const p = $('palco'); if (p.hidden) return; p.classList.add('sai'); setTimeout(() => { p.hidden = true; p.innerHTML = ''; p.className = '' }, 450) }
async function palcoEscolher(c) {
  gravar('principal', c); if (perfil && perfil.c == c.c && D) { perfil = {...perfil, ...c} } else abrir(c); pintarPalco('lendo'); const t0 = Date.now();
  while (lendo || Date.now() - t0 < 1600) await new Promise(r => setTimeout(r, 120));
  if (passoPalco != 'lendo' || !perfil || perfil.c != c.c) return; if (!D) return pintarPalco('buscar', erro || 'Não consegui ler esse personagem.');
  if (D.perfil.img && !c.img) { const com = {...c, img: D.perfil.img}; gravar('principal', com); gravar('perfil', com); lembrar('recentesEu', com) }
  pintarPalco('pronto');
}
const ACOES_TOPO = {
  atualizar: () => { atualizar(true); return false }, fecharRecado: () => { $('recado').hidden = true; return false }, janela: v => { abrirJanela(v); return false }, fonte: v => { fecharJanela(); if (v != (peloJogo() ? 'jogo' : 'oficial')) { gravar('fonte', v); atualizar() } return false }, fecharJanela: () => { fecharJanela(); return false }, instalarNova: () => { instalarNova(); return false },
  janelaNova: () => { fecharJanela(); ACOES.novaBuild() },
  abrir: v => { const c = escolhido(v); fecharJanela(); abrir(c); return false }, alvo: v => { usarAlvo(escolhido(v)); return false },
  esquecer: v => { const [k, i] = v.split(':'); gravar(k, ler(k, []).filter((_, j) => j != i)); pintarJanela(); return false },
  boasVindas: () => { pintarPalco('buscar'); return false }, palcoEscolher: v => { palcoEscolher(v == 'principal' ? ler('principal', null) : escolhido(v)); return false },
  palcoSair: v => { gravar('entrou', 1); fecharPalco(); irPara(v) }, palcoPronto: v => { gravar('entrou', 1); fecharPalco(); irPara('Início'); if (FOCOS[v]) { gravar('focoSoul', v); v = 'padrao' } if (v != 'jogador') { usarBase(v); return false } desenhar(); abrirJanela('meta'); return false },
  ...ACOES_META, ...ACOES_MENU,
};
document.addEventListener('change', e => { if (e.target.id == 'auto') { auto = e.target.checked; gravar('auto', auto); if (auto) proxima = Date.now() + CADA * 1000; desenhar() } });
document.addEventListener('click', e => { if (e.target == $('janela')) fecharJanela() }); // clicar fora fecha
