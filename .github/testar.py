"""Confere o Illume que ja esta aberto neste PC: cada arquivo do site, o calculo do Daevanion e uma leitura de verdade."""
import functools, gzip, http.server, io, json, os, pathlib, shutil, sqlite3, subprocess, sys, tempfile, threading, time, types, urllib.error, urllib.parse, urllib.request, zipfile

RAIZ = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))
import atualizar, dae, medidor, oficial, servidor

BASE = f"http://127.0.0.1:{servidor.PORTA}"


def pedir(caminho, **args):
    with urllib.request.urlopen(BASE + urllib.parse.quote(caminho) + ("?" + urllib.parse.urlencode(args) if args else ""), timeout=90) as r:
        return r.read()


for c in servidor.ARQUIVOS:
    assert pedir(c), c
print(len(servidor.ARQUIVOS), "arquivos entregues")

no = lambda i, t, aberto, ef: {"id": i, "r": 0, "c": i, "g": "Common", "t": t, "o": aberto, "ef": ef}
r = dae.resolver({"1": [no(0, "Start", True, []), no(1, "Stat", True, ["HP +10"]), no(2, "Stat", False, ["HP +10"])]}, [])
assert r == {"abertos": [1], "cristais": 1}, r
r = dae.resolver({"1": [no(0, "Start", True, []), no(1, "Stat", False, ["HP +10"]), no(2, "Stat", False, ["HP +10"])]}, [], (), 2)
assert r == {"abertos": [1, 2], "cristais": 2}, r  # tabuleiro fechado: o total vem de quem pede
print("calculo do Daevanion ok")

for classe, x in json.loads(pedir("/dados/espec.json"))["classes"].items():
    assert x["skills"] and all(len(s["o"]) == 5 for s in x["skills"].values()), classe
print("especializacoes ok")

cp = json.loads(pedir("/dados/cp.json"))
assert all(0 < f["de"] < f["ate"] and set(cp["nomes"].values()) <= set(f["atributos"]) for f in cp["classes"].values())
mapas = [json.loads(pedir(c)) for c in servidor.ARQUIVOS if c.startswith("/dados/mapas/")]
assert len(mapas) == 6 and all(m["camadas"] and m["partes"] and all(c["pts"] for c in m["camadas"]) for m in mapas)
for m in mapas:
    nascem = {n for n, pts, _ in m["monstros"] if pts}
    assert all(p["m"] and {n for n, _ in p["m"]} <= nascem for p in m["pets"]), m["nome"]
    assert all(f"/mapa/{c['img'][1:]}.webp" in servidor.ARQUIVOS for c in m["camadas"] if c.get("img", "").startswith("@")), m["nome"]
print("mapas ok")

pecas = json.loads(pedir("/dados/pantheon.json"))["pecas"]
assert len(pecas) > 100 and all(f"/pantheon/{x['img']}.webp" in servidor.ARQUIVOS and x["g"] for x in pecas)
# uma leitura de verdade do medidor: 20 pecas, 16 colocadas. Os pontos sao os que o site oficial mostrava para esse personagem
lido = {"pieces": [{"id": n, "slot": v} for n, v in zip([10, 63, 52, 35, 120, 119, 118, 82, 84, 122, 54, 1008, 1032, 1021, 1023, 5014, 1005, 1007, 1013, 1022], [*range(1, 12), *range(13, 18), 0, 0, 0, 0])]}
do_jogo, medidor.do_jogo = medidor.do_jogo, lambda *a: {"pantheon": lido}
p = medidor.pantheon("x", 1)
medidor.do_jogo = do_jogo
usa = lambda l: [x for x in pecas if any(i % 1000000 in l for i in x.get("ids") or [])]
pontos = {d: sum(x["v"] for x in usa(p["postas"]) if d in x["d"]) for x in usa(p["postas"]) for d in x["d"]}
assert len(usa(p["postas"])) == 16 and len(usa(p["tem"])) == 20
assert pontos == {"Justice": 35, "Freedom": 18, "Illusion": 22, "Life": 25, "Time": 35, "Death": 36, "Wisdom": 32, "Destiny": 23, "Space": 18}, pontos
assert all(0 < x.get("p", 25) <= 25 for x in pecas)
print("pantheon ok")

s = json.loads(pedir("/dados/sorteio.json"))
assert s["fonte_cp"] and all(g["p"] >= 0 for g in s["cp_ponto"].values()) and s["soul_niveis"] == sorted(s["soul_niveis"])
for peca, linhas in s["soul_max"].items():
    assert set(linhas) <= set(s["soul_chance"][peca]) and all(len(v) == len(s["soul_niveis"]) and min(v) > 0 for v in linhas.values()), peca
print("linhas de soul bind ok")

ler_antes = oficial.get
oficial.get = lambda url, **q: {"mainStats": [{"id": "WeaponFixingDamage", "value": "126", "extra": "82"}] + [{"id": "AmplifyAllDamage", "value": "0%", "extra": "0.5%"}] * (q["enchantLevel"] - 15)}
assert oficial.niveis("x", 1, "la", [[12, 5, 15, 16]]) == {"12:5:15:16": {"amplifyalldamage": 50}}
oficial.get = ler_antes
print("CP por passo ok")

assert json.loads(pedir("/api/medidor", n="Ninguem", s=1, classe="Assassin")) is None
assert json.loads(pedir("/api/lutas", n="Ninguem", classe="Assassin")) in (None, {"lutas": [], "falta": 0})
print("sem o medidor instalado: ok")

# lutas inventadas, gravadas como o medidor grava: uma normal, uma que ele so viu em parte e uma estragada
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as t:
    alguem = lambda dano, parado, mortes, **k: {"name": "Fulano", "kind": "Player", "damage": dano, "idleSeconds": parado, "deaths": mortes, **k}
    luta = {"combatants": [alguem(1000, 30, 1, isLocal=True, quality={"back": 80, "qualityMeasuredHits": 100}), alguem(2000, 20, 0), alguem(400, 40, 3), alguem(100, 99, 0), {"kind": "EnemyPlayer", "damage": 9999}]}
    con = sqlite3.connect(pathlib.Path(t, "history.db"))
    con.execute("create table fights (id, start_utc, duration, kind, outcome, map_id, boss_npc_code, local_name, local_class, local_dps, record)")
    for i, (dur, rec) in enumerate([(100, gzip.compress(json.dumps(luta).encode())), (100, gzip.compress(json.dumps({**luta, "partialView": True}).encode())), (100, b"estragada"), (20, b"curta demais")]):
        con.execute("insert into fights values (?,?,?,'Boss','Kill',600042,2310508,'Eu','Assassin',1234.4,?)", (str(i), 621355968000000000 + 10_000_000 * (9 - i), dur, rec))
    con.commit(); con.close()
    antes, medidor.PASTA, medidor.RESUMOS = (medidor.PASTA, medidor.RESUMOS), pathlib.Path(t), pathlib.Path(t, "cache", "lutas.json")
    for folga in (30, 0):  # a segunda vez so usa o que ficou guardado
        r = medidor.todas_as_lutas("Eu", "Assassin", folga)
        assert r == {"falta": 0, "lutas": [{"t": 9000, "dur": 100, "fim": "Kill", "mapa": 600042, "nome": "Broodkeeper Nayatman", "lugar": "Dying Dramata's Nest", "nivel": "Conquest [Normal]", "dps": 1234,
                                            "costas": .8, "parado": .3, "mortes": 1, "gParado": .3, "gMortes": 1, "posto": 2, "de": 4}]}, r
    assert "Fulano" not in medidor.RESUMOS.read_text()
    medidor.PASTA, medidor.RESUMOS = antes
print("lutas por chefe ok")

r = json.loads(pedir("/api/versao"))
assert r is None or r["mudancas"], r
try:
    urllib.request.urlopen(urllib.request.Request(BASE + "/api/atualizar", method="POST"), timeout=30)
    raise AssertionError("aceitou atualizar a pedido de outro site")
except urllib.error.HTTPError as e:
    assert e.code == 403, e.code
# uma copia antiga recebe um ZIP com um arquivo mudado e outro novo, sem usar a internet
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as t:
    casa, velha, nova, zip_novo = pathlib.Path(t, "casa"), "a" * 40, "b" * 40, io.BytesIO()
    shutil.copytree(atualizar.AQUI, casa, ignore=shutil.ignore_patterns(".git", ".venv", "demo", "__pycache__", "cache", "versao-anterior"))
    with zipfile.ZipFile(zip_novo, "w") as z:
        for p in casa.rglob("*"):
            if p.is_file() and p.name not in ("versao.txt", "topo.js"):
                z.write(p, "illume/" + p.relative_to(casa).as_posix())
        z.writestr("illume/versao.txt", nova)
        z.writestr("illume/topo.js", "// mudou")
        z.writestr("illume/dados/novo.json", "{}")
    (casa / "versao.txt").write_text(velha)
    respostas = {f"compare/{velha}...main": {"status": "ahead", "commits": [{"commit": {"message": "Mudou\n\ndetalhe"}, "parents": [1]}, {"commit": {"message": "Merge"}, "parents": [1, 2]}]},
                 "commits/main/check-runs": {"check_runs": [{"status": "completed", "conclusion": "success", "head_sha": nova}]}}
    atualizar.AQUI, atualizar._vista = casa, (0.0, None)
    atualizar._ler = lambda url: zip_novo.getvalue() if url.endswith(f"/archive/{nova}.zip") else json.dumps(respostas[url.split("/illume/")[1]]).encode()
    sys.path.insert(0, str(casa))
    aberto = types.SimpleNamespace()
    assert atualizar.instalar(aberto) == {"versao": nova, "mudancas": ["Mudou"]}
    assert aberto.RequestHandlerClass is sys.modules["servidor"].Pedido and pathlib.Path(sys.modules["servidor"].__file__).parent.samefile(casa)
    assert (casa / "topo.js").read_text() == "// mudou" and (casa / "dados/novo.json").exists() and (casa / "versao.txt").read_text() == nova
    assert sorted(p.name for p in (casa / "versao-anterior").iterdir()) == ["topo.js", "versao.txt"]
atualizar._vista, respostas["commits/main/check-runs"]["check_runs"][0] = (0.0, None), {"status": "in_progress", "conclusion": None, "head_sha": nova}
atualizar.instalada = lambda: velha
assert atualizar.nova() is None and 0 < atualizar.ESPERA - (time.time() - atualizar._vista[0]) <= atualizar.LOGO, "com os testes andando, pergunta de novo logo"
print("atualizacao pelo proprio Illume ok")

# a conta de dano, com um personagem inventado: rende o esperado e respeita o teto de critico
if shutil.which("node"):
    conta = '''const D = require(process.argv[1]); D.carregar(JSON.parse(require("fs").readFileSync(process.argv[2], "utf8")));
      const f = {flat: 3000, atk: 20, crit: 1300, critP: 15, cdb: 15, db: 24, pve: 16, boss: 4, arma: 30, vel: 20, multi: 10, dobro: 10, perf: 10, pveAtk: 100, bossAtk: 100, costasAtk: 100, costas: 0, pen: 1600, recarga: 5, pedras: []};
      const nivel = {"Quick Slice": 12, "Savage Roar": 16, "Heart Gore": 16, "Insignia Explosion": 16, "Ambush": 16, "Exploit Weakness": 16, "Rear Smite": 16, "Assault Stance": 16, "Impact Hit": 16, "Determination": 16};
      const teclas = [{modo: "mao", pilha: ["Ambush"]}, {modo: "segurar", pilha: ["Quick Slice"]}, {modo: "macro", pilha: ["Insignia Explosion", "Heart Gore", "Savage Roar"]}];
      const dps = (x = {}, alvo = "chefe") => D.simular({...f, ...x}, nivel, teclas, {alvo}).dps, b = dps();
      console.log(JSON.stringify({chefe: b, boneco: dps({}, "boneco"), critico: dps({crit: 2000}) / b, pouco: dps({crit: 600}) / b, dano: dps({db: 34}) / b, arma: dps({arma: 40}) / b}))'''
    c = json.loads(subprocess.run(["node", "-e", conta, str(RAIZ / "dano.js"), str(RAIZ / "dados/dano.json")], capture_output=True, text=True, check=True).stdout)
    assert 15e3 < c["chefe"] < 60e3 and c["boneco"] > 2 * c["chefe"], c
    assert abs(c["critico"] - 1) < 1e-9 and c["pouco"] < .97 and 1.08 < c["dano"] < 1.2 and 1.04 < c["arma"] < 1.12, c
    print("conta de dano ok")
    # as outras oito classes: a conta volta ao ponto de partida, nada sai negativo, cada nivel rende um pouco, e o critico para no teto
    conta = '''const D = require(process.argv[1]), d = JSON.parse(require("fs").readFileSync(process.argv[2], "utf8")); D.carregar(d); const r = {};
      for (const [c, G] of Object.entries(d.geral)) {
        const f = {...G.ref, pedras: []}, dps = (x = {}, n = {}) => D.estimar(c, {...f, ...x}, {...G.nivel, ...n}).dps, b = dps(), mais = (k, v) => 100 * (dps({[k]: f[k] + v}) / b - 1);
        r[c] = {volta: b / G.dps, soma: G.coberto, campos: Object.fromEntries(Object.keys(G.ref).map(k => [k, mais(k, 1)])), niveis: Object.keys(G.nivel).map(n => 100 * (dps({}, {[n]: G.nivel[n] + 1}) / b - 1)), teto: dps({crit: 4000}) / dps({crit: 3000}), vazio: dps({}, Object.fromEntries(Object.keys(G.nivel).map(n => [n, 0]))), skills: Object.keys(G.skills)};
      }
      console.log(JSON.stringify(r))'''
    g = json.loads(subprocess.run(["node", "-e", conta, str(RAIZ / "dano.js"), str(RAIZ / "dados/dano.json")], capture_output=True, text=True, check=True).stdout)
    conhecidas = json.loads((RAIZ / "dados/sorteio.json").read_text(encoding="utf-8"))["skills"]
    assert set(g) == set(conhecidas) - {"Assassin"}, list(g)
    for c, x in g.items():
        assert .9 < x["volta"] < 1.1 and 90 <= x["soma"] <= 110 and x["vazio"] == 0 and abs(x["teto"] - 1) < 1e-9, (c, x)
        assert all(v > -1e-9 for v in x["campos"].values()) and .7 < x["campos"]["db"] < 1.4 and .5 < x["campos"]["atk"] < .8 and .8 < x["campos"]["dobro"] < 1, (c, x["campos"])
        assert all(-1e-9 < v < 2 for v in x["niveis"]) and max(x["niveis"]) > .3, (c, x["niveis"])
    print("estimativa das outras classes ok")

try:
    a = json.loads(pedir("/api/buscar", n="Kellin"))[0]
    q = {"c": a["c"], "s": a["s"], "r": a["r"]}
    p = json.loads(pedir("/api/personagem", **q))
    assert p["perfil"]["nome"] == a["nome"]
    plano = json.loads(pedir("/api/plano", **q, m="[]"))
    print("leitura do site oficial ok:", len(plano["abertos"]), "nos no plano")
except (urllib.error.URLError, IndexError) as e:
    print("::warning::o site oficial nao respondeu para esta maquina:", e, e.read()[:300] if hasattr(e, "read") else "")

# passa por todas as abas num navegador de verdade, com a demonstracao carregada: uma tela que quebra ao abrir so aparece assim
PROVA = """<!doctype html><meta charset="utf-8"><iframe src="/?demo" width="1366" height="768"></iframe><pre></pre><script>
const j = frames[0], sono = ms => new Promise(r => setTimeout(r, ms)), ruins = [];
onload = async () => {
  for (const q of ['error', 'unhandledrejection']) j.addEventListener(q, e => ruins.push(e.message || String(e.reason)));
  while (!j.eval('!!D')) await sono(100);
  while (!j.eval('medidor.leu')) await sono(100);
  j.eval(`gravar('temLutas', true); lutas = {de: perfil.c, vez: medidor.vez, falta: 0, l: [.3, .2, .1, null].map((p, i) => ({t: Date.now() - i * 1e6, dur: 90, fim: 'Kill', mapa: 1, nome: i < 3 ? 'Chefe' : 'Sozinho', lugar: 'Lugar', nivel: '', dps: 5e4 + 1e4 * i, costas: i ? .8 : null, parado: p, mortes: i, gParado: i < 3 ? .1 : null, gMortes: i < 3 ? 1 : null, posto: 1, de: i < 3 ? 5 : 1}))}`);
  const abas = j.eval('Object.keys(TELAS)');
  for (const a of abas) {
    try { j.eval(`irPara(${JSON.stringify(a)}); desenhar()`) } catch (e) { ruins.push(a + ': ' + e.message) }
    if (j.eval('aba') != a) ruins.push(a + ': nao abriu');
    await sono(300); const t = j.document.querySelector(a == 'Mapa' ? '#mapaCorpo' : '#tela').innerText;
    if (t.length < 100 || /undefined|NaN/.test(t)) ruins.push(a + ': vazia ou com conta quebrada');
    for (const i of j.document.images) if (i.src.startsWith(location.origin) && i.complete && !i.naturalWidth) ruins.push(a + ': falta a imagem ' + i.src);
  }
  document.querySelector('pre').textContent = 'FIM ' + abas.length + ' [' + ruins.join(' | ') + ']';
}</script>"""
edge = next((e for v in ("ProgramFiles(x86)", "ProgramFiles") if (e := pathlib.Path(os.environ.get(v, ""), "Microsoft/Edge/Application/msedge.exe")).is_file()), None)
if edge:
    class Site(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
        def do_GET(self):
            if self.path != "/prova": return super().do_GET()
            self.send_response(200); self.send_header("Content-Type", "text/html"); self.end_headers(); self.wfile.write(PROVA.encode())
    raiz = pathlib.Path(__file__).resolve().parent.parent
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Site, directory=str(raiz)))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as perfil:
        tela = subprocess.run([str(edge), "--headless=new", "--disable-gpu", "--no-first-run", f"--user-data-dir={perfil}", "--virtual-time-budget=20000", "--dump-dom", f"http://127.0.0.1:{s.server_port}/prova"], capture_output=True, timeout=90).stdout.decode("utf-8", "replace")
    s.shutdown()
    fim = tela.split("<pre>")[-1].split("</pre>")[0]
    assert fim.startswith("FIM ") and fim.endswith("[]"), "abas com problema: " + (fim or "a pagina nao terminou")
    print("todas as abas num navegador de verdade ok:", fim.split()[1])
