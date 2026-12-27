/* Demonstração: o mesmo site, sem o programa. As respostas que o programa daria vêm de demo/dados.json, gravadas num dia.
   Nada fica salvo no navegador depois de fechar a aba. */
(() => {
  const BAIXAR = 'https://github.com/eR4Z13L/illume#como-abrir-windows';
  class Guardado { // no lugar do localStorage, que no GitHub é dividido com os outros sites da mesma conta
    constructor() { try { Object.assign(this, JSON.parse(sessionStorage.getItem('illume-demo') || '{}')) } catch { /* segue vazio */ } }
    getItem(k) { return Object.hasOwn(this, k) ? this[k] : null }
    setItem(k, v) { this[k] = String(v); this.#salvar() }
    removeItem(k) { delete this[k]; this.#salvar() }
    #salvar() { try { sessionStorage.setItem('illume-demo', JSON.stringify(this)) } catch { /* sem espaço: vale só até recarregar */ } }
  }
  const caixa = new Guardado();
  Object.defineProperty(window, 'localStorage', {value: caixa});

  const buscar = window.fetch.bind(window);
  const dados = buscar('demo/dados.json').then(r => r.json()).then(d => {
    if (!caixa.getItem('principal')) {
      const [eu, ...outros] = d.pessoas.map(p => ({...p.quem, img: p.lido.perfil.img}));
      caixa.setItem('principal', JSON.stringify(eu)); caixa.setItem('perfil', JSON.stringify(eu)); caixa.setItem('entrou', '1');
      caixa.setItem('recentesEu', JSON.stringify([eu])); caixa.setItem('recentesAlvo', JSON.stringify(outros));
    }
    document.querySelector('#demo b').textContent = d.dia;
    return d;
  });

  const sem = t => { throw new Error(t) };
  window.PEDIDOS = []; // contas do Daevanion pedidas e não gravadas; demo/tirar.py usa
  const API = {
    personagem: (a, d) => (d.pessoas.find(p => p.quem.c == a.c) || sem('A demonstração só tem os personagens de exemplo.')).lido,
    buscar: (a, d) => { const l = d.pessoas.map(p => p.quem).filter(q => q.nome.toLowerCase().includes(a.n.toLowerCase())); return l.length ? l : sem('A busca só funciona no programa. Baixe o Illume para abrir o seu personagem.') },
    achar: (a, d) => (d.pessoas.find(p => p.quem.nome == a.n && p.quem.servidor == a.s) || sem('Na demonstração, só os personagens de exemplo abrem. No programa, qualquer um.')).quem,
    ranking: (a, d) => { const r = d.ranking[a.de], eu = d.pessoas[0]; return a.classe == eu.lido.perfil.classe && (a.de == 'coreia' || a.r == eu.quem.r) ? {...r, linhas: r.linhas.filter(x => !a.servidor || x.servidor == a.servidor)} : sem(`A demonstração só tem o ranking de ${eu.lido.perfil.classe}. No programa, as outras classes e regiões aparecem.`) },
    medidor: (a, d) => d.medidor,
    plano: (a, d) => { const p = d.planos.find(p => p.m == a.m && p.a == a.a); if (!p) window.PEDIDOS.push({m: a.m, a: a.a}); return p ? p.r : sem('a demonstração não refaz esta conta. No programa, ela sai em segundos.') },
  };
  window.fetch = async (url, op) => {
    const u = new URL(url, location.href), [, pasta, nome] = u.pathname.match(/(api|dados)\/(\w+)(?:\.json)?$/) || [];
    if (!pasta) return buscar(url, op);
    const d = await dados; if (pasta == 'dados') return buscar(url, op); // o site só começa com o exemplo já guardado
    let r; try { r = API[nome](Object.fromEntries(u.searchParams), d) } catch (e) { r = {erro: e.message} }
    return new Response(JSON.stringify(r));
  };

  document.head.insertAdjacentHTML('beforeend', '<style>#demo{margin:0 -18px;padding:7px 18px;text-align:center;background:#123a63;color:#eaf4ff;font-size:13px}@media(max-width:760px){#demo{margin:0 -12px;padding:7px 12px}}#demo a{color:#fff;font-weight:600}</style>');
  document.body.insertAdjacentHTML('afterbegin', `<div id="demo">Demonstração com dados de <b></b>. Para ver o seu personagem, <a href="${BAIXAR}">baixe o Illume</a>.</div>`);
})();
