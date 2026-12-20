"""Le (so leitura) o que o medidor Aion2Dps ja gravou neste PC: a barra e a macro do jogo, e as ultimas lutas de chefe.
Nada e enviado para fora. Sem o medidor instalado, devolve None e o site usa a barra montada a mao."""
import collections, gzip, json, os, pathlib, sqlite3

AQUI = pathlib.Path(__file__).parent
PASTA = pathlib.Path(os.environ.get("APPDATA", "")) / "Aion2Dps"
LUTAS, MINIMO = 10, 60  # quantas lutas entram na media; segundos da luta mais curta que conta
CORRENTE = {13030000: "Quick Slice", 13040000: "Quick Slice", 13110000: "Savage Roar"}  # golpes seguintes contam na skill que abre
guardado = {}


def nomes(classe):
    skills = json.loads((AQUI / "dados/dano.json").read_text(encoding="utf-8")).get(classe, {})
    return {s["id"]: n for n, s in skills.items()}


def barra(nome, servidor, de):
    arq = PASTA / "character.json"
    if not arq.exists():
        return None
    for c in json.loads(arq.read_text(encoding="utf-8")).get("characters", {}).values():
        if c.get("name") == nome and str(c.get("serverId")) == str(servidor) and c.get("quickSlots"):
            b = {f"{i}-{q['slot']}": de[s] for q in c["quickSlots"] if q["slot"] < 12 for i, s in enumerate(q["stack"][:4]) if s in de}
            return {"barra": b, "macro": [m["slot"] for m in (c.get("macro") or {}).get("slots", []) if m["slot"] < 12], "quando": c.get("capturedUtc")}
    return None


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
    usos, espec, ativo, parado = collections.Counter(), {}, 0, 0
    for _, dur, _, rec in linhas:
        eu = next((c for c in json.loads(gzip.decompress(rec))["combatants"] if c.get("isLocal")), None)
        if not eu:
            continue
        ativo, parado = ativo + dur, parado + (eu.get("idleSeconds") or 0)
        for s in eu["skills"]:
            mae = s["skillId"] // 10000 * 10000
            n = CORRENTE.get(mae) or de.get(mae)
            if n and s["casts"]:
                usos[n] += s["casts"]
                # os tres digitos do meio do codigo do golpe sao as especializacoes escolhidas
                if mae not in CORRENTE:
                    espec.setdefault(n, list(dict.fromkeys(int(x) for x in f"{s.get('sampleSkillId') or 0:08d}"[5:8] if x in "12345")))
    v = [x[2] for x in linhas]
    r = {"n": len(v), "media": sum(v) / len(v), "min": min(v), "max": max(v), "parado": parado / ativo if ativo else 0, "usos": {n: 60 * q / ativo for n, q in usos.items()}, "espec": espec}
    guardado.update(de=[nome, linhas[0][0]], r=r)
    return r


def urllib_path(p):
    return str(p).replace(os.sep, "/").replace("?", "%3f").replace("#", "%23")


def ler(nome, servidor, classe):
    de = nomes(classe)
    if not de:
        return None
    r = {}
    for k, f in (("barra", lambda: barra(nome, servidor, de)), ("lutas", lambda: lutas(nome, classe, de))):
        try:
            r[k] = f()
        except (OSError, ValueError, KeyError, sqlite3.Error):  # arquivo em uso ou de outra versao: segue sem ele
            r[k] = None
    return r if any(r.values()) else None
