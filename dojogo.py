"""A ficha direto do jogo: os numeros que o Aion2Dps gravou em character.json, no mesmo formato da pagina oficial.
O jogo manda so numeros. Nome, desenho e o que e fixo em cada peca o Illume aprende nas leituras da pagina oficial e guarda neste PC;
depois disso, o site so e consultado quando aparece uma peca que ele nunca viu."""
import json, os, pathlib, re, threading, time
from datetime import datetime

import medidor
import oficial

AQUI = pathlib.Path(__file__).parent
GUARDADO = AQUI / "dados/cache/dojogo.json"
PARTES = ("combatPower", "itemLevel", "stats", "daevanion", "skillLevels", "equipment")  # faltando uma, a ficha sairia pela metade
CONTAS = {1: "", 2: "5", 3: "6", 4: "7"}  # as contas de cristal: a dos quatro primeiros tabuleiros e a de cada deus
GRAU = {1: "Rare", 2: "Legend", 3: "Unique"}
FIXO = ("nome", "img", "grau", "nivel", "max", "maxAmpl", "conj")
VALE = 24 * 3600  # sem o medidor aberto a leitura do jogo envelhece, e a pagina oficial passa a ser a mais nova
_trava = threading.Lock()
# numero do item de uma pedra: 5x1... e a das pecas, 5x3... a dos acessorios (outro desenho); 60004 no fim e a do nivel mais alto, a unica que esta na tabela


def _tabela():
    return json.loads((AQUI / "dados/dojogo.json").read_text(encoding="utf-8"))


def _guardado():
    try:
        return json.loads(GUARDADO.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {"fichas": {}, "pecas": {}, "pedras": {}, "teos": {}, "linhas": {}}


def _guardar(g):
    GUARDADO.parent.mkdir(parents=True, exist_ok=True)
    novo = GUARDADO.with_suffix(".novo")
    novo.write_text(json.dumps(g, ensure_ascii=False), encoding="utf-8")
    os.replace(novo, GUARDADO)


def do_medidor(nome, servidor):
    c = medidor.do_jogo(nome, servidor, "equipment")
    return c if c and all(c.get(p) for p in PARTES) else None


def quando(c):
    """A captura mais nova: cada parte e gravada quando muda no jogo."""
    datas = [c.get("capturedUtc")] + [c[p].get("capturedUtc") for p in PARTES if isinstance(c[p], dict)]
    # o jogo grava 7 casas de segundo; o Python so le 6
    return max(datetime.fromisoformat(d[:19] + "+00:00").timestamp() for d in datas if d)


def _valor(nome, v, pct):
    return f"{int(v / 10 + .5) / 10:g}%" if nome in pct else str(v)


def _bate(linha, texto):
    return texto == (f"{int(linha['value'] / 10 + .5) / 10:g}%" if "%" in texto else str(linha["value"]))


def _nivel(x, i):
    """O +N da peca, com a amplificacao. O medidor ainda grava a arma com 0: ai vale o da pagina oficial, se for a mesma peca."""
    return x["enchant"] or (i["mais"] + i["ampl"] if i and i["id"] == x["id"] else 0)


def _item_level(c, sites, antes, tudo):
    """O item level de cada peca que chegou sem o +N. Enquanto ele for o mesmo, o +N do site continua valendo.
    Mudou e o site ainda mostra o +N antigo: guarda o anterior, para perguntar de novo quando a pessoa apertar Atualizar."""
    r, velhas = {}, {i["slot"]: i for i in (antes or {"d": {"itens": []}})["d"]["itens"]}
    for x in c["equipment"]["items"]:
        i, v, s = sites.get(x["slot"]), velhas.get(x["slot"]), str(x["slot"])
        if not x["enchant"] and i and i["id"] == x["id"]:
            parado = not tudo and s in (antes or {}).get("il", {}) and v and (v["id"], _nivel(x, v)) == (i["id"], _nivel(x, i))
            r[s] = antes["il"][s] if parado else x.get("itemLevel")
    return r


def pecas(c):
    """As pecas e as Arcanas equipadas, na mesma forma."""
    cartas = [{"id": x["id"], "slot": x["slot"], "enchant": x["enchant"], "skills": x["skills"]} for x in c.get("arcanas") or [] if x["where"] == "equipped"]
    return c["equipment"]["items"] + cartas


def aprender(g, itens, c, t):
    """Junta o que a pagina oficial mostra com o que o jogo mandou da mesma peca. So aprende o que nao deixa duvida."""
    jogo = {(x["slot"], x["id"]): x for x in pecas(c)}
    for i in itens:
        fixo = g["pecas"].setdefault(str(i["id"]), {"base": {}})
        fixo.update({k: i[k] for k in FIXO})
        fixo["base"][str(i["mais"] + i["ampl"])] = i["base"]
        x = jogo.get((i["slot"], i["id"]))
        sorteio, linhas = [s for s in i["sub"] if s[0] not in i["fixa"]], (x or {}).get("lines") or []
        if not x or _nivel(x, i) != i["mais"] + i["ampl"] or not x["enchant"] and i["mais"] and not (len(sorteio) == len(linhas) > 0 and all(_bate(l, s[1]) for l, s in zip(linhas, sorteio))):
            continue
        if x.get("theostone"):
            g["teos"][str(x["theostone"])] = [i["god"], i["godInfo"]]
        if not linhas:
            fixo["sub"] = i["sub"]
        for l_, s_ in ((linhas, sorteio), (x.get("extraLines") or [], [s for s in i["sub"] if s[0] in i["fixa"]])):
            nomes = {**t["linhas"], **g["linhas"]}
            if len(s_) == len(l_) and all(nomes.get(str(l["stat"]), s[0]) == s[0] for l, s in zip(l_, s_)):
                g["linhas"].update({str(l["stat"]): s[0] for l, s in zip(l_, s_) if _bate(l, s[1])})
        nomes, pedras = {**t["linhas"], **g["linhas"]}, x.get("stones") or []
        if len(pedras) == len(i["mg"]) and all(GRAU.get(p["grade"]) == m[3] and nomes.get(str(p["stat"]), m[0]) == m[0] for p, m in zip(pedras, i["mg"])):
            for p, m in zip(pedras, i["mg"]):
                g["pedras"][f"{p['item']}:{p['stat']}:{p['grade']}"] = m


def asa(c, base, t):
    """A asa e o pet em uso. A pagina oficial demora a mostrar a asa nova; o jogo manda o codigo dela na hora.
    O codigo diz o desenho: em 40201900, 4 e a faccao (3 para Elyos), 02 a familia B, 019 o numero e 00 a variante. O que nao tem essa forma nao e asa: vale o site."""
    m = re.fullmatch(r"[34]0([1-7])(\d{3})0([0-3])", str(c.get("equippedWing") or ""))
    if not m:
        return base["extras"]
    img = f"https://assets.playnccdn.com/static-aion2-gamedata/resources/Icon_Wing{'ABCDEFZ'[int(m[1]) - 1]}_{m[2]}{['', 'A', 'B', 'C'][int(m[3])]}.png"
    if any(x["img"] == img for x in base["extras"]):
        return base["extras"]
    nome = t["asas"].get(m[0][1:]) or f"código {m[0]}"
    return [{"tipo": "Asas", "nome": nome, "img": img}] + [x for x in base["extras"] if x["tipo"] != "Asas"]


def montar(base, c, g, t, il):
    """A ficha, e as pecas de que ainda falta saber alguma coisa. Peca desconhecida: fica a que estava na vaga."""
    de, desenho = oficial.nomes()["skills"], {s["n"]: s["i"] for s in base["skills"]}
    nomes, antes, faltam, itens = {**t["linhas"], **g["linhas"]}, {i["slot"]: i for i in base["itens"]}, [], []
    skill = lambda s: {"n": de[str(s["id"])], "v": s["level"], "i": desenho.get(de[str(s["id"])])}
    for x in pecas(c):
        fixo, linhas, extras = g["pecas"].get(str(x["id"])), x.get("lines") or [], x.get("extraLines") or []
        pedras = [g["pedras"].get(f"{p['item']}:{p['stat']}:{p['grade']}") or (n and p["grade"] in GRAU and str(p["item"]).endswith("60004") and t["pedras"].get(n) and (arte := t["pedraImg"].get(str(p["item"])[2])) and [n, t["pedras"][n][p["grade"] - 1], arte, GRAU[p["grade"]]])
                  for p in x.get("stones") or [] for n in [nomes.get(str(p["stat"]))]]
        teo = g["teos"].get(str(x["theostone"])) if x.get("theostone") else [[], []]
        todas = [s for s in x["skills"] + (x.get("extraSkills") or []) if str(s["id"]) in de]
        if not fixo or not teo or not all(pedras) or any(str(l["stat"]) not in nomes for l in linhas + extras):
            faltam.append(x["slot"])
            if x["slot"] in antes:
                itens.append(antes[x["slot"]])
            continue
        n = _nivel(x, antes.get(x["slot"]))
        base_ = fixo["base"].get(str(n))
        if not base_ or n != x["enchant"] and il.get(str(x["slot"])) != x.get("itemLevel"):  # a peca e conhecida, mas nao neste nivel: vale o mais perto ate o site responder
            faltam.append(x["slot"])
            base_ = base_ or fixo["base"][min(fixo["base"], key=lambda k: abs(int(k) - n))]
        mais = min(n, fixo["max"] or n)
        linha = lambda l: [nomes[str(l["stat"])], _valor(nomes[str(l["stat"])], l["value"], t["pct"])]
        itens.append({"slot": x["slot"], "id": x["id"], **{k: fixo[k] for k in FIXO}, "mais": mais, "ampl": n - mais, "base": base_,
                      "sub": [linha(l) for l in linhas + extras] or fixo.get("sub") or [], "fixa": [nomes[str(l["stat"])] for l in extras],
                      "mg": pedras, "god": teo[0], "godInfo": teo[1], "skills": [skill(s) for s in todas]})
    nivel = {de[str(s["id"])]: s["level"] for s in c["skillLevels"] if str(s["id"]) in de}
    abertos = {n for b in c["daevanion"]["boards"] for n in b["nodes"]}
    v = c["stats"]["values"]
    ficha = {**base, "itens": itens, "extras": asa(c, base, t), "skills": [{**s, "v": nivel.get(s["n"], 0)} for s in base["skills"]],
             "perfil": {**base["perfil"], "nivel": c.get("level") or base["perfil"]["nivel"], "cp": c["combatPower"]["value"], "nivelItem": c["itemLevel"]},
             "atributos": [[n, v[k], [e + f"{v[k] / 10:g}%" for e in ef]] for k, (n, ef) in t["atributos"].items() if v.get(k)],
             "dae": {k: [n if n["t"] == "Start" else {**n, "o": int(n["id"] in abertos)} for n in nos] for k, nos in base["dae"].items()},
             "cristais": {CONTAS[x["id"]]: x["value"] for x in (c.get("daevanionPoints") or {}).get("accounts") or [] if x["id"] in CONTAS and x["value"]}}
    return ficha, faltam


def ha(nome, servidor):
    """Ha quantos segundos o medidor leu este personagem; None se ainda nao leu tudo."""
    try:
        c = do_medidor(nome, servidor)
        return c and max(0, round(time.time() - quando(c)))
    except (OSError, ValueError, KeyError, TypeError):  # arquivo em uso ou de outra versao do medidor
        return None


def ler(char, servidor, regiao, nome, tudo=False):
    """A ficha pelo jogo. tudo: o botao Atualizar, que pergunta de novo ao site sobre o que falta."""
    c = do_medidor(nome, servidor)
    with _trava:
        t, g = _tabela(), _guardado()
        minha, d, faltam = g["fichas"].get(char), None, None
        cara = json.dumps([[x["slot"], x["id"], x["enchant"] or f"item level {x.get('itemLevel')}"] for x in pecas(c)])
        if minha:
            d, faltam = montar(minha["d"], c, g, t, minha.get("il", {}))
        if not minha or faltam and (tudo or minha["cara"] != cara):
            try:
                lido, _ = oficial.atual(char, servidor, regiao, bool(minha))
            except (oficial.Limite, oficial.SemResposta):
                if not minha:
                    raise
            else:
                aprender(g, lido["itens"], c, t)
                il = _item_level(c, {i["slot"]: i for i in lido["itens"]}, minha, tudo)
                g["fichas"][char] = {"d": lido, "cara": cara, "il": il}
                _guardar(g)
                d, faltam = montar(lido, c, g, t, il)
    return {**d, "fonte": "jogo", "faltam": faltam}, max(0, time.time() - quando(c))
