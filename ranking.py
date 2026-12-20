"""Os mais fortes de cada classe: MetaBot.gg (Global, refeito a cada poucos minutos) e Cielui (Coreia, uma vez por dia).

O site oficial desligou o ranking publico nos dois servidores; estas duas listas sao feitas a partir dos perfis oficiais.
"""
import collections, html, json, re, statistics, threading, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

from oficial import CLASSES, SERVIDORES

GLOBAL, COREIA = "https://metabot.gg/en/aion-2/leaderboards/", "https://cielui.com/ranking"
VALE = {GLOBAL: 20 * 60, COREIA: 3 * 3600}  # segundos que cada pagina fica guardada
PASSO = 12500  # o CP fixo que o jogo mostra em alguns modos anda de 12.500 em 12.500 dentro da classe
_guardadas, _trava = {}, threading.Lock()


class Falhou(Exception):
    """A lista nao respondeu ou mudou de formato."""


def pagina(url, base):
    quando, texto = _guardadas.get(url, (0, ""))
    if time.time() - quando > VALE[base]:
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "personal-app/1.0", "Accept": "text/html"})
            with urllib.request.urlopen(req, timeout=30) as r:
                quando, texto = time.time(), r.read().decode("utf-8", "replace")
        except OSError as e:
            if not texto:  # com a fonte fora do ar, a ultima copia ainda serve
                raise Falhou("a lista de ranking não respondeu; tente de novo em instantes") from e
        with _trava:
            _guardadas[url] = (quando, texto)
    return quando, texto


def sem_cp_fixo(l):
    """Tira quem aparece com o CP de um modo especial, que nao vem do equipamento.

    Dois sinais, sempre dentro da classe: o mesmo resto em tres ou mais personagens, ou CP alto demais para o nivel de item.
    """
    restos = collections.Counter((x["classe"], x["cp"] % PASSO) for x in l)
    l = [x for x in l if x["item"] and restos[x["classe"], x["cp"] % PASSO] < 3]
    razoes = collections.defaultdict(list)
    for x in l:
        razoes[x["classe"]].append(x["cp"] / x["item"])
    return [x for x in l if x["cp"] / x["item"] <= 1.25 * statistics.median(razoes[x["classe"]])]


def ler_global(classe, regiao, servidor):
    caminhos = [f"{regiao}/{c.lower()}" for c in ([classe] if classe else CLASSES.values())]
    if servidor:
        caminhos.append(f"{regiao}/servers/{urllib.parse.quote(servidor.lower())}")
    with ThreadPoolExecutor(3) as ex:
        paginas = list(ex.map(lambda c: pagina(GLOBAL + c, GLOBAL), caminhos))
    vistos, todos = set(), []
    for caminho, (_, t) in zip(caminhos, paginas):
        da_classe = next((c for c in CLASSES.values() if caminho.endswith("/" + c.lower())), None)
        for dados, resto in re.findall(r'<tr data-k="([^"]*)"[^>]*>(.*?)</tr>', t, flags=re.S):
            k, lugar = json.loads(html.unescape(dados)), re.search(r"</a><span[^>]*>([^<]+)", resto)
            nome, (cp, semana, item) = k[1], k[-3:]
            x = {"nome": nome, "servidor": html.unescape(lugar[1]).strip() if lugar else "", "r": regiao, "classe": da_classe or k[2],
                 "cp": cp or 0, "semana": semana, "item": item or 0}
            if (nome, x["servidor"]) not in vistos:
                vistos.add((nome, x["servidor"]))
                todos.append(x)
    if not todos and "Leaderboard (" not in paginas[0][1]:  # classe nova pode nao ter ninguem ainda na regiao
        raise Falhou("a lista do Global mudou de formato")
    limpos = sem_cp_fixo(todos)
    fim = [x for x in limpos if (not servidor or x["servidor"] == servidor) and (not classe or x["classe"] == classe)]
    refeita = re.search(r"updated ([^<]{1,30}) ago", paginas[0][1])
    return {"linhas": fim, "tirados": len(todos) - len(limpos), "quando": min(q for q, _ in paginas), "refeita": refeita and refeita[1],
            "fonte": ["MetaBot.gg", GLOBAL + caminhos[0]]}


def ler_coreia(classe):
    em_coreano = next((k for k, v in CLASSES.items() if v == classe), None)
    url = COREIA + (f"?job={urllib.parse.quote(em_coreano)}" if em_coreano else "")
    quando, t = pagina(url, COREIA)
    achados = re.findall(r'<td class="rank">.*?/character/(\d+)/([^"]+)"><img[^>]*?src="([^"]+)".*?</td>\s*<td>([^<]+)</td>\s*<td>([^<]+)</td>'
                         r'.*?class="cp">([\d,]+)</td>\s*<td class="il">([\d,]+)', t, flags=re.S)
    if not achados:
        raise Falhou("a lista da Coreia mudou de formato")
    numero = lambda s: int(s.replace(",", ""))
    dia = re.search(r"최근 갱신: (\d+)\. (\d+)\. (\d+)\.", t)
    return {"linhas": [{"nome": urllib.parse.unquote(n), "s": int(s), "servidor": SERVIDORES.get(sv, sv), "r": "kr", "classe": CLASSES.get(c, c),
                        "cp": numero(cp), "item": numero(il), "img": html.unescape(img)} for s, n, img, sv, c, cp, il in achados],
            "tirados": 0, "quando": quando, "refeita": dia and f"{int(dia[3]):02}/{int(dia[2]):02}", "fonte": ["Cielui", url]}


def ler(de, classe=None, regiao="la", servidor=None):
    r = ler_coreia(classe) if de == "coreia" else ler_global(classe, regiao or "la", servidor)
    r["linhas"] = sorted(r["linhas"], key=lambda x: -x["cp"])[:100]
    return r
