"""Confere o Illume que ja esta aberto neste PC: cada arquivo do site, o calculo do Daevanion e uma leitura de verdade."""
import json, pathlib, sys, urllib.error, urllib.parse, urllib.request

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
import dae, oficial, servidor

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
print("calculo do Daevanion ok")

for classe, x in json.loads(pedir("/dados/espec.json"))["classes"].items():
    assert x["skills"] and all(len(s["o"]) == 5 for s in x["skills"].values()), classe
print("especializacoes ok")

cp = json.loads(pedir("/dados/cp.json"))
assert all(0 < f["de"] < f["ate"] and set(cp["nomes"].values()) <= set(f["atributos"]) for f in cp["classes"].values())
ler_antes = oficial.get
oficial.get = lambda url, **q: {"mainStats": [{"id": "WeaponFixingDamage", "value": "126", "extra": "82"}] + [{"id": "AmplifyAllDamage", "value": "0%", "extra": "0.5%"}] * (q["enchantLevel"] - 15)}
assert oficial.niveis("x", 1, "la", [[12, 5, 15, 16]]) == {"12:5:15:16": {"amplifyalldamage": 50}}
oficial.get = ler_antes
print("CP por passo ok")

assert json.loads(pedir("/api/medidor", n="Ninguem", s=1, classe="Assassin")) is None
print("sem o medidor instalado: ok")

try:
    a = json.loads(pedir("/api/buscar", n="Kellin"))[0]
    q = {"c": a["c"], "s": a["s"], "r": a["r"]}
    p = json.loads(pedir("/api/personagem", **q))
    assert p["perfil"]["nome"] == a["nome"]
    plano = json.loads(pedir("/api/plano", **q, m="[]"))
    print("leitura do site oficial ok:", len(plano["abertos"]), "nos no plano")
except (urllib.error.URLError, IndexError) as e:
    print("::warning::o site oficial nao respondeu para esta maquina:", e, e.read()[:300] if hasattr(e, "read") else "")
