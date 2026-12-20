"""Monta dados/classes.json: o que os melhores jogadores de cada classe usam.

Uso: python -X utf8 coletar.py lideres.txt
lideres.txt: uma linha por classe, "classe: nome|regiao|servidor; nome|regiao|servidor; ..."
As leituras ficam em dados/cache, entao rodar de novo so busca o que falta.
"""
import collections, hashlib, json, pathlib, statistics, sys, time

import oficial

AQUI = pathlib.Path(__file__).parent
CACHE = AQUI / "dados" / "cache"
# brincos, aneis, braceletes e runas sao a mesma peca em dois lugares
PARES = {11: 11, 12: 11, 13: 13, 14: 13, 15: 15, 16: 15, 23: 23, 24: 23}


def personagem(nome, regiao, servidor):
    arq = CACHE / (hashlib.md5(f"{nome}|{regiao}|{servidor}".encode()).hexdigest() + ".json")
    if arq.exists():
        return json.loads(arq.read_text(encoding="utf-8"))
    for _ in range(8):
        try:
            c = next((c for c in oficial.buscar(nome, [regiao]) if c["nome"] == nome and c["servidor"] == servidor), None)
            if not c:
                print("nao achei", nome, servidor, flush=True)
                return None
            d = oficial.ler(c["c"], c["s"], c["r"], daevanion=False)
            arq.write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
            print("ok", nome, d["perfil"]["classe"], flush=True)
            return d
        except oficial.Limite:
            print("limite do site; espero 60 s", flush=True)
            time.sleep(60)
        except Exception as e:
            print("erro", nome, e, flush=True)
            time.sleep(5)
    return None


def pct(contagem, total, n):
    return [[k, round(100 * v / total)] for k, v in contagem.most_common(n)] if total else []


def conjunto(ps):
    """Conjunto de Arcana de cada carta, copiado da combinacao com bonus de 4 mais comum na classe."""
    cartas = [{i["slot"]: i["nome"].split(" of ")[-1] for i in p["itens"] if i["slot"] > 40} for p in ps]
    combina = lambda c: tuple(collections.Counter(c.values()).most_common())
    com_bonus = [c for c in cartas if combina(c) and combina(c)[0][1] >= 4]
    if not com_bonus:
        return {}
    comum = collections.Counter(map(combina, com_bonus)).most_common(1)[0][0]
    return collections.Counter(tuple(sorted(c.items())) for c in com_bonus if combina(c) == comum).most_common(1)[0][0]


def cartas(ps):
    """Skills mais comuns em cada Arcana e o nivel com que aparecem, dentro do que uma carta +5 comporta (4 skills, 9 niveis)."""
    r = {}
    for slot in range(41, 47):
        niveis = collections.defaultdict(list)
        for p in ps:
            for it in p["itens"]:
                if it["slot"] == slot:
                    for s in it["skills"]:
                        niveis[s["n"]].append(s["v"])
        linhas, resta = {}, 9
        for n, v in sorted(niveis.items(), key=lambda x: -sum(x[1]))[:4]:
            linhas[n] = v = min(4, resta, round(statistics.mean(v)) or 1)
            resta -= v
        r[slot] = {n: v for n, v in linhas.items() if v}
    return r


def resumir(ps):
    grupos = collections.defaultdict(list)
    for p in ps:
        for it in p["itens"]:
            grupos[PARES.get(it["slot"], it["slot"])].append(it)
    slots = {}
    for slot, its in grupos.items():
        com_sub, img = [i for i in its if i["sub"]], {i["nome"]: i["img"] for i in its}
        slots[slot] = {
            "mais": round(statistics.median(i["mais"] for i in its)),
            "sub": pct(collections.Counter(n for i in com_sub for n in {x[0] for x in i["sub"]}), len(com_sub), 8),
            "god": pct(collections.Counter(g for i in its for g in set(i["god"])), len(its), 3),
            "pecas": [[n, q, img[n]] for n, q in pct(collections.Counter(i["nome"] for i in its), len(its), 3)],
        }
    # o sorteio das pedras e igual em todas as pecas, entao conta o personagem inteiro
    pedras = collections.Counter(x[0] for p in ps for it in p["itens"] for x in it["mg"])
    # quantas linhas de soul bind de cada atributo um jogador desses tem, em media
    linhas = collections.Counter(x[0] for p in ps for it in p["itens"] for x in it["sub"])
    niveis = collections.defaultdict(list)
    for p in ps:
        for s in p["skills"]:
            if s["c"] != "Dp":
                niveis[s["n"]].append(s["v"])
    for a, b in PARES.items():
        if b in slots: slots[a] = slots[b]
    # estigma em uso e o que recebeu pontos; os outros aparecem no perfil com nivel 0
    estigmas = collections.Counter(s["n"] for p in ps for s in p["skills"] if s["c"] == "Dp" and s["v"] >= 10)
    lista = {s["n"]: {"n": s["n"], "c": s["c"], "i": s["i"]} for p in ps for s in p["skills"]}
    return {"n": len(ps), "cp": round(statistics.median(p["perfil"]["cp"] or 0 for p in ps)), "slots": slots,
            "linhas": [[k, round(v / len(ps), 1)] for k, v in linhas.most_common(12)], "conjunto": dict(conjunto(ps)),
            "pedras": {k: round(100 * v / sum(pedras.values()), 1) for k, v in pedras.most_common()},
            "skills": {k: round(statistics.median(v)) for k, v in niveis.items()},
            "estigmas": pct(estigmas, len(ps), 20), "cartas": cartas(ps), "lista": list(lista.values())}


def gravar(lidos):
    classes = collections.defaultdict(list)
    for p in lidos:
        classes[p["perfil"]["classe"]].append(p)
    out = {"quando": time.strftime("%Y-%m-%d"), "classes": {k: resumir(v) for k, v in sorted(classes.items())}}
    (AQUI / "dados" / "classes.json").write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    for k, v in out["classes"].items():
        print(k, v["n"], "jogadores, CP mediano", v["cp"])


def main(arquivo):
    CACHE.mkdir(parents=True, exist_ok=True)
    fila = []
    for linha in pathlib.Path(arquivo).read_text(encoding="utf-8").splitlines():
        if ":" in linha:
            fila += [tuple(x.strip().split("|")[:3]) for x in linha.split(":", 1)[1].split(";") if x.strip()]
    oficial.PAUSA = 0.4
    gravar([p for p in (personagem(*a) for a in fila) if p])


if __name__ == "__main__":
    main(sys.argv[1])
