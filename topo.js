'use strict';
/* ---------- leitura do site oficial: quem foi lido, quando e o que mudou ---------- */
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
function avisar(t) { $('recado').innerHTML = `<button type="button" class="mini fraco" data-a="fecharRecado" aria-label="Fechar">×</button><p>${esc(t)}</p>`; $('recado').hidden = false; clearTimeout(contarNovidades.fim); contarNovidades.fim = setTimeout(() => $('recado').hidden = true, 5000) }
function registrar(eu, nome, l) { if (l.length) gravar('historico', [{t: Date.now(), eu, nome, l: l.slice(0, 60)}, ...ler('historico', [])].slice(0, 30)) }

const deLeitura = (j, c) => ({nome: j.perfil.nome, servidor: j.perfil.servidor, classe: j.perfil.classe, nivel: j.perfil.nivel, cp: j.perfil.cp, img: j.perfil.img, atributos: j.atributos, itens: j.itens, skills: j.skills, dae: j.dae, c: c.c, s: c.s, r: c.r, quando: Date.now()});
function chegouMeta(j) { const novo = deLeitura(j, jogador), l = diferencas(jogador, novo); jogador = novo; gravar('alvo', jogador); registrar(false, jogador.nome, l); return l }
function chegouEu(j) {
  const l = diferencas(D, j), primeira = !D; guardarDae(); D = j; guardarDae(); quando = Date.now(); gravar('leitura', D); gravar('quando', quando); registrar(true, D.perfil.nome, l);
  const hoje = new Date().toLocaleDateString('sv'), cps = ler('cps', []).filter(x => x.d != hoje); if (D.perfil.cp) gravar('cps', [...cps, {d: hoje, cp: D.perfil.cp}].slice(-90));
  return primeira ? null : l;
}
async function atualizar(manual = false) {
  if (lendo || !perfil) return;
  const de = perfil.c, outro = base == 'jogador' && jogador && jogador.c && !coreano() ? jogador : null, antes = D && !coreano() ? missoes().L : [], mudou = {}; let pausa = CADA;
  const uma = async (q, c, chegou) => {
    L[q] = {...L[q], lendo: true, erro: '', n: null};
    try { const j = await json('api/personagem', {c: c.c, s: c.s, r: c.r}); if (!perfil || de != perfil.c) return; artes(j.itens); mudou[q] = chegou(j); L[q] = {quando: Date.now(), n: mudou[q] && mudou[q].length} }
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
  if (auto && perfil && !lendo && !falta && !document.hidden && !arrasto && !$('janela').open && $('palco').hidden) atualizar();
}

/* ---------- avisos do que mudou ---------- */
const umaMudanca = (m, extra = '') => `<div class="muda">${m.img ? `<img src="${esc(m.img)}" alt="">` : `<i>${icone(m.k.startsWith('dae') ? 'Daevanion' : m.k.startsWith('pan') ? 'Pantheon' : 'Personagem')}</i>`}<div><b>${esc(m.o)}</b>${typeof extra == 'string' ? extra : ''}<span><span class="de">${esc(m.de)}</span>${SETA}<span class="para">${esc(m.para)}</span></span></div></div>`;
const quantas = n => `${n} mudança${n > 1 ? 's' : ''}`;
function contarNovidades(manual, mudou) {
  const quem = [['eu', D && D.perfil.nome], ['meta', jogador && jogador.nome]].filter(([q]) => q in mudou || L[q].erro && manual), total = soma(quem.map(([q]) => (mudou[q] || []).length)); if (!quem.length || (!manual && !total)) return;
  $('recado').innerHTML = `<button type="button" class="mini fraco" data-a="fecharRecado" aria-label="Fechar">×</button>` + quem.map(([q, nome]) => { const l = mudou[q] || []; return `<div><h4>${esc(nome)} <small>${L[q].erro ? `<span class="falta">não atualizou</span><br>${esc(L[q].erro)}` : l.length ? quantas(l.length) : 'nada mudou'}</small></h4>${l.slice(0, 4).map(umaMudanca).join('')}${l.length > 4 ? `<small>e mais ${l.length - 4}</small>` : ''}</div>` }).join('')
    + (total ? bt('janela', 'historico', 'Ver tudo', 'mini fraco') : quem.every(([q]) => L[q].erro) ? '<p class="nota">O que está na tela é da última leitura que deu certo.</p>' : '<p class="nota">Li a página oficial agora. Se você acabou de mexer no jogo, ela pode demorar um pouco para mostrar.</p>');
  $('recado').hidden = false; clearTimeout(contarNovidades.fim); contarNovidades.fim = setTimeout(() => $('recado').hidden = true, total ? 14000 : 7000);
}

/* ---------- cabeçalho: páginas por assunto, a meta e quem está aberto ---------- */
const GRUPOS = [['', ['Início']], ['O que fazer', ['Objetivos', 'Builds', 'Mapa']], ['Seu personagem', ['Personagem', 'Equipamento', 'Arcanas', 'Skills', 'Daevanion', 'Pantheon', 'Calculadora', 'Lutas']], ['Outros jogadores', ['Ranking']]], NOME_ABA = {Personagem: 'Visão geral'};
const telaAbas = () => GRUPOS.map(([g, l]) => [g, l.filter(t => abasVisiveis().includes(t))]).filter(x => x[1].length).map(([g, l]) => `<div class="grupo" role="group" aria-label="${g || 'Início'}"><small>${g == 'Seu personagem' && visita() ? 'Perfil aberto' : g}</small><div>${l.map(t => bt('aba', t, icone(t) + (NOME_ABA[t] || t), t == aba ? 'sel' : '', t == aba ? 'aria-current="page"' : '')).join('')}</div></div>`).join('');
const telaAcoes = () => !perfil ? bt('boasVindas', '', 'Escolher personagem', 'mini') : `<div class="atualiza ${auto ? 'ligado' : ''}"><button type="button" data-a="atualizar" ${lendo ? 'disabled' : ''} title="${base == 'jogador' && jogador ? esc(`Lê ${D ? D.perfil.nome : 'o seu personagem'} e ${jogador.nome} na página oficial`) : 'Lê o personagem na página oficial'}"><svg class="${lendo ? 'gira' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 6.3M20 4v7h-7"/></svg>${lendo ? 'Lendo…' : 'Atualizar'}</button><label title="${auto ? 'Automático ligado: o tempo é o que falta para a próxima leitura' : `Automático: lê de novo a cada ${CADA / 60} minutos enquanto a página estiver aberta`}"><input type="checkbox" id="auto" role="switch" aria-label="Atualizar sozinho a cada ${CADA / 60} minutos" ${auto ? 'checked' : ''}><i></i><span id="contagem">Auto</span></label></div>`;
const estadoDe = q => { const x = L[q]; return `<span class="lido"><i class="${x.lendo ? 'lendo' : x.erro ? 'ruim' : ''}"></i><span data-lido="${q}" class="${x.erro ? 'falta' : ''}" title="${esc(x.erro || '')}"></span>${!x.lendo && !x.erro && x.n != null ? x.n ? bt('janela', 'historico', quantas(x.n), 'link') : '<span>· nada mudou</span>' : ''}</span>` };
function alguem({cls = '', rotulo, img, emblema, vazio, nome, sub, pe = '', acoes = ''}) {
  return `<section class="alguem ${cls}"><span class="rosto ${emblema ? 'emblema' : ''} ${cls.includes('lendo') ? 'lendo' : ''}">${img ? `<img src="${esc(img)}" alt="">` : vazio || ''}</span><div><small>${rotulo}</small><b>${esc(nome)}</b><small>${esc(sub)}</small>${pe}</div>${acoes ? `<span class="acoes">${acoes}</span>` : ''}</section>`;
}
/* ---------- a meta: uma escolha só para o site todo, sempre à vista no alto ---------- */
/* dano, danocp e cp têm os melhores da classe como referência; "skills" são os níveis que a pessoa escreveu; "jogador" e as builds dela copiam alguém.
   Nessas três, não perder CP é uma chave à parte. Por dentro são duas coisas: base (de quem vêm as metas) e focoSoul (o que pesa na conta) */
const metaAtual = () => semComparar() ? 'ninguem' : focoCp() == 'cp' ? 'cp' : base == 'padrao' ? focoCp() : base;
const metasProntas = () => faixaCp() ? ['dano', 'danocp', 'cp'] : ['dano'];
const nomeMeta = k => FOCOS[k] ? FOCOS[k][0] : k == 'skills' ? 'Minhas skills' : k == 'jogador' ? jogador ? jogador.nome : 'Um jogador' : k == 'ninguem' ? 'Nenhuma' : (acharBuild(k) || {nome: ''}).nome;
const dizMeta = k => FOCOS[k] ? FOCOS[k][2] : k == 'skills' ? 'Daevanion, Arcanas e peças seguem os níveis que você escreveu' : k == 'ninguem' ? 'escolha uma para ver o que melhorar' : `as skills, as Arcanas e o Daevanion de ${nomeMeta(k)}`;
function barraDaMeta() {
  if (!perfil || !D || coreano() || aba == 'Mapa') return ''; // o mapa não depende da meta e precisa do espaço
  const k = metaAtual(), l = [...metasProntas(), 'skills', 'jogador', ...(minhasBuilds().some(b => b.id == k) ? [k] : [])], foto = v => v != 'jogador' ? '' : jogador && jogador.img ? `<img src="${esc(jogador.img)}" alt="">` : icone('Personagem');
  return `<div class="barra-meta"><b>Meta</b><span class="troca" role="group" aria-label="Meta do site">${l.map(v => bt('meta', v, foto(v) + esc(nomeMeta(v)) + (v == 'jogador' && !jogador ? '…' : ''), v == k ? 'sel' : '', `aria-pressed="${v == k}" title="${esc(dizMeta(v))}"`)).join('')}</span>${faixaCp() && !['ninguem', ...Object.keys(FOCOS)].includes(k) ? bt('seguraCp', '', `<i aria-hidden="true"></i>sem perder CP`, 'chave ' + (focoCp() == 'danocp' ? 'sel' : ''), `aria-pressed="${focoCp() == 'danocp'}" title="Deixa de fora o que baixaria o seu Combat Power"`) : ''}<small>${esc(dizMeta(k))}</small></div>`;
}
const ACOES_META = {
  meta: v => { if (v == 'jogador' && !jogador) { abrirJanela('meta'); return false } if ($('janela').open) fecharJanela(); if (!FOCOS[v]) { usarBase(v); return false } gravar('focoSoul', v); if (base != 'padrao') { usarBase('padrao'); return false } },
  seguraCp: () => gravar('focoSoul', focoSoul() == 'danocp' ? 'dano' : 'danocp'),
};
/* dois cartões, sempre no mesmo lugar: o personagem aberto e a meta dele */
function telaFaixa() {
  if (!perfil || aba == 'Mapa') return '';
  const vendo = visita(), q = D ? D.perfil : perfil, kr = coreano();
  return `<div class="palanque">${alguem({cls: `eu ${vendo ? 'vendo' : ''} ${L.eu.lendo ? 'lendo' : ''}`, rotulo: vendo ? 'Vendo o perfil de' : 'Meu personagem', img: q.img || perfil.img, nome: q.nome, sub: [q.classe, q.servidor, kr && 'Coreia', q.cp && 'CP ' + num(q.cp)].filter(Boolean).join(' · '), pe: vendo && !kr ? `<span class="lido">${bt('principalTrocar', '', 'é o meu personagem', 'link')}</span>` : estadoDe('eu'),
    acoes: vendo ? bt('principalAbrir', '', 'Voltar ao meu', 'mini') + (D && D.perfil.classe == minhaClasse() ? bt('visitaMeta', '', 'Usar como meta', 'mini fraco') : '') : bt('janela', 'eu', 'Trocar', 'mini fraco')})}${kr || !D ? '' : cartaoMeta()}</div>`;
}
function cartaoMeta() {
  const troca = bt('janela', 'meta', 'Trocar', 'mini fraco'), k = metaAtual();
  if (!B) return alguem({cls: 'vago', vazio: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>', rotulo: 'Meta', nome: 'Nenhuma', sub: 'só a visão geral do personagem', acoes: bt('janela', 'meta', 'Escolher', 'mini fraco')});
  if (k == 'cp') return alguem({cls: 'rival', rotulo: 'Meta', img: iconeClasse(classe()), emblema: true, nome: nomeMeta(k), sub: 'o que mais soma CP em cada parte do personagem', acoes: troca});
  if (k == 'skills') { const l = Object.keys(metas).filter(sk); return alguem({cls: 'rival', rotulo: 'Meta', vazio: icone('Skills'), nome: nomeMeta(k), sub: l.length ? `${l.filter(cumprida).length} de ${l.length} no nível que você quer` : 'nenhum nível escrito ainda', pe: `<span class="lido">${bt('aba', 'Skills', 'mudar os níveis', 'link')}</span>`, acoes: troca}) }
  if (alvo) return alguem({cls: `rival ${L.meta.lendo ? 'lendo' : ''}`, rotulo: `Meta ${selo(alvo.r == 'kr' ? 'coreia' : 'global')}`, img: alvo.img, nome: alvo.nome, sub: [alvo.classe, alvo.servidor, alvo.cp && 'CP ' + num(alvo.cp)].filter(Boolean).join(' · '), pe: estadoDe('meta'), acoes: troca});
  return alguem({cls: 'rival', rotulo: 'Meta', img: B.img, emblema: true, nome: nomeMeta(k), sub: B.minha ? 'sua build' : `o mais usado por ${CLASSES.classes[B.classe].n} dos melhores`, pe: `<span class="lido">${bt('verBuild', B.id, 'ver a build', 'link')}</span>`, acoes: troca});
}

/* ---------- versão nova do Illume ---------- */
/* o aviso fica junto do nome do site: o "Atualizar" do outro lado lê o personagem, e este troca o programa */
let versaoNova = null, instalando = false, erroNova = '';
const telaVersao = () => versaoNova ? bt('janela', 'versao', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>Versão nova', 'nova', 'title="Saiu uma versão nova do Illume: veja o que mudou e instale"') : '';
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
  eu: () => ['Trocar de personagem', formBusca('eu', 'Nome do personagem') + recentes('recentesEu', 'abrir')],
  meta: () => {
    const k = metaAtual(), foto = u => u ? `<img src="${esc(u)}" alt="">` : '', op = (v, figura, sub) => `<button type="button" class="fraco ${v == k ? 'sel' : ''}" data-a="meta" data-v="${v}" aria-pressed="${v == k}"><span class="rosto ${v == 'jogador' ? '' : 'emblema'}">${figura}</span><span><b>${esc(nomeMeta(v))}</b><small>${esc(sub)}</small></span></button>`;
    return ['Escolher a meta', `<div class="escolhas">${metasProntas().map(v => op(v, foto(iconeClasse(classe())), dizMeta(v))).join('')}${op('skills', icone('Skills'), 'os níveis que você escreve na página Skills')}${jogador ? op('jogador', foto(jogador.img) || icone('Personagem'), `jogador${jogador.cp ? ' · CP ' + num(jogador.cp) : ''}`) : ''}${minhasBuilds().filter(p => p.classe == classe()).map(p => op(p.id, foto(iconeClasse(p.classe)), 'sua build')).join('')}${op('ninguem', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>', 'só a visão geral do personagem')}</div>
      <h4>${jogador ? 'Outro jogador' : 'Um jogador'} <small>da classe ${esc(classe())}</small></h4>` + formBusca('alvo', 'Nome do jogador') + recentes('recentesAlvo', 'alvo') + `<p class="fila">${bt('janelaRanking', '', 'Escolher no Ranking', 'mini fraco')}${bt('janelaNova', '', 'Criar build do zero', 'mini fraco')}</p>`];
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
      <div class="fila">${bt('palcoSair', 'Builds', 'Montar uma build sem personagem', 'link')}${bt('palcoSair', 'Mapa', 'Só ver o mapa', 'link')}${bt('palcoSair', 'Ranking', 'Só ver o ranking', 'link')}</div>`,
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
  atualizar: () => { atualizar(true); return false }, fecharRecado: () => { $('recado').hidden = true; return false }, janela: v => { abrirJanela(v); return false }, fecharJanela: () => { fecharJanela(); return false }, instalarNova: () => { instalarNova(); return false },
  janelaRanking: () => { fecharJanela(); rank.classe = classe(); irPara('Ranking') }, janelaNova: () => { fecharJanela(); ACOES.novaBuild() },
  abrir: v => { const c = escolhido(v); fecharJanela(); abrir(c); return false }, alvo: v => { usarAlvo(escolhido(v)); return false },
  esquecer: v => { const [k, i] = v.split(':'); gravar(k, ler(k, []).filter((_, j) => j != i)); pintarJanela(); return false },
  boasVindas: () => { pintarPalco('buscar'); return false }, palcoEscolher: v => { palcoEscolher(v == 'principal' ? ler('principal', null) : escolhido(v)); return false },
  palcoSair: v => { gravar('entrou', 1); fecharPalco(); irPara(v) }, palcoPronto: v => { gravar('entrou', 1); fecharPalco(); irPara('Início'); if (FOCOS[v]) { gravar('focoSoul', v); v = 'padrao' } if (v != 'jogador') { usarBase(v); return false } desenhar(); abrirJanela('meta'); return false },
  ...ACOES_META,
};
document.addEventListener('change', e => { if (e.target.id == 'auto') { auto = e.target.checked; gravar('auto', auto); if (auto) proxima = Date.now() + CADA * 1000; desenhar() } });
document.addEventListener('click', e => { if (e.target == $('janela')) fecharJanela() }); // clicar fora fecha
