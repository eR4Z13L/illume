"""Monta dados/dae.json: os tabuleiros 1 a 4 do Daevanion de cada classe e quais nos os melhores abrem.

Uso: python -X utf8 daelideres.py dados/lideres.txt   (le devagar; rodar de novo so busca o que falta)
"tipico" e o jogador mais parecido com os outros: uma combinacao que existe de verdade, com os nos ligados.
"""
import collections, hashlib, json, pathlib, sys, time

import oficial

AQUI = pathlib.Path(__file__).parent
CACHE = AQUI / "dados" / "cache"
CUSTO = {"Common": 1, "Rare": 2, "Legend": 3, "Unique": 4}


def ler(nome, regiao, servidor, ids):
    md5 = hashlib.md5(f"{nome}|{regiao}|{servidor}".encode()).hexdigest()
    perfil, arq = CACHE / f"{md5}.json", CACHE / f"{md5}-dae.json"
    if not perfil.exists():
        return None
    classe = json.loads(perfil.read_text(encoding="utf-8"))["perfil"]["classe"]
    if arq.exists():
        return classe, json.loads(arq.read_text(encoding="utf-8"))
    for _ in range(6):
        try:
            c = oficial.achar(nome, servidor, regiao)
            if not c:
                print("nao achei", nome, flush=True)
                return None
            q = dict(region=regiao, lang="en-US", serverId=c["s"], characterId=c["c"])
            if classe not in ids:
                ids[classe] = {str(b["id"] % 10): [b["id"], b["name"]] for b in oficial.get(oficial.SITE + "info", **q)["daevanion"]["boardList"] if b["id"] % 10 <= 4}
            nos = {p: [{"id": x["nodeId"], "r": x["row"], "c": x["col"], "t": x["type"], "g": x["grade"], "o": x.get("open", 0), "nome": x.get("name", ""),
                        "ef": [e["desc"] for e in x.get("effectList") or [] if e.get("desc")]}
                       for x in oficial.get(oficial.SITE + "daevanion/detail", **q, boardId=b)["nodeList"] if x["type"] != "None"] for p, (b, _) in ids[classe].items()}
            d = {"nomes": {p: n for p, (_, n) in ids[classe].items()}, "nos": nos}
            arq.write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
            print("ok", classe, nome, flush=True)
            return classe, d
        except oficial.Limite:
            print("limite do site; espero 60 s", flush=True)
            time.sleep(60)
        except Exception as e:
            print("erro", nome, type(e).__name__, e, flush=True)
            time.sleep(5)
    return None


def resumir(ds):
    abertos = [{x["id"] for l in d["nos"].values() for x in l if x["o"] and x["t"] != "Start"} for d in ds]
    vezes = collections.Counter(i for a in abertos for i in a)
    tipico = max(abertos, key=lambda a: sum(len(a & b) / max(1, len(a | b)) for b in abertos))
    base = ds[0]
    return {"n": len(ds), "nomes": base["nomes"], "tipico": sorted(tipico),
            "nos": {p: [{k: v for k, v in x.items() if k != "o"} | {"p": round(100 * vezes[x["id"]] / len(ds))} for x in l] for p, l in base["nos"].items()}}


def main(arquivo):
    fila = [tuple(x.strip().split("|")[:3]) for linha in pathlib.Path(arquivo).read_text(encoding="utf-8").splitlines() if ":" in linha for x in linha.split(":", 1)[1].split(";") if x.strip()]
    oficial.PAUSA, ids, classes = 0.8, {}, collections.defaultdict(list)
    for f in fila:
        r = ler(*f, ids)
        if r:
            classes[r[0]].append(r[1])
    out = {"quando": time.strftime("%Y-%m-%d"), "classes": {k: resumir(v) for k, v in sorted(classes.items())}}
    (AQUI / "dados" / "dae.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    for k, v in out["classes"].items():
        print(k, v["n"], "jogadores,", len(v["tipico"]), "nos no tipico", flush=True)


if __name__ == "__main__":
    main(sys.argv[1])
