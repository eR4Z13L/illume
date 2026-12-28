"""Monta dados/dae.json: os tabuleiros do Daevanion de cada classe e quais nos os melhores abrem. Do 5 ao 7 (Ariel, Azphel e Marchutan) o tabuleiro e o mesmo em todas as classes e vai uma vez so, em "proprios".

Uso: python -X utf8 daelideres.py dados/lideres.txt   (le devagar; rodar de novo so busca o que falta)
"tipico" e o jogador mais parecido com os outros: uma combinacao que existe de verdade, com os nos ligados.
"""
import collections, hashlib, json, pathlib, sys, time

import oficial

AQUI = pathlib.Path(__file__).parent
CACHE = AQUI / "dados" / "cache"
CUSTO = {"Common": 1, "Rare": 2, "Legend": 3, "Unique": 4}
PROPRIOS = "567"


def ler(nome, regiao, servidor, ids):
    md5 = hashlib.md5(f"{nome}|{regiao}|{servidor}".encode()).hexdigest()
    perfil, arq = CACHE / f"{md5}.json", CACHE / f"{md5}-dae.json"
    if not perfil.exists():
        return None
    classe = json.loads(perfil.read_text(encoding="utf-8"))["perfil"]["classe"]
    if arq.exists():
        d = json.loads(arq.read_text(encoding="utf-8"))
        if set(PROPRIOS) <= set(d["nos"]):  # as leituras antigas so tinham os quatro primeiros
            return classe, d
    for _ in range(6):
        try:
            c = oficial.achar(nome, servidor, regiao)
            if not c:
                print("nao achei", nome, flush=True)
                return None
            q = dict(region=regiao, lang="en-US", serverId=c["s"], characterId=c["c"])
            if classe not in ids:
                ids[classe] = {str(b["id"] % 10): [b["id"], b["name"]] for b in oficial.get(oficial.SITE + "info", **q)["daevanion"]["boardList"]}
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


def parecido(abertos):
    return max(abertos, key=lambda a: sum(len(a & b) / max(1, len(a | b)) for b in abertos))


def proprios(classes):
    """Os tabuleiros com cristais proprios: os nos uma vez so, e de cada classe a % que abre cada um e o jogador mais parecido com os outros. O codigo do no fica sem os dois primeiros numeros, que sao da classe e do tabuleiro."""
    base = next(iter(classes.values()))[0]
    nos = {b: [{**{k: x[k] for k in ("r", "c", "t", "g", "nome", "ef")}, "id": x["id"] % 10000} for x in base["nos"][b]] for b in PROPRIOS}
    out = {"quando": time.strftime("%Y-%m-%d"), "nomes": {b: base["nomes"][b] for b in PROPRIOS}, "nos": nos, "classes": {}}
    for cl, ds in classes.items():
        ab = {b: [a for a in ({x["id"] % 10000 for x in d["nos"][b] if x["o"] and x["t"] != "Start"} for d in ds) if a] for b in PROPRIOS}
        if all(ab.values()):
            out["classes"][cl] = {"n": len(ds), "p": {b: [round(100 * sum(x["id"] in a for a in ab[b]) / len(ab[b])) for x in nos[b]] for b in PROPRIOS}, "tipico": {b: sorted(parecido(ab[b])) for b in PROPRIOS}}
    return out


def resumir(ds):
    ds = [{"nomes": {b: n for b, n in d["nomes"].items() if b not in PROPRIOS}, "nos": {b: l for b, l in d["nos"].items() if b not in PROPRIOS}} for d in ds]
    abertos = [{x["id"] for l in d["nos"].values() for x in l if x["o"] and x["t"] != "Start"} for d in ds]
    vezes = collections.Counter(i for a in abertos for i in a)
    tipico = parecido(abertos)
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
    out = {"quando": time.strftime("%Y-%m-%d"), "classes": {k: resumir(v) for k, v in sorted(classes.items())}, "proprios": proprios(classes)}
    (AQUI / "dados" / "dae.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    for k, v in out["classes"].items():
        print(k, v["n"], "jogadores,", len(v["tipico"]), "nos no tipico", flush=True)


if __name__ == "__main__":
    main(sys.argv[1])
