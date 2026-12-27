"""Grava demo/dados.json, a foto dos dados que a demonstracao usa no lugar do programa.
Uso, na pasta do Illume: python -X utf8 demo/tirar.py "Nome|regiao|Servidor" ["Nome|regiao|Servidor" ...]
O primeiro e o personagem aberto; os outros, jogadores para comparar (da mesma classe)."""
import json, pathlib, sys, time

AQUI = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent))
import dae, medidor, oficial, ranking

pessoas = []
for p in sys.argv[1:]:
    nome, regiao, servidor = p.split("|")
    c = oficial.achar(nome, servidor, regiao) or sys.exit(f"nao achei {p}")
    pessoas.append({"quem": c, "lido": oficial.ler(c["c"], int(c["s"]), c["r"])})
eu = pessoas[0]
classe = eu["lido"]["perfil"]["classe"]
m = medidor.ler(eu["quem"]["nome"], eu["quem"]["s"], classe) or {}
d = {"dia": time.strftime("%d/%m/%Y"), "pessoas": pessoas,
     "medidor": {"barra": {**m["barra"], "quando": None}, "lutas": None} if m.get("barra") else None,  # so a barra; as lutas gravadas ficam de fora
     "ranking": {"global": ranking.ler("global", classe, eu["quem"]["r"]), "coreia": ranking.ler("coreia", classe)},
     "planos": []}
# cada conta do Daevanion que a demonstracao pede ao abrir: demo/pedidos.json, copiado de window.PEDIDOS
pedidos = AQUI / "pedidos.json"
for p in json.loads(pedidos.read_text(encoding="utf-8")) if pedidos.exists() else []:
    d["planos"].append({**p, "r": dae.resolver(eu["lido"]["dae"], json.loads(p["m"]), json.loads(p["a"]))})
(AQUI / "dados.json").write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(d["dia"], [p["quem"]["nome"] for p in pessoas], classe, "| barra:", bool(d["medidor"]), "| ranking:", {k: len(v["linhas"]) for k, v in d["ranking"].items()}, "| planos:", len(d["planos"]))
