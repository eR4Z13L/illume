"""Monta dados/espec.json: as especializacoes que os 100 melhores de cada classe usam no Global.

O uso vem do guia publico do NotMeter; o texto de cada opcao, das paginas de skill do MetaBot.
Uso: python -X utf8 especializacoes.py   (as paginas ficam em dados/cache; apague de la para ler de novo)
"""
import base64, gzip, html, json, pathlib, re, urllib.request
from concurrent.futures import ThreadPoolExecutor

from oficial import CLASSES

AQUI = pathlib.Path(__file__).parent
CACHE = AQUI / "dados" / "cache"
LANCAMENTO = "https://api.github.com/repos/Not4You-Dev/NotMeter-Cache/releases/tags/notmeter-cache-b"
GUIA = "data/notmeter-setting-guide-global.json.gz"
METABOT = "https://metabot.gg/en/aion-2/skills"
MINIMO = 10  # com menos jogadores do que isto usando a skill, a escolha deles nao diz nada


def baixar(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=30) as r:
        return r.read()


def guia():
    for a in json.loads(baixar(LANCAMENTO))["assets"]:
        cod = a["name"].split("-p-", 1)[-1]
        try:
            nome = base64.urlsafe_b64decode(cod + "=" * (-len(cod) % 4)).decode()
        except ValueError:
            nome = a["name"]
        if nome == GUIA:
            return json.loads(gzip.decompress(baixar(a["browser_download_url"])))
    raise SystemExit("o NotMeter nao publicou o guia do Global")


def opcoes(pagina):
    """[[nivel que abre, texto], ...] das cinco especializacoes, na ordem do jogo."""
    t = re.sub(r"<script.*?</script>|<!--.*?-->", "", pagina, flags=re.S)
    achadas = re.findall(r"Specialization (\d)\s*·\s*<[^>]+>requires skill level (\d+)</span></div><p[^>]*>(.*?)</p>", t, flags=re.S)
    l = sorted((int(i), int(nivel), html.unescape(re.sub(r"<[^>]+>", "", x)).strip()) for i, nivel, x in achadas)
    return [[nivel, x] for _, nivel, x in l] if [i for i, *_ in l] == [1, 2, 3, 4, 5] else None


def resumir(skill, textos):
    uso = {x["index"]: x["usageRatePercent"] for x in skill["specializations"]}
    return {"i": skill["icon"], "n": skill["specializationSampleCount"], "nivel": skill["medianLevel"],
            "o": [[nivel, x, round(uso.get(i, 0))] for i, (nivel, x) in enumerate(textos, 1)]}


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    g = guia()
    indice = baixar(METABOT).decode()
    # o link de cada skill vem logo antes do icone, que tem o codigo dela no jogo
    link = {int(cod): nome for nome, cod in re.findall(r'href="/en/aion-2/skills/([a-z0-9-]+)"(?:(?!href=).)*?skills%2F(\d{8})\.webp', indice, flags=re.S)}

    def ler(cod):
        arq = CACHE / f"espec-{cod}.html"
        if not arq.exists():
            arq.write_bytes(baixar(f"{METABOT}/{link[cod]}"))
        return cod, opcoes(arq.read_text(encoding="utf-8"))

    ativas = {j["jobName"]: [s for s in j["skills"]["active"] if s.get("specializationSampleCount", 0) >= MINIMO] for j in g["jobs"]}
    codigos = {s["skillId"] for l in ativas.values() for s in l}
    print("sem pagina no MetaBot:", sorted(codigos - set(link)))
    with ThreadPoolExecutor(6) as ex:
        textos = dict(ex.map(ler, codigos & set(link)))
    print("sem as cinco opcoes:", [c for c, t in textos.items() if not t])
    out = {"quando": g["generatedAt"][:10], "classes": {}}
    for j in g["jobs"]:
        out["classes"][CLASSES[j["jobName"]]] = {"n": j["sampledCharacters"], "skills": {s["name"]: resumir(s, textos[s["skillId"]]) for s in ativas[j["jobName"]] if textos.get(s["skillId"])}}
    (AQUI / "dados" / "espec.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    for c, x in out["classes"].items():
        print(c, x["n"], "jogadores,", len(x["skills"]), "skills")


if __name__ == "__main__":
    main()
