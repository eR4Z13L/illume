"""Servidor local do app: entrega a pagina e le o site oficial na hora. So responde neste PC."""
import json, pathlib, sys, webbrowser, urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import atualizar
import dae
import dojogo
import medidor
import oficial

PORTA = 8777
AQUI = pathlib.Path(__file__).parent
ARQUIVOS = {"/": ("index.html", "text/html"), "/app.css": ("app.css", "text/css"), **{f"/{n}.js": (f"{n}.js", "text/javascript") for n in ("topo", "builds", "dano", "barra", "presets", "dps", "pantheon", "titulos", "genus", "eventos", "arcanas", "cp", "mapa", "sorteio", "lutas", "semana", "abismo", "arena", "nightmare", "growth", "season", "bosses", "conexao", "inventario", "app")},
            **{f"/dados/{n}.json": (f"dados/{n}.json", "application/json") for n in ("classes", "coreia", "sorteio", "dae", "jogo", "dano", "pantheon", "titulos", "genus", "espec", "cp", "semana", "bosses")},
            **{f"/dados/mapas/{p.name}": (f"dados/mapas/{p.name}", "application/json") for p in (AQUI / "dados/mapas").glob("*.json")},
            **{f"/pantheon/{p.name}": (f"pantheon/{p.name}", "image/webp") for p in (AQUI / "pantheon").glob("*.webp")},
            **{f"/atributos/{p.name}": (f"atributos/{p.name}", "image/webp") for p in (AQUI / "atributos").glob("*.webp")},
            **{f"/eventos/{p.name}": (f"eventos/{p.name}", "image/webp") for p in (AQUI / "eventos").glob("*.webp")},
            **{f"/cartas/{p.name}": (f"cartas/{p.name}", "image/webp") for p in (AQUI / "cartas").glob("*.webp")},
            **{f"/mapa/{p.name}": (f"mapa/{p.name}", "image/webp") for p in (AQUI / "mapa").glob("*.webp")}}
DEU_ERRADO = "Algo deu errado aqui."
tabuleiros = {}  # ultima leitura de cada personagem, usada pelo calculo do Daevanion


def pelo_jogo(a, tudo=False):
    try:
        return dojogo.ler(a["c"], int(a["s"]), a["r"], a["n"], tudo)
    except (OSError, ValueError, KeyError, TypeError) as e:  # medidor de outra versao: vale a pagina oficial
        print("a leitura do jogo nao serviu:", type(e).__name__, e)
        return None


def personagem(a):
    q, tudo, fonte = (a["c"], int(a["s"]), a["r"]), "tudo" in a, {}
    lido = dojogo.ha(a["n"], a["s"]) if "n" in a else None  # n: so o personagem da propria pessoa, o unico que o medidor le
    if lido is not None:
        fonte = {"fonte": "oficial", "medidor": lido}
    quer = "jogo" in a and lido is not None
    achou = pelo_jogo(a, tudo) if quer and lido < dojogo.VALE else None
    if not achou:
        try:
            achou = oficial.atual(*q, tudo)
        except (oficial.Limite, oficial.SemResposta):
            achou = pelo_jogo(a) if quer else None  # antiga, mas e a que ha
            if not achou:
                raise
    d, ha = achou
    tabuleiros[a["c"]] = d["dae"]
    return {**fonte, **{k: v for k, v in d.items() if k != "marca"}, "ha": round(ha)}


def plano(a):
    if a["c"] not in tabuleiros:
        personagem(a)
    return dae.resolver(tabuleiros[a["c"]], json.loads(a["m"]), json.loads(a.get("a", "[]")), int(a.get("k") or 0))


API = {"/api/personagem": personagem, "/api/plano": plano, "/api/niveis": lambda a: oficial.niveis(a["c"], int(a["s"]), a["r"], json.loads(a["l"])),
       "/api/buscar": lambda a: oficial.buscar(a["n"]),
       "/api/medidor": lambda a: (r := medidor.ler(a["n"], a["s"], a["classe"])) and {**r, "ficha": dojogo.ha(a["n"], a["s"])},
       "/api/lutas": lambda a: medidor.todas_as_lutas(a["n"], a["classe"]),
       "/api/versao": lambda a: atualizar.nova()}


def aion2dps(servidor, a):
    """Mostra de que pasta o Illume le o Aion2Dps, procura outras e troca."""
    if a.get("acao") == "usar":
        medidor.escolher(str(a.get("pasta") or ""))
    return {**medidor.conexao(), **({"achei": medidor.procurar()} if a.get("acao") == "procurar" else {})}


MUDAM = {"/api/atualizar": lambda servidor, a: atualizar.instalar(servidor), "/api/aion2dps": aion2dps}


class Pedido(BaseHTTPRequestHandler):
    def do_GET(self):
        url = urllib.parse.urlsplit(self.path)
        status = 200
        if url.path in API:
            tipo = "application/json"
            try:
                r = API[url.path]({k: v[0] for k, v in urllib.parse.parse_qs(url.query).items()})
            except (oficial.Limite, oficial.SemResposta) as e:
                r = {"erro": str(e), "limite": isinstance(e, oficial.Limite)}
            except Exception as e:
                r = {"erro": DEU_ERRADO, "detalhe": f"{type(e).__name__}: {e}"[:200]}
            corpo = json.dumps(r).encode()
        elif url.path in ARQUIVOS:
            nome, tipo = ARQUIVOS[url.path]
            corpo = (AQUI / nome).read_bytes()
        else:
            status, tipo, corpo = 404, "text/plain", b"nao encontrado"
        self.responder(status, tipo, corpo)

    def do_POST(self):
        """O que muda alguma coisa neste PC. So a pagina do Illume consegue pedir: outro site nao pode mandar este cabecalho, nem chegar aqui por outro nome."""
        if self.path not in MUDAM or self.headers.get("X-Illume") != "1" or self.headers.get("Host", "").split(":")[0] not in ("127.0.0.1", "localhost"):
            return self.responder(403, "text/plain", b"nao permitido")
        try:
            r = MUDAM[self.path](self.server, json.loads(self.rfile.read(min(int(self.headers.get("Content-Length") or 0), 5000)) or b"{}"))
        except Exception as e:
            r = {"erro": str(e)} if isinstance(e, (atualizar.NaoDeu, medidor.NaoServe)) else {"erro": DEU_ERRADO, "detalhe": f"{type(e).__name__}: {e}"[:200]}
        self.responder(200, "application/json", json.dumps(r).encode())

    def responder(self, status, tipo, corpo):
        try:
            self.send_response(status)
            self.send_header("Content-Type", tipo + "; charset=utf-8")
            self.send_header("Content-Length", str(len(corpo)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(corpo)
        except ConnectionError:
            pass  # a pagina foi fechada ou recarregada antes da resposta

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    endereco = f"http://127.0.0.1:{PORTA}/"
    ThreadingHTTPServer.request_queue_size = 128  # o padrão é 5: a página pede mais arquivos que isso de uma vez e alguns eram recusados
    ThreadingHTTPServer.allow_reuse_address = False  # no Windows, True deixaria abrir duas vezes na mesma porta
    try:
        servidor = ThreadingHTTPServer(("127.0.0.1", PORTA), Pedido)
    except OSError:  # ja esta aberto
        webbrowser.open(endereco)
        sys.exit()
    print(f"App aberto em {endereco}  (feche esta janela para desligar)")
    if "--sem-abrir" not in sys.argv:
        webbrowser.open(endereco)
    servidor.serve_forever()
