"""Monta dados/coreia.json: quantos dos melhores PvE da Coreia usam cada linha de soul bind, por classe e peca.

Uma leitura so da pagina publica https://kisk.app/scoring (contagem da Cielui sobre os perfis oficiais).
Uso: python -X utf8 coreia.py
"""
import collections, html, json, pathlib, re, time, urllib.request

AQUI = pathlib.Path(__file__).parent
PECAS = {"Weapon": [1], "Guard": [2], "Helmet": [3], "Shoulders": [4], "Torso": [5], "Pants": [6], "Gloves": [7], "Boots": [8], "Cape": [19],
         "Necklace": [10], "Earrings": [11, 12], "Rings": [13, 14], "Bracelet": [15, 16]}
NOMES = {"Multi-hit Chance": "Multi-Hit Chance", "Status Effect Accuracy": "Status Effect Chance", "Regeneration": "Restoration"}
CLASSES = {"Fighter": "Brawler"}


def texto(h):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<!--.*?-->|<[^>]+>", "", h))).strip()


def main():
    req = urllib.request.Request("https://kisk.app/scoring", headers={"User-Agent": "personal-app/1.0"})
    pagina = urllib.request.urlopen(req, timeout=30).read().decode()
    sorteio = json.loads((AQUI / "dados" / "sorteio.json").read_text(encoding="utf-8"))["soul_chance"]
    classes = {}
    for parte in pagina.split("<table")[1:]:
        corpo, antes = parte.split("</table>")[0], pagina[:pagina.index("<table" + parte)]
        n, classe = re.findall(r"What ([\d,]+) top (\w+?)s in Korea", texto(antes))[-1]
        slots = {}
        for linha in re.findall(r"<tr.*?</tr>", corpo, flags=re.S):
            celulas = [texto(c) for c in re.findall(r"<t[hd].*?</t[hd]>", linha, flags=re.S)]
            if celulas[0] in PECAS:
                usos = [[NOMES.get(a, a), int(q)] for a, q in re.findall(r"([^,%]+?) (\d+)%", celulas[1].replace(", ", ","))]
                slots.update({s: usos for s in PECAS[celulas[0]]})
        # quantas linhas de cada atributo um desses jogadores tem, so com o que ja sai no Global
        media = collections.Counter()
        for s, usos in slots.items():
            for a, q in usos:
                if a in sorteio[str(s)]:
                    media[a] += q / 100
        classes[CLASSES.get(classe, classe)] = {"n": int(n.replace(",", "")), "slots": slots, "linhas": [[a, round(v, 1)] for a, v in media.most_common(12)]}
    if len(classes) != 9 or any(len(c["slots"]) != 16 for c in classes.values()):
        raise SystemExit("a pagina mudou de formato; nada foi gravado")
    saida = {"quando": time.strftime("%Y-%m-%d"), "classes": classes}
    (AQUI / "dados" / "coreia.json").write_text(json.dumps(saida, ensure_ascii=False), encoding="utf-8")
    print({k: (v["n"], v["linhas"][:4]) for k, v in classes.items()})


if __name__ == "__main__":
    main()
