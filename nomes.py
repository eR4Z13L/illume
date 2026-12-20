"""Monta dados/nomes.json: o nome em ingles de cada atributo, skill e item, pela identificacao do jogo.

O site oficial da Coreia so responde em coreano. As identificacoes sao as mesmas do Global,
entao os nomes lidos aqui traduzem os personagens de la.

Uso: python -X utf8 nomes.py dados/lideres.txt
"""
import json, pathlib, sys, time, unicodedata

import oficial

AQUI = pathlib.Path(__file__).parent
# deuses de bracelete que so existem na Coreia
SO_COREIA = {"Time": "Time [Siel]", "Space": "Space [Israphel]"}


def com_paciencia(f, *a, **k):
    for _ in range(6):
        try:
            return f(*a, **k)
        except oficial.Limite:
            print("limite do site; espero 60 s", flush=True)
            time.sleep(60)
        except oficial.SemResposta:
            return None


def main(lideres):
    n = {"atributos": dict(SO_COREIA), "skills": {}, "itens": {}, "icones": {}}
    oficial.PAUSA = 0.35
    for linha in pathlib.Path(lideres).read_text(encoding="utf-8").splitlines():
        classe, _, jogadores = linha.partition(":")
        completo = False  # um personagem por classe, peca por peca, ja traz todos os atributos
        for j in filter(None, jogadores.split(";")):
            nome, regiao, servidor = j.strip().split("|")[:3]
            achados = com_paciencia(oficial.buscar, nome, [regiao]) or []
            c = next((c for c in achados if unicodedata.normalize("NFC", c["nome"]) == unicodedata.normalize("NFC", nome) and c["servidor"] == servidor), None)
            if not c:
                continue
            q = dict(region=c["r"], lang="en-US", serverId=c["s"], characterId=c["c"])
            eq = com_paciencia(oficial.get, oficial.SITE + "equipment", **q)
            if not eq:
                continue
            n["skills"].update({str(s["id"]): s["name"] for s in eq["skill"]["skillList"]})
            for it in eq["equipment"]["equipmentList"]:
                n["itens"][str(it["id"])] = it["name"]
                n["icones"].setdefault(it["icon"].rsplit("/", 1)[-1], it["name"])
            if not completo:
                completo = True
                info = com_paciencia(oficial.get, oficial.SITE + "info", **q) or {}
                n["atributos"].update({s["type"]: s["name"] for s in (info.get("stat") or {}).get("statList") or []})
                for it in eq["equipment"]["equipmentList"]:
                    d = com_paciencia(oficial.get, oficial.SITE + "equipment/item", **q, id=it["id"], enchantLevel=it["enchantLevel"], slotPos=it["slotPos"]) or {}
                    for grupo in ("mainStats", "subStats", "magicStoneStat"):
                        n["atributos"].update({s["id"]: s["name"] for s in d.get(grupo) or [] if s.get("id")})
                    for g in d.get("godStoneStat") or []:
                        n["icones"].setdefault((g.get("icon") or "").rsplit("/", 1)[-1], g["name"])
            print(classe, nome, flush=True)
    (AQUI / "dados" / "nomes.json").write_text(json.dumps(n, ensure_ascii=False, indent=0), encoding="utf-8")
    print({k: len(v) for k, v in n.items()})


if __name__ == "__main__":
    main(sys.argv[1])
