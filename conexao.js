/* Aion2Dps: se o Illume está achando os arquivos dele, de que pasta lê e o que veio de lá. Trocar a pasta só vale neste PC */
let conexao = {r: null, erro: '', lendo: false, aviso: '', achei: null};
const PASTA_DELE = '%APPDATA%\\Aion2Dps';
/* quieto: ao voltar para a janela, confere sem mexer na tela, para não trocar o botão debaixo do clique */
async function pedirConexao(corpo = {acao: 'ver'}, quieto = false) {
  if (!quieto) { conexao = {...conexao, lendo: true, erro: '', aviso: '', achei: corpo.acao == 'procurar' ? null : conexao.achei}; desenhar() }
  try {
    const q = await fetch('api/aion2dps', {method: 'POST', headers: {'X-Illume': '1'}, body: JSON.stringify(corpo)}); if (!q.ok) throw new Error('Feche a janela preta do Illume e abra o programa de novo.');
    const r = await q.json(); if (r.erro) throw new Error(r.erro); if (quieto && (conexao.lendo || ['pasta', 'achou', 'lutas'].every(k => conexao.r[k] == r[k]))) return;
    const mudou = conexao.r && conexao.r.pasta != r.pasta; conexao = {r, erro: '', lendo: false, aviso: corpo.acao == 'usar' ? r.achou ? 'Pronto. O Illume já está lendo desta pasta.' : '' : '', achei: r.achei || (corpo.acao == 'ver' ? conexao.achei : null)};
    if (mudou || corpo.acao == 'usar') { medidor = {de: '', r: null, leu: false, vez: 0}; lutas = {de: '', l: null, falta: 0, vez: -1, lendo: false, erro: ''}; if (D && !visita()) atualizar() }
  } catch (e) { if (quieto) return; conexao = {...conexao, lendo: false, erro: e.name == 'TypeError' ? 'O Illume está desligado. Abra o programa de novo.' : e.message} }
  if (aba == 'Aion2Dps') desenhar();
}
const haCon = t => tempo(Math.max(0, Math.round((Date.now() - t) / 1000)));
/* cada coisa que vem de lá: se veio, e o que acontece sem ela */
function partesCon() {
  const r = !visita() && medidor.r || {}, C = conexao.r || {}, meu = D && !visita() && !coreano();
  return [
    ['Seu personagem', r.ficha != null, `lido há ${tempo(Math.round(r.ficha || 0))}`, 'Vem do site oficial, que demora mais para mudar'],
    ['Barra e macro', !!r.barra, '', 'Você monta a barra na página Skills'],
    ['Arcanas guardadas', !!r.arcanas, r.arcanas ? `${r.arcanas.lista.length} cartas` : '', 'O Illume compara só as que você usa'],
    ['Peças do Pantheon', !!r.pantheon, '', 'Só as que estão colocadas'],
    ['Títulos', !!r.titulos, '', 'Você marca os que tem'],
    ['Genus Insight', !!r.genus, '', 'A página mostra só o que procurar em cada vaga'],
    ['Bolsa e baús', !!r.inventario, '', 'A página Inventário não aparece'],
    ['Missões e moedas da semana', !!r.semana, '', 'Você marca nas páginas da semana'],
    ['Lutas gravadas', C.lutas > 0, C.lutas > 0 ? `${num(C.lutas)}, a última há ${haCon(C.luta)}` : '', 'A página Lutas não aparece'],
  ].map(([nome, tem, diz, sem]) => ({nome, tem: tem && (nome == 'Lutas gravadas' || !!meu), diz, sem}));
}
function estadoCon(r) {
  if (!r) return conexao.lendo || !conexao.erro ? '<section class="painel con-estado" role="status"><h2>Procurando o Aion2Dps…</h2></section>' : `<section class="painel con-estado con-nao" role="alert"><h2>Não consegui conferir</h2><p>${esc(conexao.erro)}</p></section>`;
  const nome = D && !visita() ? D.perfil.nome : '', falta = r.achou && nome && medidor.leu && !(medidor.r && medidor.r.ficha != null);
  const titulo = r.achou ? 'Conectado' : r.escolhida ? 'A pasta que você escolheu não tem mais os arquivos' : 'Não encontrei o Aion2Dps';
  const diz = r.achou ? `${r.gravou ? `Ele gravou pela última vez há ${haCon(r.gravou)}.` : ''}${falta ? ` Ele ainda não leu ${esc(nome)}: com o Aion2Dps aberto, entre no jogo com esse personagem.` : ''}`
    : r.escolhida ? 'Ela pode ter mudado de lugar. Escolha outra aqui embaixo, ou volte para a pasta de sempre.' : 'Se você usa o Aion2Dps, diga aqui embaixo em que pasta ele grava. Se não usa, pode seguir: o Illume funciona sem ele.';
  return `<section class="painel con-estado ${r.achou ? 'con-sim' : 'con-nao'}"><div><h2>${titulo}</h2><p>${diz}</p><p class="con-pasta"><small>${r.achou ? 'Lendo de' : 'Procurei em'}</small> <code>${esc(r.pasta)}</code></p></div>${bt('conVer', '', conexao.lendo ? 'Conferindo…' : 'Conferir de novo', 'fraco', conexao.lendo ? 'disabled' : '')}</section>`;
}
function escolheCon(r) {
  const achei = conexao.achei, outras = achei && achei.filter(x => !x.usa);
  const lista = !achei ? '' : outras.length ? `<div class="con-achei"><h4>Achei ${outras.length == 1 ? 'esta pasta' : 'estas pastas'}</h4>${outras.map(x => bt('conUsar', x.pasta, `<code>${esc(x.pasta)}</code><small>${x.lutas ? `${num(x.lutas)} lutas, ` : ''}gravou há ${haCon(x.gravou)}</small>`, 'fraco')).join('')}</div>` : `<p class="nota" role="status">${achei.length ? 'Só achei a que já está em uso.' : 'Não achei em nenhum dos lugares de costume. Siga os passos abaixo.'}</p>`;
  return `<section class="painel"><h2>Escolher a pasta</h2>
    <p>É a pasta onde o Aion2Dps <b>guarda o que lê do jogo</b>, e não a pasta onde ele foi instalado. Dentro dela ficam os arquivos <code>history.db</code>, com as suas lutas, e <code>character.json</code>, com o seu personagem.</p>
    <p class="fila">${bt('conProcurar', '', conexao.lendo ? 'Procurando…' : 'Procurar no meu PC', '', conexao.lendo ? 'disabled' : '')}${r && r.escolhida ? bt('conUsar', '', 'Voltar para a pasta de sempre', 'fraco') : ''}</p>${lista}
    <h4>Ou aponte você mesmo</h4>
    <ol class="con-passos"><li>No Windows, aperte <b>tecla do Windows + R</b>.</li><li>Cole <code>${PASTA_DELE}</code> ${bt('conCopiar', PASTA_DELE, 'Copiar', 'mini fraco')} e aperte Enter.</li><li>Se abrir uma pasta com o <code>history.db</code> dentro, é ela. Clique na barra de endereço, copie e cole aqui.</li></ol>
    <form id="formPasta"><input id="conPasta" aria-label="Pasta do Aion2Dps" placeholder="C:\\Users\\você\\AppData\\Roaming\\Aion2Dps" autocomplete="off" spellcheck="false" maxlength="400"><button ${conexao.lendo ? 'disabled' : ''}>Usar esta pasta</button></form>
    ${conexao.erro && r ? `<p class="falta" role="alert">${esc(conexao.erro)}</p>` : ''}${conexao.aviso ? `<p class="bom" role="status">${esc(conexao.aviso)}</p>` : ''}</section>`;
}
function telaConexao() {
  if (!conexao.r && !conexao.lendo && !conexao.erro) setTimeout(pedirConexao);
  const r = conexao.r, P = partesCon();
  return `${altoSem('Aion2Dps', 'O Illume lê o que esse programa grava enquanto você joga. É tudo neste PC: nada sai daqui.')}${estadoCon(r)}
    <div class="con-cols">${escolheCon(r)}<section class="painel"><h2>O que vem de lá</h2><ul class="con-partes">${P.map(p => `<li class="${p.tem ? 'tem' : ''}"><b>${p.nome}</b><small>${p.tem ? esc(p.diz || 'chegou') : esc(p.sem)}</small></li>`).join('')}</ul>
    <p class="nota">${!D ? 'Escolha o seu personagem para ver o que já chegou dele.' : visita() ? 'Você está vendo outro jogador. O Aion2Dps lê só os seus personagens.' : 'Onde não está marcado, o texto diz como fica sem o Aion2Dps. O resto do Illume funciona igual.'}</p></section></div>`;
}
const ACOES_CON = {
  conVer: () => { medidor.vez = 0; pedirConexao(); return false }, conProcurar: () => { pedirConexao({acao: 'procurar'}); return false }, conUsar: v => { pedirConexao({acao: 'usar', pasta: v}); return false },
  conCopiar: v => { navigator.clipboard.writeText(v).then(() => avisar('Copiado. Agora cole na janela que abriu com Windows + R.'), () => avisar('Não consegui copiar. Selecione o texto e aperte Ctrl + C.')); return false },
  conAbrir: () => { fecharJanela(); irPara('Aion2Dps') },
};
