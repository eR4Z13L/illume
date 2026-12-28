"""Grava demo/dados.json, a foto dos dados que a demonstracao usa no lugar do programa.
Uso, na pasta do Illume: python -X utf8 demo/tirar.py "Nome|regiao|Servidor" ["Nome|regiao|Servidor" ...]
O primeiro e o personagem aberto; os outros, jogadores para comparar (da mesma classe).
So o primeiro sai com o nome e o retrato: os outros jogadores viram nomes de exemplo.
Sem ninguem na linha de comando, usa os personagens do dados.json que ja existe: troca os nomes e refaz as contas de demo/pedidos.json."""
import json, pathlib, sys, time

AQUI = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent))
import dae

def sem_nomes(d):
    for i, p in enumerate(d["pessoas"][1:], 1):
        nome = "Jogador Exemplo" + (f" {i}" if i > 1 else "")
        p["quem"].update(nome=nome, c=f"exemplo-{i}", img="")
        p["lido"]["perfil"].update(nome=nome, img="", legiao="")
    return d


def gravar(d):
    # cada conta do Daevanion que a demonstracao pede ao abrir: demo/pedidos.json, copiado de window.PEDIDOS
    d["planos"] = [{**p, "r": dae.resolver(d["pessoas"][0]["lido"]["dae"], json.loads(p["m"]), json.loads(p["a"]))} for p in json.loads((AQUI / "pedidos.json").read_text(encoding="utf-8"))]
    (AQUI / "dados.json").write_text(json.dumps(sem_nomes(d), ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


if not sys.argv[1:]:
    gravar(json.loads((AQUI / "dados.json").read_text(encoding="utf-8")))
    print("nomes trocados e contas refeitas")
    sys.exit()

import medidor, oficial

pessoas = []
for p in sys.argv[1:]:
    nome, regiao, servidor = p.split("|")
    c = oficial.achar(nome, servidor, regiao) or sys.exit(f"nao achei {p}")
    pessoas.append({"quem": c, "lido": oficial.ler(c["c"], int(c["s"]), c["r"])})
eu = pessoas[0]
classe = eu["lido"]["perfil"]["classe"]
m = medidor.ler(eu["quem"]["nome"], eu["quem"]["s"], classe) or {}
d = {"dia": time.strftime("%d/%m/%Y"), "pessoas": pessoas,
     "medidor": {"barra": {**m["barra"], "quando": None}, "lutas": None} if m.get("barra") else None}  # so a barra; as lutas gravadas ficam de fora
gravar(d)
print(d["dia"], [p["quem"]["nome"] for p in pessoas], classe, "| barra:", bool(d["medidor"]), "| planos:", len(d["planos"]))
