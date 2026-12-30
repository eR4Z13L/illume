/* ---------- os horários do jogo: o quadro do Início e o aviso embaixo do Mapa, no menu ---------- */
/* em minutos do dia no relógio do servidor, que é o da região dele: a do Sul segue São Paulo. A nota da NC de 30/12/2026 escreve "21h (PST/CET)", a mesma hora em cada região, e assim contam Shugo.GG, Questlog e kisk (conferidos em 30/12/2026).
   O metabot usa um relógio só, o da Coreia, para todo o Global: errava em 12 horas a arena, o cerco e o Nahma daqui, e em 2 a fenda. utc: no mesmo instante em todo lugar, como a virada do dia e a da semana, ou de hora em hora.
   cada: repete a cada tantos minutos; entra: por quantos minutos ainda dá para entrar depois que começa; dias: 0 é domingo; curto: o nome no menu, que é estreito. O desenho de cada um é eventos/<id>.webp */
const FUSOS = {la: 'America/Sao_Paulo', nae: 'America/New_York', naw: 'America/Los_Angeles', eu: 'Europe/Berlin', as: 'Asia/Tokyo'};
const aCada = (de, ate, passo) => Array.from({length: (ate - de) / passo + 1}, (_, i) => de + i * passo);
const TODO_DIA = [0, 1, 2, 3, 4, 5, 6], VIRADAS = {dia: {utc: true, dias: TODO_DIA, horas: [420]}, semana: {utc: true, dias: [3], horas: [420]}};
const EVENTOS = [
  {id: 'shugo', cor: '#ffb04a', nome: 'Shugo Festival', utc: true, cada: 60, de: 0, entra: 3, vez: 'Toda hora', diz: 'Minijogo rápido em Verteron e Altgard, um diferente por vez.'},
  {id: 'invasao', cor: '#ff6a4a', nome: 'Dimensional Invasion', utc: true, cada: 60, de: 30, entra: 3, vez: 'Toda hora', diz: 'Ondas de inimigos e chefes num ponto de Verteron ou Altgard.'},
  {id: 'fenda', cor: '#a58bff', nome: 'Spacetime Rift', cada: 180, de: 120, entra: 10, vez: 'A cada 3 horas', diz: 'Portal para as terras da outra facção, em lugar sorteado. Fecha em 10 minutos.'},
  {id: 'kaira', cor: '#a9c47a', nome: 'Watcher Kaira', cada: 180, de: 60, vez: 'A cada 3 horas', diz: 'Chefe de campo nível 65, em Chaotic Lower Reshanta.'},
  {id: 'argo', cor: '#5fd0cf', nome: 'Argo, the Spirit King', curto: 'Argo', cada: 720, de: 630, vez: '2 vezes por dia', diz: 'Chefe de campo nível 65, em Chaotic Lower Reshanta.'},
  {id: 'arena', cor: '#7ebeff', nome: 'Arena of Tactics', dias: TODO_DIA, horas: [660, 1140], dura: [180, 120], vez: '2 vezes por dia', diz: 'PvP de 10 contra 10. Fica aberta por 2 ou 3 horas.'},
  {id: 'outland', cor: '#4fe0a0', nome: 'Abyss Outland', dias: TODO_DIA, horas: [...aCada(670, 820, 30), ...aCada(1210, 1420, 30)], vez: 'A cada 30 min, no almoço e à noite', diz: 'Battle royale solo, com equipamento igual para todos. Paga Wanderer’s Coins.'},
  {id: 'cerco', cor: '#5fe3e6', nome: 'Artifact Siege', dias: [4, 6], horas: [1260], vez: '2 vezes por semana', diz: 'Elyos contra Asmodians pelos artefatos, no Lower e no Middle Reshanta.'},
  {id: 'chefes', cor: '#ff7fa6', nome: 'Chefes do Cerco', dias: [4, 6], horas: [1290], vez: '2 vezes por semana', diz: 'Argo, Kaira e Tamasa no Lower Reshanta. Dramos, Ducal e Marakha no Middle.'},
  {id: 'nahma', cor: '#ff9a3c', nome: 'Guardian Lord Nahma', curto: 'Lord Nahma', dias: [0, 5], horas: [1260], vez: '2 vezes por semana', diz: 'Chefe de campo nível 65, no Lower Reshanta. No Middle, vem a versão Enraged.'},
];
const MINUTO = 60000, DIA = 1440 * MINUTO;
/* quanto somar ao horário universal para ter a hora do servidor, com o horário de verão de lá. Muda no máximo duas vezes por ano: vale guardar por hora */
const DIFERENCAS = {};
function diferenca(t) {
  const z = FUSOS[perfil && perfil.r] || FUSOS.la, k = z + Math.floor(t / 36e5);
  if (!(k in DIFERENCAS)) { const [, s, h, m] = /([+-])(\d+):?(\d*)/.exec(new Intl.DateTimeFormat('en-US', {timeZone: z, timeZoneName: 'longOffset'}).formatToParts(t).find(x => x.type == 'timeZoneName').value) || ['', '+', 0, 0]; DIFERENCAS[k] = (s == '-' ? -1 : 1) * (h * 60 + +m) * MINUTO }
  return DIFERENCAS[k];
}
/* quando começa a próxima vez. Se ainda dá para entrar na que já começou, volta também a hora em que fecha. A conta é feita na hora do servidor e desfeita no fim; a hora que o horário de verão pula vale como a seguinte */
function proximaVez(e, agora) {
  if (!e.utc) { const {t, fecha} = proximaVez({...e, utc: true}, agora + diferenca(agora)), volta = x => { const a = x - diferenca(x), b = x - diferenca(a); return b + diferenca(b) == x ? b : Math.max(a, b) }; return fecha ? {t: volta(t), fecha: volta(fecha)} : {t: volta(t)} }
  if (e.cada) { const c = e.cada * MINUTO, de = e.de * MINUTO, t = Math.floor((agora - de) / c) * c + de, fecha = t + (e.entra || 0) * MINUTO; return agora < fecha ? {t, fecha} : {t: t + c} }
  const hoje = Math.floor(agora / DIA) * DIA, l = [];
  for (let d = -1; d <= 7; d++) if (e.dias.includes(new Date(hoje + d * DIA).getUTCDay())) e.horas.forEach((h, i) => l.push([hoje + d * DIA + h * MINUTO, (e.dura || [])[i] || 0]));
  const aberto = l.find(([t, dura]) => t <= agora && agora < t + dura * MINUTO); return aberto ? {t: aberto[0], fecha: aberto[0] + aberto[1] * MINUTO} : {t: l.find(([t]) => t > agora)[0]};
}
const agenda = agora => EVENTOS.map(e => ({e, ...proximaVez(e, agora)})).sort((a, b) => !a.fecha - !b.fecha || a.t - b.t);
const emQuanto = ms => { const m = Math.ceil(ms / MINUTO), h = Math.floor(m / 60); return m < 60 ? `${m} min` : h < 24 ? `${h}h${String(m % 60).padStart(2, '0')}` : `${Math.round(m / 1440)} dia${Math.round(m / 1440) > 1 ? 's' : ''}` };
const horaLocal = (t, agora) => { const d = new Date(t), h = d.toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'}); return d.toDateString() == new Date(agora).toDateString() ? `às ${h}` : `${d.toLocaleDateString('pt-BR', {weekday: 'long'}).replace('-feira', '')}, ${h}` };
const ateHora = (t, agora) => 'até ' + horaLocal(t, agora).replace('às ', ''), figuraEvento = e => `<img src="eventos/${e.id}.webp" alt="">`;

function htmlHoje(agora) {
  const vira = (k, n) => { const {t} = proximaVez(VIRADAS[k], agora); return `<p>${n} vira em <b>${emQuanto(t - agora)}</b> <small>${horaLocal(t, agora)}</small></p>` };
  return `<div class="hoje-alto"><h2>Hoje no jogo</h2>${vira('dia', 'O dia')}${vira('semana', 'A semana')}</div><ol>${agenda(agora).map(({e, t, fecha}) => `<li class="${fecha ? 'aberto' : t - agora <= 10 * MINUTO ? 'perto' : ''}" title="Horário dos guias de jogadores, já no seu relógio">${figuraEvento(e)}<div><strong>${esc(e.nome)}</strong><span><b>${fecha ? 'agora' : emQuanto(t - agora)}</b> <small>${fecha ? ateHora(fecha, agora) : horaLocal(t, agora)}</small></span></div><p>${esc(e.diz)} <small>${e.vez}.</small></p></li>`).join('')}</ol>`;
}
/* no menu: o que está aberto agora e, embaixo, os que começam juntos na próxima vez. Sempre há um a menos de meia hora. O anel em volta do desenho enche conforme a hora chega; com o menu fino, sobra só ele */
function htmlLogo(agora) {
  const l = agenda(agora), abertos = l.filter(x => x.fecha), depois = l.filter(x => !x.fecha), linhas = [...abertos.map(x => [x]), depois.filter(x => x.t == depois[0].t)];
  return linhas.map(q => {
    const {t, fecha} = q[0], quando = fecha ? 'agora' : 'em ' + emQuanto(t - agora), nomes = q.map(x => x.e.nome), hora = fecha ? ateHora(fecha, agora) : horaLocal(t, agora), cheio = fecha ? 1 : Math.max(0, 1 - Math.ceil((t - agora) / MINUTO) / 30);
    return bt('verHoje', '', `<i class="ev-figs">${q.map(x => `<i style="--c:${x.e.cor}">${figuraEvento(x.e)}</i>`).join('')}</i><span><b>${quando}</b>${q.map(x => `<small>${esc(x.e.curto || x.e.nome)}</small>`).join('')}</span>`, `ev-logo ev-${q.length} ${fecha ? 'aberto' : ''}`, `style="--p:${cheio.toFixed(2)}" title="${esc(nomes.join(' e '))}: ${quando}, ${hora}" aria-label="${esc(nomes.join(' e '))}: ${quando}, ${hora}"`);
  }).join('');
}
/* os dois lugares chegam vazios e o relógio do site preenche: assim o minuto que passa não refaz a página inteira */
const telaHoje = '<section class="painel hoje" id="hoje" aria-label="Horários do jogo"></section>', LOGO = '<div id="logo"></div>';
function pintarHoje() {
  for (const [id, html] of [['hoje', htmlHoje], ['logo', htmlLogo]]) { const el = $(id); if (!el) continue; const h = html(Date.now()); if (el.pintado === h) continue; el.innerHTML = el.pintado = h; if (id == 'logo') $('abas').style.setProperty('--ev', el.offsetHeight + 'px') }
}
