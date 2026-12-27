"""Leitura das paginas publicas de personagem do site oficial do Aion 2 (Global e Coreia)."""
import functools, json, pathlib, re, threading, time, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

SITE = "https://aion2.plaync.com/api/character/"
BUSCA = "https://api-search.plaync.com/aion2global/search/v2/character"
REGIOES = ("la", "nae", "naw", "eu", "as")

# Coreia: o site so responde em coreano. Classe e servidor vem desta tabela; atributo, skill e item, de dados/nomes.json
BUSCA_COREIA = "https://api-search.plaync.com/aion2/search/v2/character"
CLASSES = {"검성": "Gladiator", "수호성": "Templar", "살성": "Assassin", "궁성": "Ranger", "마도성": "Sorcerer",
           "정령성": "Spiritmaster", "치유성": "Cleric", "호법성": "Chanter", "권성": "Brawler"}
SERVIDORES = {"시엘": "Siel", "네자칸": "Nezekan", "바이젤": "Vaizel", "카이시넬": "Kaisinel", "유스티엘": "Yustiel", "아리엘": "Ariel",
              "프레기온": "Fregion", "메스람타에다": "Meslamtaeda", "히타니에": "Hitanie", "나니아": "Nania", "타하바타": "Tahabata",
              "루터스": "Luters", "페르노스": "Phernos", "다미누": "Daminu", "카사카": "Kasaka", "바카르마": "Bakarma", "챈가룽": "Changarung",
              "코치룽": "Kochirung", "이슈타르": "Ishtar", "티아마트": "Tiamat", "포에타": "Poeta", "이스라펠": "Israphel", "지켈": "Zikel",
              "트리니엘": "Triniel", "루미엘": "Lumiel", "마르쿠탄": "Marchutan", "아스펠": "Azphel", "에레슈키갈": "Ereshkigal",
              "브리트라": "Beritra", "네몬": "Nemon", "하달": "Hadal", "루드라": "Ludra", "울고른": "Ulgorn", "무닌": "Munin", "오다르": "Odar",
              "젠카카": "Zenkaka", "크로메데": "Kromede", "콰이링": "Kuairing", "바바룽": "Babarung", "파프니르": "Fafnir",
              "인드나흐": "Indnach", "이스할겐": "Ishalgen"}
# linhas que nenhum personagem lido no Global tinha
ATRIBUTOS = {"PVE 공격력": "PvE Attack", "보스 공격력": "Boss Attack", "최대 공격력": "Max Attack", "추가 공격력": "Additional Attack", "추가 방어력": "Additional Defense",
             "치명타 공격력": "Critical Attack", "후방 공격력": "Back Attack", "전방 공격력": "Front Attack", "전방 방어력": "Front Defense", "비행력": "Flight Power"}
CONJUNTOS = {"PveSet1": "Punishment", "PvpSet1": "Indomitability", "CureSet1": "Protection", "PveSet2": "Vigor", "DefenceSet2": "Magic"}

# o site responde 429 quando recebe leituras demais: PAUSA espaca as chamadas (o coletor usa um valor maior)
PAUSA = 0.03
TENTATIVAS = 3  # as vezes ele responde 404 ou demora para um personagem que existe; na tentativa seguinte funciona
_trava, _ultima = threading.Lock(), 0.0


class Limite(Exception):
    """O site oficial pediu para esperar."""


class SemResposta(Exception):
    """O site oficial falhou em todas as tentativas."""


def get(url, **args):
    for n in range(TENTATIVAS):
        try:
            return _ler(url, args)
        except urllib.error.HTTPError as e:
            if e.code == 429:
                raise Limite("o site oficial pediu para esperar alguns minutos") from None
        except (OSError, ValueError):
            pass
        time.sleep(0.5 * (n + 1))
    raise SemResposta("o site oficial não respondeu; tente de novo em instantes")


def _ler(url, args):
    global _ultima
    with _trava:
        time.sleep(max(0, _ultima + PAUSA - time.time()))
        _ultima = time.time()
    req = urllib.request.Request(url + "?" + urllib.parse.urlencode(args),
                                 headers={"User-Agent": "Mozilla/5.0", "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.load(r)


def buscar(nome, regioes=REGIOES):
    """Personagens com esse nome em todas as regioes; nome igual primeiro."""
    falhas = []

    def uma(reg):
        try:
            r = get(BUSCA, keyword=nome, region=reg, page=1, size=20, localeInfo="en-US")
        except SemResposta as e:  # uma regiao fora do ar nao atrapalha as outras
            falhas.append(e)
            return []
        return [{"nome": re.sub("<[^>]+>", "", c.get("name", "")), "c": urllib.parse.unquote(c["characterId"]), "s": c["serverId"],
                 "r": reg, "servidor": c.get("serverName", ""), "nivel": c.get("level"),
                 "img": "https://profileimg.plaync.com" + c["profileImageUrl"] if (c.get("profileImageUrl") or "").startswith("/") else ""} for c in r.get("list", [])]
    with ThreadPoolExecutor(5) as ex:
        achados = [c for lista in ex.map(uma, regioes) for c in lista]
    if falhas and not achados:
        raise falhas[0]
    return sorted(achados, key=lambda c: (c["nome"].lower() != nome.lower(), -(c["nivel"] or 0)))[:30]


def achar(nome, servidor, regiao):
    """O personagem exato de uma linha do ranking. Na Coreia, servidor e o numero; no Global, o nome."""
    if regiao != "kr":
        return next((c for c in buscar(nome, [regiao]) if c["nome"] == nome and c["servidor"] == servidor), None)
    for c in get(BUSCA_COREIA, keyword=nome, page=1, size=40).get("list") or []:
        if re.sub("<[^>]+>", "", c["name"]) == nome and c["serverId"] == int(servidor):
            return {"nome": nome, "c": urllib.parse.unquote(c["characterId"]), "s": c["serverId"], "r": "kr",
                    "servidor": SERVIDORES.get(c["serverName"], c["serverName"]), "nivel": c["level"]}


@functools.cache
def nomes():
    return json.loads((pathlib.Path(__file__).parent / "dados" / "nomes.json").read_text(encoding="utf-8"))


def traduzir(grupo, x):
    return nomes()[grupo].get(str(x.get("id"))) or ATRIBUTOS.get(x["name"], x["name"])


def nome_item(x):
    """Nome em ingles de um item da Coreia; vazio quando ele ainda nao existe no Global."""
    carta = re.search(r"Arcana_Card_(\w+?)_\w_(\w+)\.", x.get("icon") or "")
    return nomes()["itens"].get(str(x["id"])) or (f"{carta[1]} of {CONJUNTOS[carta[2]]}" if carta and carta[2] in CONJUNTOS else "")


def valor_pedra(nome, v):
    """Nas pedras de porcentagem o site manda 100 para 1%."""
    return f"+{int(v.strip('+')) / 100:g}%" if "Boost" in nome and v.strip("+").isdigit() else v


def ler(char, servidor, regiao, daevanion=True):
    if regiao == "kr":
        return ler_coreia(char, servidor)
    return _montar(dict(region=regiao, lang="en-US", serverId=servidor, characterId=char), daevanion, lambda grupo, x: x["name"], lambda x: x.get("name"))


@functools.lru_cache(maxsize=2000)
def _atributos(char, servidor, regiao, slot, item, nivel):
    """Atributos principais de uma peca do personagem em qualquer nivel; acima do maximo, com a amplificacao. Percentuais em centesimos."""
    d, r = get(SITE + "equipment/item", region=regiao, lang="en-US", serverId=servidor, characterId=char, id=item, enchantLevel=nivel, slotPos=slot), {}
    for s in d.get("mainStats") or []:
        for v in (str(s.get("value") or 0), str(s.get("extra") or 0)):
            r[s["id"].lower()] = r.get(s["id"].lower(), 0) + float(v.strip("+%").replace(",", "") or 0) * (100 if "%" in v else 1)
    return r


def niveis(char, servidor, regiao, pedidos):
    """O que cada peca ganha de um nivel a outro: {"slot:id:de:ate": {atributo: ganho}}. O site so responde sobre pecas do proprio personagem."""
    def um(p):
        slot, item, de, ate = map(int, p)
        try:
            a, b = (_atributos(char, servidor, regiao, slot, item, n) for n in (de, ate))
        except SemResposta:
            return None
        return f"{slot}:{item}:{de}:{ate}", {k: round(b.get(k, 0) - a.get(k, 0), 2) for k in {*a, *b} if b.get(k, 0) != a.get(k, 0)}
    with ThreadPoolExecutor(5) as ex:
        return dict(x for x in ex.map(um, pedidos[:60]) if x)


def ler_coreia(char, servidor):
    d = _montar(dict(lang="ko", serverId=servidor, characterId=char), False, traduzir, nome_item)
    p = d["perfil"]
    p["classe"], p["servidor"], p["titulo"] = CLASSES.get(p["classe"], p["classe"]), SERVIDORES.get(p["servidor"], p["servidor"]), None
    for it in d["itens"]:  # o efeito da Theostone so vem em coreano
        it["god"] = [nomes()["icones"].get(i.rsplit("/", 1)[-1], "Theostone") for i, _ in it["godInfo"]]
        it["godInfo"] = [[i, ""] for i, _ in it["godInfo"]]
        it["conj"] = None
    d["atributos"] = [[n, v, []] for n, v, _ in d["atributos"]]
    d["extras"] = [dict(x, nome="") for x in d["extras"]]
    return d


def _montar(q, daevanion, nome_de, item_de):
    def peca(it):
        d = get(SITE + "equipment/item", **q, id=it["id"], enchantLevel=it["enchantLevel"], slotPos=it["slotPos"])
        conj, god = d.get("set"), d.get("godStoneStat") or []
        return {"slot": it["slotPos"], "id": it["id"], "maxAmpl": d.get("maxExceedEnchantLevel") or 0, "nome": item_de(d), "mais": it["enchantLevel"], "img": d.get("icon"),
                "grau": d.get("grade"), "nivel": d.get("level"), "max": d.get("maxEnchantLevel"), "ampl": it.get("exceedLevel") or 0,
                "base": [[nome_de("atributos", s), s.get("value", ""), s.get("extra") or "0"] for s in d.get("mainStats") or []],
                "sub": [[nome_de("atributos", s), s.get("value", "")] for s in d.get("subStats") or []],
                "fixa": [nome_de("atributos", s) for s in d.get("subStats") or [] if s.get("added")],  # veio da pedra filosofal: o sorteio nao mexe
                "mg": [[n, valor_pedra(n, s.get("value", "")), s.get("icon", ""), s.get("grade", "")] for s in d.get("magicStoneStat") or [] for n in [nome_de("atributos", s)]],
                "god": [s.get("name", "") for s in god], "godInfo": [[s.get("icon", ""), s.get("desc", "")] for s in god],
                "conj": conj and conj.get("name") and {"nome": conj["name"], "bonus": [[b["degree"], ", ".join(b["descriptions"])] for b in conj.get("bonuses") or []]},
                "skills": [{"n": nome_de("skills", s), "v": s.get("level", 0), "i": s.get("icon")} for s in d.get("subSkills") or []]}

    def tabuleiro(b):
        d = get(SITE + "daevanion/detail", **q, boardId=b["id"])
        # o numero do tabuleiro muda por classe (Assassin 41-47, Cleric 71-77); o ultimo digito e a posicao
        return str(b["id"] % 10), [{"id": x["nodeId"], "r": x["row"], "c": x["col"], "t": x["type"], "g": x["grade"], "o": x.get("open", 0),
                                    "nome": x.get("name", ""), "ef": [e["desc"] for e in x.get("effectList") or [] if e.get("desc")]}
                                   for x in d["nodeList"] if x["type"] != "None"]

    with ThreadPoolExecutor(6) as ex:
        eq_ = ex.submit(get, SITE + "equipment", **q)
        info = get(SITE + "info", **q)
        lista = ((info.get("daevanion") or {}).get("boardList") or []) if daevanion else []
        boards = ex.map(tabuleiro, lista)
        eq = eq_.result()
        itens = list(ex.map(peca, eq["equipment"]["equipmentList"]))
        boards = dict(boards)
    skills = [{"n": nome_de("skills", s), "v": s.get("skillLevel", 0), "c": s.get("category"), "i": s.get("icon")}
              for s in (eq.get("skill") or {}).get("skillList", []) if s.get("acquired")]
    p, pw, stats = info["profile"], eq.get("petwing") or {}, (info.get("stat") or {}).get("statList") or []
    return {"perfil": {"nome": p.get("characterName"), "classe": p.get("className"), "servidor": p.get("serverName"),
                       "nivel": p.get("characterLevel"), "cp": p.get("combatPower"), "img": p.get("profileImage"),
                       "titulo": p.get("titleName"), "legiao": p.get("regionName"), "faccao": p.get("raceName"),
                       "nivelItem": next((s["value"] for s in stats if s["type"] == "ItemLevel"), None)},
            "atributos": [[nome_de("atributos", {"id": s["type"], "name": s["name"]}), s["value"], s.get("statSecondList") or []] for s in stats if s["type"] != "ItemLevel" and s["value"]],
            "extras": [{"tipo": t, "nome": pw[k].get("name"), "img": pw[k].get("icon")} for k, t in (("wing", "Asas"), ("pet", "Pet")) if pw.get(k)],
            "itens": itens, "skills": skills, "dae": boards, "tabuleiros": {str(b["id"] % 10): b["name"] for b in lista}}
