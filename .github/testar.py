"""Confere o Illume que ja esta aberto neste PC: cada arquivo do site, o calculo do Daevanion e uma leitura de verdade."""
import functools, gzip, http.server, io, json, os, pathlib, re, shutil, sqlite3, subprocess, sys, tempfile, threading, time, types, urllib.error, urllib.parse, urllib.request, zipfile

RAIZ = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))
import atualizar, dae, dojogo, medidor, oficial, servidor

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

# a semana: as missoes da temporada fecham com a soma publicada, e cada numero que a tela usa existe
semana = json.loads(pedir("/dados/semana.json")); missoes = semana["season"]["missoes"]
assert len({x["id"] for x in missoes}) == 71 and all(x["faz"] and x["onde"] and x["paga"] > 0 for x in missoes)
assert [(sum(x["paga"] for x in missoes if x["periodo"] == p), sum(x["paga"] for x in missoes if x["periodo"] == p and not x["pvp"])) for p in ("semana", "temporada")] == [(51450, 29890), (208480, 152360)]
for p in ("abismo", "arena", "nightmare", "growth"):
    assert semana[p]["fontes"] and all(x["valor"] > 0 and x["por"] in ("personagem", "servidor") for x in semana[p]["limites"]), p
    assert all(x["precos"] and min(x["precos"]) > 0 for x in semana[p].get("loja", [])), p
print("numeros da semana ok")

# os bosses: ids sem repetir, a vida sempre do maior para o menor e toda mecanica diz o que fazer
bosses = json.loads(pedir("/dados/bosses.json"))["grupos"]; lugares = [l for g in bosses for l in g["lugares"]]
assert [g["id"] for g in bosses] == ["dungeons", "transcendence", "santuario"] and len({l["id"] for l in lugares}) == len(lugares) >= 12
for l in lugares:
    assert len({b["id"] for b in l["bosses"]}) == len(l["bosses"]) and l["bosses"][-1].get("final"), l["nome"]
    for b in l["bosses"]:
        assert b["resumo"] and (b["mecanicas"] or b.get("ataques")), b["nome"]
        for m in b["mecanicas"]:
            v = m.get("vida", []); assert m["faca"] and m["certeza"] in (0, 1, 2) and v == sorted(set(v), reverse=True) and all(0 < x < 100 for x in v), (b["nome"], m["nome"])
print("bosses ok")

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

# titulos: todo numero tem de ser lido pela pagina, e os codigos do jogo tem de achar o titulo
tits = json.loads(pedir("/dados/titulos.json"))["lista"]; por_id = {x["i"]: x for x in tits}
assert len(tits) > 400 and len(por_id) == len(tits) and all(x["g"] in ("Common", "Rare", "Legend", "Unique") and x["t"] in (0, 1, 2) and x["f"] in (0, 1, 2) and x["n"] for x in tits)
for x in tits:
    for texto in (x["e"], x["c"]):
        assert re.fullmatch(r"([A-Z][A-Za-z -]*? \+[\d.,]+%?(, )?)*", texto), (x["n"], texto)
    assert bool(x.get("o")) == bool(x.get("d")) and x.get("o", "quest") in ("quest", "masmorra", "conquista", "monolito", "outro"), x
assert por_id[13010021]["n"] == "Unbound by Genus" and por_id[13010021]["e"] == "PvE Damage Boost +4.5%, Attack Bonus +34, Critical Hit +68" and por_id[22030003]["f"] == 2 and por_id[12030003]["f"] == 1
assert sum("o" in x for x in tits) > .95 * len(tits)
do_jogo, medidor.do_jogo = medidor.do_jogo, lambda *a: {"titles": [13010021, 23010025, None], "equippedTitles": [{"slot": 3, "id": 22010061}, {"slot": 1, "id": 13010021}, {"slot": 2, "id": 0}]}
assert medidor.titulos("x", 1) == {"usa": [13010021, 22010061], "tem": [13010021, 23010025]}
medidor.do_jogo = lambda *a: None; assert medidor.titulos("x", 1) is None
medidor.do_jogo = do_jogo
print("titulos ok")
# inventario: as pilhas dos tres lugares, com nome do medidor, da pagina oficial ou nenhum
guarda = medidor.do_jogo, medidor.nomes_dos_itens, medidor.pecas_vistas
medidor.do_jogo = lambda *a: {"inventory": {"capturedUtc": "2027-01-01T21:08:00Z", "bag": [{"id": 536630001, "count": 2, "slot": 1}, {"id": 110330105, "count": 1, "slot": 2}], "characterStorage": [{"id": 999, "count": 3, "slot": 0, "expiresUtc": "2027-01-06T07:00:00Z"}]}}
medidor.nomes_dos_itens = lambda: {"536630001": {"name": "Sync Stone (Unique) (Bound)", "grade": "Unique", "type": "USABLE", "icon": "I"}}; medidor.pecas_vistas = lambda: {"110330105": {"nome": "Dagger", "grau": "Unique", "img": "https://x/y.png"}}
assert medidor.inventario("x", 1) == {"lugares": [[[536630001, 2], [110330105, 1]], [[999, 3, "2027-01-06T07:00:00Z"]], []], "itens": {"536630001": ["Sync Stone (Unique) (Bound)", "Unique", "USABLE", "I"], "110330105": ["Dagger", "Unique", "EQUIP", "https://x/y.png"]}, "quando": "2027-01-01T21:08:00Z"}
medidor.do_jogo = lambda *a: None; assert medidor.inventario("x", 1) is None
medidor.do_jogo, medidor.nomes_dos_itens, medidor.pecas_vistas = guarda
print("inventario ok")

# genus insight: as chances de cada cor e de cada linha fecham em 100%, e todo codigo do jogo tem de existir nas listas
gen = json.loads(pedir("/dados/genus.json")); cinco = [1, 2, 3, 4, 5]
assert [q["k"] for q in gen["quadros"]] == [2, 3, 4, 5, 6] and all(len(q["v"]) == 9 for q in gen["quadros"]) and len(gen["chance"]) == 10 and all(abs(sum(l) - 100) < .1 and len(l) == 5 for l in gen["chance"])
assert len(gen["custo"]) == len(gen["kina"]) == 9 and gen["custo"][1:] == sorted(gen["custo"][1:])
for l in gen["listas"]:
    assert {x[0] for x in l} == set(cinco) and all(x[2] <= x[3] and x[4] > 0 for x in l) and all(abs(sum(x[4] for x in l if x[0] == g) - 10000) <= 60 for g in cinco)
nomes_gen = {x[1] for l in gen["listas"] for x in l}
assert set(gen["ids"].values()) <= nomes_gen and set(gen["pct"]) <= nomes_gen and len(set(gen["ids"].values())) == len(gen["ids"])
do_jogo, medidor.do_jogo = medidor.do_jogo, lambda *a: {"genus": {"activePreset": 1, "boards": [{"key": 3, "name": "Fera", "level": 10, "exp": 0, "presets": [[{"slot": 4, "grade": 5, "stat": 485, "value": 260}, {"slot": 5, "grade": 0, "stat": 0, "value": 0}], []]}, {"key": 4, "level": 1, "presets": []}]}}
assert medidor.genus("x", 1) == {"ativo": 1, "quadros": [{"k": 3, "nivel": 10, "exp": 0, "presets": [[[4, 5, 485, 260]], []]}]}
carta = {"id": 810130001, "enchant": 5, "enchantExp": 10, "level": 1, "where": "bag", "stats": [{"id": 7, "value": 3}], "skills": []}
for hora, certa in (({}, "geral"), ({"arcanasCapturedUtc": None}, "geral"), ({"arcanasCapturedUtc": "da lista"}, "da lista")):  # a hora da lista e a dela, nao a da ultima mudanca em qualquer parte
    medidor.do_jogo = lambda *a: {"arcanas": [carta], "capturedUtc": "geral", **hora}
    r = medidor.arcanas("x", 1, {}); assert r["quando"] == certa and r["lista"][0]["slot"] == 41 and r["lista"][0]["conj"] == "Vigor", r
for horas, certa in (({}, "5"), ({"quickSlotsCapturedUtc": "3"}, "3"), ({"quickSlotsCapturedUtc": "3", "macroCapturedUtc": "2"}, "2"), ({"quickSlotsCapturedUtc": "3", "macroCapturedUtc": "2", "macro": None}, "3")):  # a barra e a macro: vale a mais antiga das que existem
    medidor.do_jogo = lambda *a: {"quickSlots": [{"slot": medidor.COLUNAS[0], "stack": [1]}], "macro": {"slots": [], "keys": []}, "capturedUtc": "5", **horas}
    r = medidor.barra("x", 1, {1: "Heart Gore"}); assert r["quando"] == certa and r["barra"] == {"0-0": "Heart Gore"}, r
medidor.do_jogo = lambda *a: {"wings": [{"id": 40101100}, {"id": 30100500}, {"id": 40999999}]}; assert medidor.asas("x", 1) == ["Nightmare Wings", "Talisra Wings"]
medidor.do_jogo = lambda *a: {"genus": {"boards": []}}; assert medidor.genus("x", 1) is None
medidor.do_jogo = lambda *a: None; assert medidor.genus("x", 1) is None
medidor.do_jogo = do_jogo
print("genus ok")

s = json.loads(pedir("/dados/sorteio.json"))
assert s["fonte_cp"] and all(g["p"] >= 0 for g in s["cp_ponto"].values()) and s["soul_niveis"] == sorted(s["soul_niveis"])
for peca, linhas in s["soul_max"].items():
    assert set(linhas) <= set(s["soul_chance"][peca]) and all(len(v) == len(s["soul_niveis"]) and min(v) > 0 for v in linhas.values()), peca
print("linhas de soul bind ok")

ler_antes = oficial.get
oficial.get = lambda url, **q: {"mainStats": [{"id": "WeaponFixingDamage", "value": "126", "extra": "82"}] + [{"id": "AmplifyAllDamage", "value": "0%", "extra": "0.5%"}] * (q["enchantLevel"] - 15)}
guardar_niveis = tempfile.TemporaryDirectory(); oficial.NIVEIS = pathlib.Path(guardar_niveis.name, "cache", "niveis.json")  # o teste nao mexe no que esta guardado de verdade
assert oficial.niveis("x", 1, "la", [[12, 5, 15, 16]]) == {"12:5:15:16": {"amplifyalldamage": 50}}
oficial.get = ler_antes
print("CP por passo ok")

assert json.loads(pedir("/api/medidor", n="Ninguem", s=1, classe="Assassin")) is None
assert json.loads(pedir("/api/lutas", n="Ninguem", classe="Assassin")) in (None, {"lutas": [], "falta": 0})
print("sem o medidor instalado: ok")

# a pasta do Aion2Dps: so a pagina do Illume troca, a errada e recusada com o motivo e a certa vale na hora e na proxima vez
so_meu = http.server.ThreadingHTTPServer(("127.0.0.1", 0), servidor.Pedido); threading.Thread(target=so_meu.serve_forever, daemon=True).start()  # o programa aberto continua lendo da pasta dele
def mandar(corpo, **cabecalho):
    p = urllib.request.Request(f"http://127.0.0.1:{so_meu.server_port}/api/aion2dps", json.dumps(corpo).encode(), cabecalho, method="POST")
    try:
        return json.loads(urllib.request.urlopen(p).read())
    except urllib.error.HTTPError as e:
        return e.code
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as t:
    t = pathlib.Path(t).resolve(); antes = medidor.PASTA, medidor.PADRAO, medidor.AJUSTE; medidor.PASTA = medidor.PADRAO = t / "nada"; medidor.AJUSTE = t / "cache" / "aion2dps.json"
    certa, instalada = t / "de cima" / "Aion2Dps", t / "programa"; certa.mkdir(parents=True); instalada.mkdir(); (certa / "character.json").write_text('{"characters": {}}'); (instalada / "Aion2Dps.exe").write_text("")
    assert mandar({"acao": "ver"}) == 403 and mandar({"acao": "usar", "pasta": str(certa)}, **{"X-Illume": "1", "Host": "outro.site"}) == 403 and medidor.PASTA == medidor.PADRAO
    usar = lambda pasta: mandar({"acao": "usar", "pasta": pasta}, **{"X-Illume": "1"})
    r = mandar({"acao": "ver"}, **{"X-Illume": "1"}); assert not r["achou"] and not r["escolhida"] and r["lutas"] == 0, r
    assert "n\u00e3o existe" in usar("xyz")["erro"] and "instalado" in usar(str(instalada))["erro"] and "history.db" in usar(str(t))["erro"] and medidor.PASTA == medidor.PADRAO and not medidor.AJUSTE.exists()
    os.environ["ILLUME_TESTE"] = str(t)
    for jeito in (str(certa), f'"{certa}"', str(certa / "character.json"), str(certa.parent), "%ILLUME_TESTE%\\de cima\\Aion2Dps"):
        medidor.escolher(""); r = usar(jeito); assert r["achou"] and r["escolhida"] and r["gravou"] and medidor.PASTA == certa == medidor.pasta_escolhida(), (jeito, r)
    assert [x["usa"] for x in mandar({"acao": "procurar"}, **{"X-Illume": "1"})["achei"] if x["pasta"] == str(certa)] == [True]
    assert not usar("")["escolhida"] and medidor.PASTA == medidor.PADRAO and medidor.pasta_escolhida() is None
    medidor.PASTA, medidor.PADRAO, medidor.AJUSTE = antes; so_meu.shutdown()
print("pasta do Aion2Dps ok")

# lutas inventadas, gravadas como o medidor grava: uma normal, uma que ele so viu em parte e uma estragada
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as t:
    alguem = lambda dano, parado, mortes, **k: {"name": "Fulano", "kind": "Player", "damage": dano, "idleSeconds": parado, "deaths": mortes, **k}
    luta = {"combatants": [alguem(1000, 30, 1, isLocal=True, quality={"back": 80, "qualityMeasuredHits": 100}), alguem(2000, 20, 0), alguem(400, 40, 3), alguem(100, 99, 0), {"kind": "EnemyPlayer", "damage": 9999}]}
    con = sqlite3.connect(pathlib.Path(t, "history.db"))
    con.execute("create table fights (id, start_utc, duration, kind, outcome, map_id, boss_npc_code, local_name, local_class, local_dps, record)")
    for i, (dur, rec) in enumerate([(100, gzip.compress(json.dumps(luta).encode())), (100, gzip.compress(json.dumps({**luta, "partialView": True}).encode())), (100, b"estragada"), (20, b"curta demais")]):
        con.execute("insert into fights values (?,?,?,'Boss','Kill',600042,2310508,'Eu','Assassin',1234.4,?)", (str(i), 621355968000000000 + 10_000_000 * (9 - i), dur, rec))
    con.commit(); con.close()
    for pasta, nomes in {"npcs": {"2310508": {"name": "Broodkeeper Nayatman", "tier": "Conquest [Normal]", "dungeonId": 600042}}, "dungeons": {"600042": {"name": "Dying Dramata's Nest"}}}.items():
        pathlib.Path(t, pasta).mkdir(); pathlib.Path(t, pasta, "en.json").write_text(json.dumps(nomes), encoding="utf-8")
    antes, medidor.PASTA, medidor.RESUMOS, medidor.NOMES = (medidor.PASTA, medidor.RESUMOS, medidor.NOMES), pathlib.Path(t), pathlib.Path(t, "cache", "lutas.json"), pathlib.Path(t)
    for folga in (30, 0):  # a segunda vez so usa o que ficou guardado
        r = medidor.todas_as_lutas("Eu", "Assassin", folga)
        assert r == {"falta": 0, "lutas": [{"t": 9000, "dur": 100, "fim": "Kill", "mapa": 600042, "nome": "Broodkeeper Nayatman", "lugar": "Dying Dramata's Nest", "nivel": "Conquest [Normal]", "dps": 1234,
                                            "costas": .8, "parado": .3, "mortes": 1, "gParado": .3, "gMortes": 1, "posto": 2, "de": 4}]}, r
    assert "Fulano" not in medidor.RESUMOS.read_text()
    medidor.NOMES = pathlib.Path(t, "nao existe")  # medidor sem os nomes: a luta continua aparecendo
    assert [(x["nome"], x["lugar"], x["nivel"]) for x in medidor.todas_as_lutas("Eu", "Assassin", 0)["lutas"]] == [("Chefe 2310508", "", "")]
    medidor.PASTA, medidor.RESUMOS, medidor.NOMES = antes
print("lutas por chefe ok")

# a ficha pelo jogo: desmonta a ficha da demonstracao nos numeros que o medidor grava, e ela tem de voltar igual
certa = json.loads((pathlib.Path(__file__).resolve().parent.parent / "demo/dados.json").read_text(encoding="utf-8"))["pessoas"][0]["lido"]
for i in certa["itens"]:
    i.update(id=100 + i["slot"], maxAmpl=5, fixa=[i["sub"][-1][0]] if i["slot"] < 3 else [])  # a foto da demonstracao e de antes destes campos
tabela, codigo = dojogo._tabela(), {n: i for i, n in oficial.nomes()["skills"].items()}
linha = {n: int(i) for i, n in tabela["linhas"].items()}
numero_de = lambda n: linha.setdefault(n, 9000 + len(linha))  # um atributo que a tabela nao tem: o Illume aprende comparando
em_numero = lambda n, v: {"stat": numero_de(n), "value": round(float(v[:-1]) * 100) if v.endswith("%") else int(v.replace(",", ""))}
def pedra(m):  # no jogo, cada forca e cada desenho de pedra e um item: a do nivel mais alto termina em 60004 e esta na tabela
    grau = ["Rare", "Legend", "Unique"].index(m[3])
    tipo = next(k for k, arte in tabela["pedraImg"].items() if arte == m[2])
    forca = 360004 if tabela["pedras"].get(m[0], [""] * 3)[grau] == m[1] else int(re.sub("[^0-9]", "", m[1]))
    return {"item": (530 + int(tipo)) * 1000000 + forca, "stat": numero_de(m[0]), "grade": grau + 1}
skills_de = lambda i: [{"id": int(codigo[s["n"]]), "level": s["v"]} for s in i["skills"]]
agora = time.strftime("%Y-%m-%dT%H:%M:%S.0000000Z", time.gmtime())
do_jogo = {"name": "Eu", "serverId": 1, "level": certa["perfil"]["nivel"], "capturedUtc": agora, "combatPower": {"value": certa["perfil"]["cp"], "capturedUtc": agora}, "itemLevel": certa["perfil"]["nivelItem"],
           "stats": {"values": {i: a[1] for i, (n, _) in tabela["atributos"].items() for a in certa["atributos"] if a[0] == n}},
           "daevanion": {"boards": [{"id": 40 + int(k), "nodes": [x["id"] for x in nos if x["o"]]} for k, nos in certa["dae"].items()]}, "daevanionPoints": {"accounts": [{"id": 1, "value": 416}, {"id": 3, "value": 84}, {"id": 5, "value": 0}]},
           "skillLevels": [{"id": int(codigo[s["n"]]), "level": s["v"]} for s in certa["skills"] if s["v"]],
           "equipment": {"items": [{"id": i["id"], "slot": i["slot"], "enchant": 0 if i["slot"] == 1 else i["mais"] + i["ampl"], "itemLevel": 100, "theostone": 1000 + i["slot"] if i["god"] else 0, "skills": skills_de(i), "extraSkills": [],
                                    "stones": [pedra(m) for m in i["mg"]],
                                    "lines": [em_numero(*s) for s in i["sub"] if s[0] not in i["fixa"]], "extraLines": [em_numero(*s) for s in i["sub"] if s[0] in i["fixa"]]} for i in certa["itens"] if i["slot"] < 40]},
           "arcanas": [{"id": i["id"], "slot": i["slot"], "where": "equipped", "enchant": i["mais"], "skills": skills_de(i)} for i in certa["itens"] if i["slot"] > 40]}
with tempfile.TemporaryDirectory() as t:
    antes, pedidos = (medidor.PASTA, dojogo.GUARDADO, oficial.atual), []
    medidor.PASTA, dojogo.GUARDADO = pathlib.Path(t), pathlib.Path(t, "cache", "dojogo.json")
    grava = lambda: pathlib.Path(t, "character.json").write_text(json.dumps({"characters": {"1:Eu": do_jogo}}), encoding="utf-8")
    def site(*a):
        pedidos.append(a)
        if len(pedidos) > 1: raise oficial.Limite("espere")
        return certa, 0
    oficial.atual = site; grava(); eu = {"c": "eu", "s": "1", "r": "la", "n": "Eu", "jogo": "1"}
    for vez in (1, 2):
        d = servidor.personagem(eu); por = lambda l: {i["slot"]: i for i in l}
        assert (d["fonte"], d["faltam"], len(pedidos)) == ("jogo", [], 1), (vez, d["faltam"], len(pedidos))
        for i in certa["itens"]:
            assert por(d["itens"])[i["slot"]] == i, {k: (v, por(d["itens"])[i["slot"]].get(k)) for k, v in i.items() if v != por(d["itens"])[i["slot"]].get(k)}
        assert (d["perfil"], d["dae"], d["skills"]) == (certa["perfil"], certa["dae"], certa["skills"]) and sorted(d["atributos"]) == sorted(certa["atributos"]) and d["cristais"] == {"": 416, "6": 84}
    arma = do_jogo["equipment"]["items"][0]; assert arma["slot"] == 1 and arma["enchant"] == 0  # o medidor grava a arma sem o +N: vale o do site enquanto o item level dela for o mesmo
    arma["itemLevel"] = 101; grava(); d = servidor.personagem(eu); assert d["faltam"] == [1] and len(pedidos) == 2 and por(d["itens"])[1]["mais"] == por(certa["itens"])[1]["mais"]  # mudou: pergunta ao site
    arma["itemLevel"] = 100; grava(); assert servidor.personagem(eu)["faltam"] == [] and len(pedidos) == 2
    do_jogo["combatPower"]["value"] += 500; peca = do_jogo["equipment"]["items"][0]; peca["id"] = 1; grava()  # uma peca que ninguem viu, com o site bloqueado: fica a antiga, e o resto anda
    d = servidor.personagem(eu); assert d["perfil"]["cp"] == certa["perfil"]["cp"] + 500 and d["faltam"] == [peca["slot"]] and por(d["itens"])[peca["slot"]] == por(certa["itens"])[peca["slot"]]
    do_jogo["equipment"] = {"items": [{}]}; grava(); servidor.oficial.atual = lambda *a: (certa, 0)  # um formato que o Illume nao conhece: volta para a pagina oficial
    assert servidor.personagem(eu)["fonte"] == "oficial"
    medidor.PASTA, dojogo.GUARDADO, oficial.atual = antes
# a asa em uso: o codigo do jogo vira nome e desenho; o numero errado que o medidor ja gravou nao pode aparecer
site = {"extras": [{"tipo": "Asas", "nome": "Dark Veil Wings", "img": "https://assets.playnccdn.com/static-aion2-gamedata/resources/Icon_WingB_019.png"}, {"tipo": "Pet", "nome": "Pet", "img": "p"}]}
asa = lambda n: dojogo.asa({"equippedWing": n}, site, tabela)
assert all(asa(n) == site["extras"] for n in (None, 0, 201326592, 2885681152, 40201900, 30201900))
assert [x["nome"] for x in asa(40300300)] == ["Conqueror Wings", "Pet"] and asa(40300300)[0]["img"].endswith("/Icon_WingC_003.png")
assert asa(40100301)[0] == {"tipo": "Asas", "nome": "Warrior Wings", "img": site["extras"][0]["img"].replace("B_019", "A_003A")} and asa(40200503)[0]["nome"] == "código 40200503"
assert dojogo.asa({"equippedWing": 40300300}, {"extras": []}, tabela)[0]["nome"] == "Conqueror Wings" and all(re.fullmatch(r"0[1-7]\d{3}0[0-3]", n) for n in tabela["asas"])
print("ficha pelo jogo ok")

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

# um site oficial de mentira, para contar quantas consultas cada leitura faz
class Resposta(io.BytesIO):
    status = 200


def site_falso(req, timeout=0):
    u = urllib.parse.urlsplit(req.full_url); q = dict(urllib.parse.parse_qsl(u.query)); pedidos.append(u.path.rsplit("/", 1)[-1])
    if fora["limite"]:
        raise urllib.error.HTTPError(req.full_url, 429, "espere", {}, None)
    if u.path.endswith("/info"):
        r = {"profile": {"characterName": "Eu", "className": "Assassin", "combatPower": ficha["cp"]}, "stat": {"statList": []}, "daevanion": {"boardList": [{"id": 40 + i, "name": str(i), "openNodeCount": n} for i, n in ficha["nos"].items()]}}
    elif u.path.endswith("/equipment"):
        r = {"equipment": {"equipmentList": [{"slotPos": s, "id": 900 + s, "enchantLevel": n} for s, n in ficha["pecas"].items()]}, "skill": {"skillList": []}}
    elif u.path.endswith("/item"):
        r = {"name": "Peca", "mainStats": [{"id": "Attack", "name": "Attack", "value": str(10 * int(q["enchantLevel"]))}], "subStats": [{"name": "Might", "value": str(ficha["linha"])}]}
    else:
        r = {"nodeList": [{"nodeId": i, "row": 1, "column": 1, "col": i, "type": "Stat", "grade": "Rare", "open": int(i < ficha["nos"][int(q["boardId"]) - 40])} for i in range(5)]}
    return Resposta(json.dumps(r).encode())


ficha, fora, pedidos, de_verdade = {"cp": 100, "linha": 1, "pecas": {s: 10 for s in range(1, 11)}, "nos": {i: 2 for i in range(1, 8)}}, {"limite": False}, [], urllib.request.urlopen


def leitura(tudo=False, passou=0):
    for x in oficial._lidas.values():
        x["quando"] -= passou; x["inteira"] -= passou
    pedidos.clear()
    return oficial.atual("eu", 1, "la", tudo), len(pedidos)


urllib.request.urlopen, oficial.PAUSA = site_falso, 0
try:
    assert leitura()[1] == 19  # ficha, lista, 10 pecas e 7 tabuleiros
    assert leitura()[1] == 0 and leitura(passou=200)[1] == 2  # agora mesmo: nada; depois, sem mudanca: so ficha e lista
    ficha["pecas"][3], ficha["cp"] = 11, 110; (d, ha), n = leitura(passou=200)
    assert n == 3 and ha == 0 and [i["mais"] for i in d["itens"]] == [10, 10, 11] + [10] * 7  # so a peca que subiu
    ficha["nos"][5], ficha["cp"] = 4, 120; (d, _), n = leitura(passou=200)
    assert n == 3 and sum(x["o"] for x in d["dae"]["5"]) == 4 and sum(x["o"] for x in d["dae"]["4"]) == 2  # so o tabuleiro que mudou
    ficha["linha"], ficha["cp"] = 7, 130; (d, _), n = leitura(passou=200)
    assert n == 19 and {i["sub"][0][1] for i in d["itens"]} == {"7"}  # o CP mudou e nada mais denuncia: foi dentro de uma peca
    ficha["linha"] = 8; assert leitura(passou=200)[1] == 2 and leitura(passou=30, tudo=True)[1] == 19  # o botao Atualizar le tudo
    assert leitura(passou=7 * 3600)[1] == 19  # e de tempos em tempos tambem
    pedidos.clear(); a = [oficial.niveis("eu", 1, "la", [[1, 901, 10, 11], [2, 902, 10, 12]]) for _ in range(2)]
    guardados = json.loads(oficial.NIVEIS.read_text())
    assert {"901:10", "901:11", "902:10", "902:12"} <= set(guardados) and a[0] == a[1] == {"1:901:10:11": {"attack": 10.0}, "2:902:10:12": {"attack": 20.0}} and len(pedidos) == 4
    fora["limite"] = True
    for vez, no_maximo in ((1, 6), (2, 0)):  # negado: para na hora, inclusive o que estava na fila, e nao insiste
        pedidos.clear()
        try:
            oficial.atual("outro", 1, "la"); raise SystemExit("devia ter parado")
        except oficial.Limite:
            assert len(pedidos) <= no_maximo, (vez, len(pedidos))
finally:
    urllib.request.urlopen, oficial.PAUSA, oficial._livre_em = de_verdade, .03, 0
    oficial._lidas.clear()
print("leitura que so pede o que mudou ok")

try:
    a = json.loads(pedir("/api/buscar", n="R4Z13L"))
    if isinstance(a, dict) and a["limite"]:  # muitas leituras deste PC: nao e defeito do programa
        raise OSError(a["erro"])
    a = a[0]
    q = {"c": a["c"], "s": a["s"], "r": a["r"]}
    p = json.loads(pedir("/api/personagem", **q))
    if p.get("limite"):
        raise OSError(p["erro"])
    assert p["perfil"]["nome"] == a["nome"]
    plano = json.loads(pedir("/api/plano", **q, m="[]"))
    print("leitura do site oficial ok:", len(plano["abertos"]), "nos no plano")
except (OSError, IndexError) as e:
    print("::warning::o site oficial nao respondeu para esta maquina:", e, e.read()[:300] if hasattr(e, "read") else "")

# passa por todas as abas num navegador de verdade, com a demonstracao carregada: uma tela que quebra ao abrir so aparece assim
PROVA = """<!doctype html><meta charset="utf-8"><iframe src="/?demo" width="1366" height="768"></iframe><pre></pre><script>
const j = frames[0], sono = ms => new Promise(r => setTimeout(r, ms)), ruins = [];
onload = async () => {
  for (const q of ['error', 'unhandledrejection']) j.addEventListener(q, e => ruins.push(e.message || String(e.reason)));
  while (!j.eval('!!D')) await sono(100);
  while (!j.eval('medidor.leu')) await sono(100);
  j.eval(`gravar('temLutas', true); gravar('temInv', true); lutas = {de: perfil.c, vez: medidor.vez, falta: 0, l: [.3, .2, .1, null].map((p, i) => ({t: Date.now() - i * 1e6, dur: 90, fim: 'Kill', mapa: 1, nome: i < 3 ? 'Chefe' : 'Sozinho', lugar: 'Lugar', nivel: '', dps: 5e4 + 1e4 * i, costas: i ? .8 : null, parado: p, mortes: i, gParado: i < 3 ? .1 : null, gMortes: i < 3 ? 1 : null, posto: 1, de: i < 3 ? 5 : 1}))}`);
  const abas = j.eval('Object.keys(TELAS)');
  for (const a of abas) {
    try { j.eval(`irPara(${JSON.stringify(a)}); desenhar()`) } catch (e) { ruins.push(a + ': ' + e.message) }
    if (j.eval('aba') != a) ruins.push(a + ': nao abriu');
    await sono(300); const t = j.document.querySelector(a == 'Mapa' ? '#mapaCorpo' : '#tela').innerText;
    if (t.length < 100 || /undefined|NaN/.test(t)) ruins.push(a + ': vazia ou com conta quebrada');
    for (const i of j.document.images) if (i.src.startsWith(location.origin) && i.complete && !i.naturalWidth) ruins.push(a + ': falta a imagem ' + i.src);
  }
  // a semana: a marca vale ate a virada, a do servidor vale para o outro personagem de la, e o quadro do Inicio acompanha
  const sem = (certo, o) => { if (!certo) ruins.push('semana: ' + o) };
  // com a temporada acabada as paginas mudam: o teste para o relogio 20 dias antes do fim dela
  j.eval('agoraDeVerdade = Date.now; parado = Math.min(agoraDeVerdade(), Date.parse(SEMANA.season.fim) - 20 * 864e5); Date.now = () => parado');
  j.eval("anotar('purify-reshanta', 1); anotar('daily-dungeon-entradas', 5); anotar('oath-coins', 1234, 'sempre')"); sem(j.eval("quanto('purify-reshanta') == 1 && quanto('daily-dungeon-entradas') == 5"), 'nao guardou');
  j.eval('Date.now = () => parado + 8 * 864e5'); sem(j.eval("quanto('purify-reshanta') == 0 && quanto('daily-dungeon-entradas') == 0 && quanto('oath-coins') == 1234"), 'nao zerou na virada'); j.eval('Date.now = () => parado');
  j.eval("eraEle = perfil; perfil = {...perfil, c: 'outro'}"); sem(j.eval("quanto('purify-reshanta') == 0 && quanto('daily-dungeon-entradas') == 5"), 'servidor e personagem misturados'); j.eval('perfil = eraEle');
  j.eval("irPara('Início'); desenhar()"); sem(j.document.querySelectorAll('.roda-sem').length == 5, 'faltou anel no Inicio'); for (const x of j.eval('resumosSem()')) sem(x.parte >= 0 && x.parte <= 1 && x.diz, 'resumo de ' + x.t);
  j.eval("irPara('Season'); desenhar(); anotar('oath-coins', 42000, 'temporada'); desenhar()"); sem(j.document.getElementById('sem-oath-coins').value == '42.000', 'o campo nao acompanhou o que esta guardado');
  j.eval("['purify-reshanta', 'daily-dungeon-entradas', 'oath-coins'].forEach(i => anotar(i, 0)); Date.now = agoraDeVerdade");
  // presets da barra: a barra de hoje e o primeiro; mexer na copia nao muda o original, nome repetido ganha numero, e a conta de todos fica pronta
  const erra = (certo, o) => { if (!certo) ruins.push('presets: ' + o) }, coluna = () => j.eval('pilhaDe(11, barra).join()'), faz = t => j.eval(`ACOES.${t}; desenhar()`); j.confirm = () => true;
  j.eval("irPara('Skills'); guardarBarra({'0-11': 'Insignia Explosion', '1-11': 'Heart Gore', '2-11': 'Savage Roar', '0-10': 'Quick Slice'}); desenhar()"); const antes = coluna();
  erra(j.eval('presetsBarra().l.length') == 1 && antes.split(',').length == 3, 'a barra de hoje nao virou o primeiro');
  faz("preCria('copia')"); faz("preCria('copia')"); j.eval("moverSkill('2-11', 0, -1)"); const nomes = j.eval('presetsBarra().l.map(p => p.nome)');
  erra(new Set(nomes).size == 3 && nomes[2].endsWith(' 2'), 'nome repetido: ' + nomes); erra(coluna() != antes, 'a ordem nao mudou');
  faz("preUsa('p1')"); erra(coluna() == antes, 'mexer na copia mudou o original'); erra(JSON.parse(j.localStorage.getItem(j.eval("chave('presetsBarra')"))).l.length == 3, 'nao salvou');
  j.eval("irPara('Calculadora'); desenhar()"); for (let i = 0; i < 50 && j.eval('Object.values(dpsPresets()).some(x => x == null)'); i++) await sono(100);
  erra(j.eval('Object.values(dpsPresets()).length == 3 && Object.values(dpsPresets()).every(x => x > 0)'), 'faltou o DPS de algum'); erra(j.document.querySelectorAll('.preset-tab tr').length == 4, 'tabela incompleta');
  faz("preApaga()"); erra(j.eval('presetsBarra().l.length') == 2 && !j.eval('presetsBarra().l.some(p => p.id == "p1")'), 'nao apagou');
  // titulos: com o melhor da vaga guardado, a pagina manda trocar; marcar um titulo tira ele dos que faltam
  const ruim = (certo, o) => { if (!certo) ruins.push('titulos: ' + o) };
  j.eval("gravar('focoSoul', 'cp'); medidor.r = {...medidor.r, titulos: {usa: [23020043, 23010025, 22010061], tem: [23010021, 23020043, 23010025, 22010061]}}; irPara('Títulos'); desenhar()");
  ruim(j.eval("(estadoTit().vagas[0].troca || {x: {}}).x.n") == 'Unbound by Genus' && j.document.querySelector('.placa-troca'), 'nao mandou trocar'); ruim(j.eval("missoes().L.some(x => x.id == 'tit:troca:13010021')"), 'a troca nao virou missao');
  ruim(j.document.querySelectorAll('.busca-tit li').length == 6 && j.document.querySelectorAll('.carta-tit').length == 24, 'lista curta');
  j.eval("medidor.r = {...medidor.r, titulos: null}; desenhar()"); const falta = j.eval('estadoTit().faltam.length'); j.eval("ACOES.titTenho('13010021'); desenhar()"); ruim(j.eval('estadoTit().faltam.length') == falta - 1, 'marcar nao contou');
  // inventario: soma as pilhas, busca por nome, troca de lugar e mostra o que nao tem nome; sem a leitura, a pagina sai do menu
  const inv = (certo, o) => { if (!certo) ruins.push('inventario: ' + o) }, linhas = () => [...j.document.querySelectorAll('.inv-lista li')].map(x => x.querySelector('b').textContent + ' ' + x.querySelector('strong').textContent).join('|');
  j.eval("gravar('temInv', false)"); inv(!j.eval("abasVisiveis().includes('Inventário')"), 'apareceu sem a leitura');
  j.eval("gravar('temInv', true); medidor.r = {...medidor.r, inventario: {quando: '2027-01-01T21:08:00Z', lugares: [[[536630001, 2], [536630001, 3], [110330086, 1]], [], [[536630001, 4], [930100001, 1500]]], itens: {536630001: ['Sync Stone (Unique) (Bound)', 'Unique', 'USABLE', ''], 930100001: ['Kina (Bound)', 'Common', 'CURRENCY', '']}}}; irPara('Inventário'); desenhar()");
  inv(linhas() == 'Sync Stone (Unique) 9|Item 110330086 1|Kina 1.500', 'lista: ' + linhas()); inv(j.document.querySelector('.inv-uteis strong').textContent == '9', 'total errado no alto');
  inv(!j.document.querySelector('.inv-logo'), 'nada vence e mesmo assim avisou');
  j.eval("{ const em = d => new Date(Date.now() + d * 864e5 + 6e4).toISOString(), L = medidor.r.inventario.lugares; L[0][0].push(em(4)); L[0].push([530716062, 7, em(1)], [530716061, 9, em(-1)], [930100029, 5, em(60)]) } desenhar()");
  const logo = [...j.document.querySelectorAll('.inv-logo li')].map(x => x.querySelector('b').textContent + ' ' + x.querySelector('strong').textContent + ' ' + x.querySelector('.inv-vence').textContent.split(',')[0]).join('|');
  inv(logo == 'Item 530716062 7 em 24 horas|Sync Stone (Unique) 2 em 4 dias', 'vence logo: ' + logo); inv(!linhas().includes('530716061'), 'mostrou o que ja venceu'); inv([...j.document.querySelectorAll('#invLista .inv-vence')].map(x => x.textContent).join('|') == '2 vencem em 4 dias|Vence em 24 horas|Vence em 60 dias', 'prazo na lista: ' + [...j.document.querySelectorAll('#invLista .inv-vence')].map(x => x.textContent).join('|'));
  j.eval("medidor.r.inventario.lugares[0] = [[536630001, 5], [110330086, 1]]; desenhar()");
  j.eval("ACOES.invOnde('2'); desenhar()"); inv(linhas() == 'Sync Stone (Unique) 4|Kina 1.500', 'Server Storage: ' + linhas());
  const campo = j.document.getElementById('invBusca'); campo.value = 'KINÁ'; campo.dispatchEvent(new j.Event('input', {bubbles: true})); inv(linhas() == 'Kina 1.500', 'busca: ' + linhas());
  j.eval("invBusca = ''; ACOES.invOnde(''); gravar('temInv', false); medidor.r = {...medidor.r, inventario: null}; irPara('Início'); desenhar()");
  // genus insight: um quadro com uma linha boa e oito fracas manda travar a boa; sem o medidor, sobra a lista do que procurar
  const gen = (certo, o) => { if (!certo) ruins.push('genus: ' + o) };
  const acha = (...x) => j.eval(`(() => { const x = linhaGen(GENUS.quadros.find(q => q.k == 3), ${JSON.stringify(x)}); return [x.n, x.v, x.talvez.length > 1].join() })()`);
  gen(acha(4, 4, 379, 223) == 'PvE Damage Boost,2.23,false', 'nao leu o PvE Damage Boost: ' + acha(4, 4, 379, 223)); gen(acha(7, 4, 99999, 110) == ',110,true', 'codigo novo sem os atributos que cabem: ' + acha(7, 4, 99999, 110));
  j.eval("gravar('focoSoul', 'cp'); medidor.r = {...medidor.r, genus: {ativo: 1, quadros: [{k: 2, nivel: 10, exp: 0, presets: [[[1, 1, 193, 12], [2, 1, 193, 12], [3, 1, 193, 12], [4, 5, 28, 295], [5, 1, 193, 12], [6, 1, 193, 12], [7, 1, 193, 12], [8, 1, 193, 12], [9, 1, 9999, 12]], []]}, {k: 6, nivel: 3, exp: 0, presets: [[[1, 1, 193, 12]], []]}]}}; irPara('Genus'); desenhar()");
  gen(j.eval("estadoGen().quadros[0].plano.trava.join()") == '4' && j.eval("estadoGen().quadros[0].plano.cada") == 40, 'travou ' + j.eval("JSON.stringify(estadoGen().quadros[0].plano)"));
  const quantos = s => j.document.querySelectorAll(s).length, chances = j.eval("estadoGen().quadros[0].plano.espera.reduce((v, x) => v * x.nao, 1) + estadoGen().quadros[0].plano.p");
  j.eval("ACOES.genSel('2'); desenhar()"); gen(quantos('.gen-tipo') == 2 && quantos('.gen-runa') == 9 && quantos('.gen-tenho') == 9 && quantos('.gen-runa.trava') == 1 && quantos('.gen-vaga-det li') > 2, 'janela errada'); gen(Math.abs(chances - 1) < .01, 'as chances das linhas nao fecham com a do plano: ' + chances);
  j.eval("ACOES.genSel('6'); desenhar()"); gen(quantos('.gen-runa.fechada') == 6, 'nivel 3 tem de ter seis vagas fechadas'); gen(j.document.querySelectorAll('.gen-plano li').length == 2, 'plano curto');
  gen(j.eval("missoes().L.some(x => x.id.startsWith('gen:'))"), 'nao virou missao');
  j.eval("medidor.r = {...medidor.r, genus: null}; desenhar()"); gen(!quantos('.gen-tenho') && quantos('.gen-tipo') == 5 && quantos('.gen-melhor img') > 3, 'sem o medidor faltou a lista');
  // os pontos de skill: o preco e o CP de cada nivel, e a divisao sugerida contra todas as possiveis com tres skills
  const pto = (certo, o) => { if (!certo) ruins.push('pontos: ' + o) };
  pto(j.eval("[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(custoPontos).join()") == '1,2,3,4,6,8,10,14,18,22', 'preco errado');
  pto(j.eval("[['Active', 12], ['Active', 14], ['Active', 15], ['Active', 16], ['Passive', 12], ['Passive', 20]].map(([c, v]) => cpNivelSk(c, v) - cpNivelSk(c, v - 1)).join()") == '500,100,200,800,100,300', 'CP por nivel errado');
  const divide = j.eval(`(() => {
    const n = comPontos().filter(s => pontosDe(s.n)).slice(-3).map(s => s.n), bonus = n.map(x => sk(x).v - pontosDe(x)), cp = v => soma(v.map((k, i) => cpDeSkill(n[i], k + bonus[i]))), gasta = v => soma(v.map(custoPontos)) - 3;
    if (n.length < 3) return 'sem skills'; for (const verba of [9, 20, 33]) { let m = 0; for (let a = 1; a < 11; a++) for (let b = 1; b < 11; b++) for (let c = 1; c < 11; c++) if (gasta([a, b, c]) <= verba) m = Math.max(m, cp([a, b, c])); const r = gastarCp(Object.fromEntries(n.map(x => [x, 1])), verba), v = n.map(x => r[x]); if (gasta(v) > verba || Math.abs(cp(v) - m) > .5) return verba + ' pontos: ' + v + ' soma ' + cp(v) + ' e daria ' + m }
    const V = divisaoCp(); return V.cp < -.5 || soma(V.l.map(x => custoPontos(x[2]))) > orcamento().total ? 'a divisao inteira perde CP ou passa dos pontos' : '' })()`); pto(!divide, divide);
  pto(j.eval('!!faixaCp()'), 'sem pesos de CP'); j.eval("irPara('Skills'); desenhar(); ACOES.pontosFecha(); desenhar()"); pto(!j.document.querySelector('.como-jogo'), 'o quadro tinha de estar fechado');
  j.document.querySelector('[data-a=pontosCp]').click(); pto(j.document.querySelectorAll('.como-jogo').length == 2 && j.document.querySelectorAll('.como-jogo>div').length == j.eval('divisaoCp().l.length'), 'o botao nao mostrou os niveis');
  j.document.getElementById('ptsCp').value = '3'; j.document.querySelector('[data-a=pontosCp]').click(); pto(j.eval('verPts.total') > 3, 'aceitou pontos de menos'); j.eval("ACOES.pontosFecha(); desenhar()");
  // os eventos: um cartao com desenho para cada um, e no menu os que estao para comecar
  const ev = (certo, o) => { if (!certo) ruins.push('eventos: ' + o) }, vez = (id, ...q) => { const r = j.eval(`proximaVez(EVENTOS.find(e => e.id == '${id}'), ${Date.UTC(2026, 11, ...q)})`); return [r.t, r.fecha].map(t => t ? new Date(t).toISOString().slice(8, 16) : '').join(' ') };
  j.eval("irPara('Início'); desenhar()"); ev(quantos('#hoje li') == j.eval('EVENTOS.length') && quantos('#hoje li img') == 10, 'faltou cartao'); ev(quantos('#logo .ev-logo') && quantos('#logo img'), 'nada no menu');
  await Promise.all([...j.document.querySelectorAll('#hoje img')].map(i => i.decode().catch(() => ev(false, 'sem desenho: ' + i.src))));
  ev(vez('shugo', 30, 1, 2) == '30T01:00 30T01:03' && vez('shugo', 30, 1, 3) == '30T02:00 ' && vez('fenda', 29, 22, 11) == '29T23:00 ' && vez('fenda', 30, 23, 5) == '30T23:00 30T23:10' && vez('kaira', 29, 22, 11) == '30T01:00 ' && vez('arena', 30, 23) == '30T22:00 31T00:00' && vez('outland', 30, 2, 45) == '30T14:10 ' && vez('chefes', 30, 22) == '01T00:30 ' && vez('nahma', 29, 22) == '02T00:00 ', 'hora errada');
  j.eval("perfil.r = 'naw'"); ev(vez('nahma', 29, 22) == '02T05:00 ', 'a hora tem de seguir a regiao do servidor'); j.eval("perfil.r = 'la'");
  j.eval("irPara('Mapa'); ACOES.verHoje()"); ev(j.eval('aba') == 'Início', 'o menu nao abriu o Inicio');
  // cada um dos sete tabuleiros, em cada foco e com cada camada (os da pessoa, os da meta, os dois): os tres ultimos tem conta propria
  const dae = j.eval('Object.keys(D.tabuleiros)'); if (dae.length != 7) ruins.push('tabuleiros: ' + dae);
  for (const f of ['dano', 'danocp', 'cp']) for (const so of ['', 'meus', 'meta']) for (const b of dae) {
    j.eval(`gravar('focoSoul', '${f}'); gravar('verDae', '${so}'); irPara('Daevanion'); tabu = '${b}'; desenhar()`);
    if (!j.document.querySelector('.dae-corpo') || /undefined|NaN/.test(j.document.querySelector('#tela').innerText)) ruins.push(`tabuleiro ${b}, foco ${f}: nao abriu`);
    const n = s => quantos('.tabuleiro .no.' + s), tem = j.eval(`D.dae['${b}'].filter(x => x.o && x.t != 'Start').length`), pronta = j.eval(`mudancas('${b}')`);
    if (so == 'meus' && (n('on:not(.ini)') != tem || n('add') + n('rem') + n('alvo')) || so == 'meta' && (n('add') + n('rem') || pronta && n('alvo') != tem + pronta.abre.length - pronta.fecha.length) || !so && pronta && (n('add') != pronta.abre.length || n('rem') != pronta.fecha.length)) ruins.push(`tabuleiro ${b}, foco ${f}: camada "${so}" errada`);
  }
  // desligar um dos dois botoes deixa o outro; desligar o que sobrou troca de lado, e os dois nunca somem
  const apertar = v => { j.document.querySelector(`.ver-dae [data-v=${v}]`).click(); return [...j.document.querySelectorAll('.ver-dae .sel')].map(b => b.dataset.v).join('+') };
  j.eval("gravar('verDae', ''); desenhar()"); const passos = ['meus', 'meta', 'meta', 'meta', 'meus'].map(apertar).join(' '); if (passos != 'meta meus meus+meta meus meta') ruins.push('botoes do tabuleiro: ' + passos); j.eval("gravar('verDae', '')");
  // a primeira leitura pode falhar com o site oficial fora do ar: sem ficha, o plano nao pode dar erro, senao a pagina fica presa em "lendo"
  const semFicha = await j.eval("(async () => { const f = D; D = null; try { const p = pedirPlano(); D = f; await p; return '' } catch (e) { return String(e) } finally { D = f; pedirPlano() } })()"); if (semFicha) ruins.push('sem ficha: ' + semFicha);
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
    http.server.ThreadingHTTPServer.request_queue_size = 128  # como no servidor.py: com 5, o Windows recusa uma ou outra imagem
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Site, directory=str(raiz)))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as perfil:
        tela = subprocess.run([str(edge), "--headless=new", "--disable-gpu", "--no-first-run", f"--user-data-dir={perfil}", "--virtual-time-budget=20000", "--dump-dom", f"http://127.0.0.1:{s.server_port}/prova"], capture_output=True, timeout=90).stdout.decode("utf-8", "replace")
    s.shutdown()
    fim = tela.split("<pre>")[-1].split("</pre>")[0]
    assert fim.startswith("FIM ") and fim.endswith("[]"), "abas com problema: " + (fim or "a pagina nao terminou")
    print("todas as abas e os presets num navegador de verdade ok:", fim.split()[1])
