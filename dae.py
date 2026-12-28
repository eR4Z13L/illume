"""Redistribuicao dos nos do Daevanion (tabuleiros 1-4, que dividem os mesmos cristais): sobe as skills da meta mexendo o minimo."""
import re
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from scipy.optimize import Bounds, LinearConstraint, milp

CUSTO = {"Common": 1, "Rare": 2, "Legend": 3, "Unique": 4}
TABS = (1, 2, 3, 4)
# duas contas ao mesmo tempo derrubavam o programa (falha de memoria no HiGHS, do scipy): todas passam por esta fila, uma de cada vez
FILA = ThreadPoolExecutor(1)

def valor_stat(t):
    s = t.lower()
    if any(x in s for x in ("resist", "tolerance", "pvp")): return 0.5
    for palavras, v in ((("damage boost",), 14), (("critical damage",), 13), (("combat speed",), 14),
                        (("cooldown",), 14), (("multi-hit",), 10)):
        if any(p in s for p in palavras): return v
    if "attack" in s: return 2
    if "critical hit" in s: return 1.6
    if "accuracy" in s: return 0.8
    return 0.4

def resolver(boards, metas, alvo=(), cristais=0):
    """cristais: quantos a pessoa tem ao todo. O site oficial so mostra os que estao em nos abertos."""
    alvo = set(alvo)
    nos = [dict(n, b=b) for b in TABS for n in boards.get(str(b), [])]
    n = len(nos)
    custo = [CUSTO.get(d["g"], 0) for d in nos]
    orcamento = max(int(cristais), sum(c for d, c in zip(nos, custo) if d["o"] and d["t"] != "Start"))
    val = []
    for d, c in zip(nos, custo):
        v = 0.0
        for e in d["ef"]:
            m = re.match(r"(.+?) \+(\d+(?:\.\d+)?)", e)
            if not m: continue
            if d["t"] == "SkillLevel": v += 200 if m.group(1) in metas else 2.5
            else: v += valor_stat(m.group(1))
        val.append(v + (1.5 * c if d["o"] else 0) + (25 * c if d["id"] in alvo else 0))
    idx = {(d["b"], d["r"], d["c"]): i for i, d in enumerate(nos)}
    arcos = [(i, j) for i, d in enumerate(nos) for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1))
             if (j := idx.get((d["b"], d["r"] + dr, d["c"] + dc))) is not None]
    nv = n + len(arcos)
    A, lo, hi = [], [], []
    def linha(itens, a, b):
        r = np.zeros(nv)
        for k, v in itens: r[k] += v
        A.append(r); lo.append(a); hi.append(b)
    linha([(i, custo[i]) for i in range(n) if nos[i]["t"] != "Start"], 0, orcamento)
    entra, sai, viz = [[] for _ in range(n)], [[] for _ in range(n)], [[] for _ in range(n)]
    for e, (i, j) in enumerate(arcos):
        sai[i].append(n + e); entra[j].append(n + e); viz[j].append(i)
        linha([(n + e, 1), (i, -130)], -np.inf, 0)
        linha([(n + e, 1), (j, -130)], -np.inf, 0)
    lb, ub = np.zeros(nv), np.full(nv, np.inf); ub[:n] = 1
    for i, d in enumerate(nos):
        if d["t"] == "Start":
            lb[i] = 1
            continue
        linha([(i, 1)] + [(k, -1) for k in viz[i]], -np.inf, 0)
        # fluxo a partir do Start: cada no aberto consome 1
        linha([(k, 1) for k in entra[i]] + [(k, -1) for k in sai[i]] + [(i, -1)], 0, 0)
    obj = np.zeros(nv); obj[:n] = [-v + 1e-3 * c for v, c in zip(val, custo)]
    inteiro = np.zeros(nv); inteiro[:n] = 1
    res = FILA.submit(milp, obj, constraints=LinearConstraint(np.array(A), lo, hi), integrality=inteiro, bounds=Bounds(lb, ub),
               options={"time_limit": 15, "mip_rel_gap": 1e-3}).result()
    if res.x is None:
        raise RuntimeError("nao consegui calcular o Daevanion")
    return {"abertos": [d["id"] for i, d in enumerate(nos) if res.x[i] > 0.5 and d["t"] != "Start"], "cristais": orcamento}
