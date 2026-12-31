"""Le (so leitura) o que o medidor Aion2Dps ja gravou neste PC: a barra, a macro, as Arcanas e o Pantheon do jogo, e as ultimas lutas de chefe.
Nada e enviado para fora. Sem o medidor instalado, devolve None e o site usa a barra montada a mao."""
import collections, gzip, json, os, pathlib, sqlite3, threading, time

AQUI = pathlib.Path(__file__).parent
PASTA = pathlib.Path(os.environ.get("APPDATA", "")) / "Aion2Dps"
LUTAS, MINIMO = 10, 60  # quantas lutas entram na media; segundos da luta mais curta que conta
CORRENTE = {13030000: "Quick Slice", 13040000: "Quick Slice", 13110000: "Savage Roar"}  # golpes seguintes contam na skill que abre
guardado = {}


# a barra do jogo tem 12 colunas, em 3 grupos de 4: skills, vagas de estigma e, no fim, Q, E e os botoes do mouse.
# O numero que o medidor grava e o da vaga, nao o do lugar na tela: aqui, a vaga que fica em cada coluna
COLUNAS = [4, 5, 6, 7, 20, 21, 22, 23, 2, 3, 0, 1]
TECLA = {"LeftMouseButton": "Esq", "RightMouseButton": "Dir", "MiddleMouseButton": "Meio", "ThumbMouseButton": "M4", "ThumbMouseButton2": "M5", "SpaceBar": "Espa\u00e7o",
         "LeftShift": "Shift", "RightShift": "Shift", "LeftControl": "Ctrl", "RightControl": "Ctrl", "LeftAlt": "Alt", "RightAlt": "Alt", "CapsLock": "Caps",
         "Zero": "0", "One": "1", "Two": "2", "Three": "3", "Four": "4", "Five": "5", "Six": "6", "Seven": "7", "Eight": "8", "Nine": "9",
         "Hyphen": "-", "Equals": "=", "Comma": ",", "Period": ".", "Slash": "/", "Semicolon": ";", "Apostrophe": "'", "Tilde": "~", "LeftBracket": "[", "RightBracket": "]"}


def nomes():
    """Codigo -> nome das skills de todas as classes."""
    return {int(i): n for i, n in json.loads((AQUI / "dados/nomes.json").read_text(encoding="utf-8"))["skills"].items()}


def tecla(atalhos, nome):
    """O nome curto da tecla ligada a uma acao do jogo: [["Q", "LeftShift"], []] vira Shift+Q."""
    combo = next((c for c in atalhos.get(nome) or [] if c), [])
    return "+".join(TECLA.get(k, k) for k in [*combo[1:], *combo[:1]])


def do_jogo(nome, servidor, parte):
    """O que o medidor gravou deste personagem, se ele ja leu essa parte."""
    arq = PASTA / "character.json"
    if not arq.exists():
        return None
    return next((c for c in json.loads(arq.read_text(encoding="utf-8")).get("characters", {}).values()
                 if c.get("name") == nome and str(c.get("serverId")) == str(servidor) and c.get(parte)), None)


# o codigo da carta: 8101 a 8106 e a peca (slots 41 a 46), o quinto digito e a cor e o ultimo, o conjunto
CONJUNTO = {1: "Vigor", 2: "Magic", 5: "Punishment", 6: "Protection", 7: "Indomitability"}
COR = {3: "Unique", 4: "Legend"}
DEUS = {7: "Justice", 8: "Freedom", 9: "Illusion", 10: "Life", 11: "Time", 17: "Space", 13: "Destruction", 14: "Death", 15: "Wisdom", 16: "Destiny"}


def arcanas(nome, servidor, de):
    """Todas as Arcanas da pessoa, equipadas e guardadas."""
    c = do_jogo(nome, servidor, "arcanas")
    if not c:
        return None
    lista = [{"slot": x["id"] // 100000 % 10 + 40, "conj": CONJUNTO.get(x["id"] % 10, ""), "grau": COR.get(x["id"] // 10000 % 10, ""),
              "mais": x["enchant"], "exp": x.get("enchantExp") or 0, "nivel": x.get("level") or 0, "onde": x["where"],
              "deus": {DEUS[s["id"]]: s["value"] for s in x["stats"] if s["id"] in DEUS},
              "skills": [{"n": de[s["id"]], "v": s["level"]} for s in x["skills"] if s["id"] in de]}
             for x in c["arcanas"] if 810100000 <= x["id"] < 810700000]
    return {"lista": lista, "quando": lida_em(c, "arcanas")} if lista else None


# no pacote, o jogo conta cada tipo de peca a parte: quadro a partir de 1, estatua de 1000 e colosso de 5000
def numero(n):
    """Os 6 ultimos digitos do item, iguais na peca negociavel (514...) e na presa ao personagem (534...)."""
    return n + (325001 if n >= 5000 else 319001 if n >= 1000 else 310000)


def pantheon(nome, servidor):
    """As pecas do Pantheon que a pessoa tem e as que estao colocadas (slot 1 a 12 quadro, 13 a 16 estatua, 17 colosso, 0 guardada)."""
    p = (do_jogo(nome, servidor, "pantheon") or {}).get("pantheon") or {}
    lista = [(numero(x["id"]), x["slot"]) for x in p.get("pieces") or []]
    return {"postas": [n for n, vaga in lista if vaga], "tem": [n for n, _ in lista], "quando": p.get("capturedUtc")} if lista else None


def titulos(nome, servidor):
    """Os titulos que a pessoa tem e os que estao em uso (ataque, defesa e utilidade)."""
    c = do_jogo(nome, servidor, "titles") or {}
    tem = [n for n in c.get("titles") or [] if isinstance(n, int)]
    return {"usa": [x["id"] for x in sorted(c.get("equippedTitles") or [], key=lambda x: x["slot"]) if x.get("id")], "tem": tem} if tem else None


def asas(nome, servidor):
    """As asas que a pessoa tem, pelo nome em ingles. O primeiro numero do codigo e a faccao."""
    tem = [str(x["id"])[1:] for x in (do_jogo(nome, servidor, "wings") or {}).get("wings") or []]
    de = json.loads((pathlib.Path(__file__).parent / "dados/dojogo.json").read_text(encoding="utf-8"))["asas"] if tem else {}
    return sorted({de[n] for n in tem if n in de}) or None


def genus(nome, servidor):
    """Os quadros do Genus Insight, com as linhas de cada preset: [vaga, cor de 1 a 5, codigo do atributo, valor]."""
    g = (do_jogo(nome, servidor, "genus") or {}).get("genus") or {}
    quadros = [{"k": q["key"], "nivel": q["level"], "exp": q.get("exp") or 0, "presets": [[[x["slot"], x["grade"], x["stat"], x["value"]] for x in p if x["grade"]] for p in q["presets"]]} for q in g.get("boards") or [] if q.get("presets")]
    return {"ativo": g["activePreset"], "quadros": quadros} if quadros and g.get("activePreset") else None


def semana(nome, servidor):
    """O que o jogo ja contou, pelos codigos dele: as missoes da Season [valor, quando mudou], as moedas e os contadores de entrada [ms, vezes, vezes a mais]. Cada parte leva a hora em que foi lida."""
    r = {}
    for parte, lista, valor in (("season", "list", lambda x: [x["value"], x.get("dateUtc")]), ("currencies", "list", lambda x: x["amount"]), ("entries", "counters", lambda x: [x.get("ms1"), x.get("count1"), x.get("count2")])):
        p = (do_jogo(nome, servidor, parte) or {}).get(parte) or {}
        if p.get("capturedUtc") and p.get(lista):
            r[parte] = {"quando": p["capturedUtc"], "v": {str(x["id"]): valor(x) for x in p[lista]}}
    if "entries" in r:  # ha contadores que somam os personagens do servidor: para eles, vale a leitura mais nova de qualquer um
        p = max((c["entries"] for c in json.loads((PASTA / "character.json").read_text(encoding="utf-8"))["characters"].values() if str(c.get("serverId")) == str(servidor) and (c.get("entries") or {}).get("capturedUtc")), key=lambda e: e["capturedUtc"])
        r["servidor"] = {"quando": p["capturedUtc"], "v": {str(x["id"]): [x.get("ms1"), x.get("count1"), x.get("count2")] for x in p.get("counters") or []}}
    return r or None


def lida_em(c, *partes):
    """A hora em que estas partes chegaram do jogo; com mais de uma, a mais antiga. A geral muda com qualquer parte da ficha, e so o medidor novo grava a de cada uma."""
    return min((c.get(p + "CapturedUtc") or c.get("capturedUtc") or "" for p in partes if c.get(p)), default="") or None


def barra(nome, servidor, de):
    c = do_jogo(nome, servidor, "quickSlots")
    if not c:
        return None
    b, fora = {}, []
    for q in c["quickSlots"]:
        pilha = [de[s] for s in q["stack"][:4] if s in de]
        if q["slot"] in COLUNAS:
            b.update({f"{i}-{COLUNAS.index(q['slot'])}": n for i, n in enumerate(pilha)})
        else:
            fora += pilha
    macro, atalhos = c.get("macro") or {}, c.get("keySetting") or {}
    teclas = [tecla(atalhos, f"QuickSlot_Skill_{v + 1}" if v < 20 else f"QuickSlot_Stigma_{v - 19}") for v in COLUNAS]
    gatilho = tecla(atalhos, "Macro") or "+".join(TECLA.get(k, k) for k in macro.get("keys") or [])
    if gatilho and not teclas[-1]:  # a macro fica no botao direito, e a coluna dele perde a tecla propria
        teclas[-1] = gatilho
    return {"barra": b, "fora": fora, "teclas": teclas, "gatilho": gatilho, "fila": bool(macro.get("skillQueue")),
            "macro": [{"c": COLUNAS.index(m["slot"]), "ms": m.get("delayMs") or 0} for m in macro.get("slots") or [] if m["slot"] in COLUNAS], "quando": lida_em(c, "quickSlots", "macro")}


def lutas(nome, classe, de):
    arq = PASTA / "history.db"
    if not arq.exists():
        return None
    con = sqlite3.connect("file:" + urllib_path(arq) + "?mode=ro", uri=True, timeout=3)
    try:
        linhas = con.execute("select id, duration, local_dps, record from fights where kind='Boss' and local_name=? and local_class=? and duration>=? and local_dps>0 order by start_utc desc limit ?",
                             (nome, classe, MINIMO, LUTAS)).fetchall()
    finally:
        con.close()
    if not linhas:
        return None
    if guardado.get("de") == [nome, linhas[0][0]]:
        return guardado["r"]
    usos, espec, ativo, parado, costas, vistos = collections.Counter(), {}, 0, 0, 0, 0
    for _, dur, _, rec in linhas:
        eu = next((c for c in json.loads(gzip.decompress(rec))["combatants"] if c.get("isLocal")), None)
        if not eu:
            continue
        ativo, parado = ativo + dur, parado + (eu.get("idleSeconds") or 0)
        for s in eu["skills"]:
            costas, vistos = costas + (s.get("back") or 0), vistos + (s.get("qualityMeasuredHits") or 0)
            mae = s["skillId"] // 10000 * 10000
            n = CORRENTE.get(mae) or de.get(mae)
            if n and s["casts"]:
                usos[n] += s["casts"]
                # estes dois digitos do codigo do golpe sao especializacoes escolhidas (o jogo so grava duas, mesmo com tres vagas); o ultimo e o estagio do golpe
                if mae not in CORRENTE:
                    espec.setdefault(n, list(dict.fromkeys(int(x) for x in f"{s.get('sampleSkillId') or 0:08d}"[5:7] if x in "12345")))
    v = [x[2] for x in linhas]
    r = {"n": len(v), "media": sum(v) / len(v), "min": min(v), "max": max(v), "parado": parado / ativo if ativo else 0, "costas": costas / vistos if vistos else 0, "usos": {n: 60 * q / ativo for n, q in usos.items()}, "espec": espec}
    guardado.update(de=[nome, linhas[0][0]], r=r)
    return r


# ---------- pagina Lutas: um resumo de cada luta de chefe. Abrir uma luta gravada demora, entao o resumo fica guardado e cada uma so e aberta uma vez
RESUMOS, FORMA, MAIS_LUTAS = AQUI / "dados/cache/lutas.json", 1, 400  # FORMA: muda quando o resumo passa a ter outros campos
trava = threading.Lock()


def resumir(rec, dur):
    """Os numeros da pessoa e a media de quem lutou junto. Nome de outro jogador nao sai daqui. None: luta que o medidor so viu em parte, como chefe de campo."""
    r = json.loads(gzip.decompress(rec))
    gente = [c for c in r["combatants"] if c.get("kind") == "Player"]
    eu = next((c for c in gente if c.get("isLocal")), None)
    if not eu or r.get("partialView"):
        return None
    outros, q, parte = [c for c in gente if c is not eu], eu.get("quality") or {}, lambda c: None if c.get("idleSeconds") is None else round(min(1, c["idleSeconds"] / dur), 4)
    media = lambda l: round(sum(l) / len(l), 4) if l else None
    return {"costas": round(q.get("back", 0) / q["qualityMeasuredHits"], 4) if q.get("qualityMeasuredHits") else None, "parado": parte(eu), "mortes": eu.get("deaths") or 0,
            "gParado": media([parte(c) for c in outros if parte(c) is not None and c["damage"] > .3 * eu["damage"]]),  # so quem bate de verdade: curandeiro parado nao e comparacao
            "gMortes": media([c.get("deaths") or 0 for c in outros]), "posto": 1 + sum(c["damage"] > eu["damage"] for c in outros), "de": len(gente)}


# os nomes dos chefes e dos lugares vem do proprio medidor instalado; sem eles, a pagina mostra o codigo
NOMES = pathlib.Path(os.environ.get("LOCALAPPDATA", "")) / "Programs/Aion2Dps/data/i18n"
TRANSCENDENCIAS = {61001: "Submerged Life Temple", 61002: "Mirror of Scarlet Desire", 61003: "Noiran's Hidden Legacy",
                   61004: "Dying Dramata's Nest", 61005: "Deus Research Base", 61006: "Shattered Arkanis"}  # o mapa sem o ultimo digito, que e o estagio


def nomes_do_medidor(pasta):
    try:
        return json.loads((NOMES / pasta / "en.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def chefe(npcs, lugares, npc, mapa):
    """Nome, lugar e dificuldade de um chefe."""
    x = npcs.get(str(npc)) or {}
    mapa = x.get("dungeonId") or mapa or 0
    lugar = lugares.get(str(mapa)) or {}
    onde = lugar.get("name", "").removeprefix("the ") or TRANSCENDENCIAS.get(mapa // 10) or {"Raid": "Sanctuary"}.get(x.get("category"), x.get("category")) or ""
    return x.get("name") or f"Chefe {npc}", onde, x.get("tier") or lugar.get("difficulty") or ""


def todas_as_lutas(nome, classe, folga=1.5):
    """As lutas de chefe da pessoa, da mais nova para a mais velha. Le as novas por no maximo `folga` segundos e diz quantas faltam: a pagina pede de novo."""
    arq = PASTA / "history.db"
    if not arq.exists():
        return None
    with trava:
        try:
            g = json.loads(RESUMOS.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            g = {}
        prontas, novas, ate = g.get("lutas", {}) if g.get("forma") == FORMA else {}, False, time.monotonic() + folga
        con = sqlite3.connect("file:" + urllib_path(arq) + "?mode=ro", uri=True, timeout=3)
        try:
            linhas = con.execute("select id, start_utc, duration, outcome, map_id, boss_npc_code, local_dps from fights where kind='Boss' and local_name=? and local_class=? and duration>=? and local_dps>0 and boss_npc_code is not null order by start_utc desc limit ?",
                                 (nome, classe, MINIMO, MAIS_LUTAS)).fetchall()
            falta = [x for x in linhas if x[0] not in prontas]
            while falta and time.monotonic() < ate:
                id_, _, dur, *_ = falta.pop(0)
                try:
                    prontas[id_] = resumir(con.execute("select record from fights where id=?", (id_,)).fetchone()[0], dur)
                except (OSError, ValueError, KeyError, TypeError):  # gravacao estragada ou de outra versao do medidor
                    prontas[id_] = None
                novas = True
        finally:
            con.close()
        if novas:
            RESUMOS.parent.mkdir(parents=True, exist_ok=True)
            novo = RESUMOS.with_suffix(".novo")
            novo.write_text(json.dumps({"forma": FORMA, "lutas": prontas}, separators=(",", ":")), encoding="utf-8")
            novo.replace(RESUMOS)
    npcs, lugares, lista = nomes_do_medidor("npcs"), nomes_do_medidor("dungeons"), []
    for id_, t, dur, fim, mapa, npc, dps in linhas:
        if prontas.get(id_):
            n, lugar, nivel = chefe(npcs, lugares, npc, mapa)
            lista.append({"t": (t - 621355968000000000) // 10000, "dur": round(dur), "fim": fim, "mapa": mapa, "nome": n, "lugar": lugar, "nivel": nivel, "dps": round(dps), **prontas[id_]})
    return {"lutas": lista, "falta": len(falta)}


def urllib_path(p):
    return str(p).replace(os.sep, "/").replace("?", "%3f").replace("#", "%23")


def ler(nome, servidor, classe):
    de, r = nomes(), {}
    for k, f in (("barra", lambda: barra(nome, servidor, de)), ("arcanas", lambda: arcanas(nome, servidor, de)), ("pantheon", lambda: pantheon(nome, servidor)), ("titulos", lambda: titulos(nome, servidor)), ("genus", lambda: genus(nome, servidor)), ("asas", lambda: asas(nome, servidor)), ("semana", lambda: semana(nome, servidor)), ("lutas", lambda: lutas(nome, classe, de))):
        try:
            r[k] = f()
        except (OSError, ValueError, KeyError, TypeError, AttributeError, sqlite3.Error):  # arquivo em uso ou de outra versao: segue sem ele
            r[k] = None
    return r if any(r.values()) else None
