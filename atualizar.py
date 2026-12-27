"""Versao nova do Illume: pergunta ao GitHub, baixa, confere e troca os arquivos sem fechar o programa."""
import importlib, json, os, pathlib, re, shutil, subprocess, sys, tempfile, threading, time, urllib.request, zipfile

REPO = "eR4Z13L/illume"
AQUI = pathlib.Path(__file__).resolve().parent
ESPERA, LOGO = 30 * 60, 3 * 60  # o GitHub aceita 60 perguntas por hora de cada internet, e cada consulta usa duas; LOGO: a versao saiu e ainda esta nos testes
_consulta, _troca = threading.Lock(), threading.Lock()
_vista = (0.0, None)  # quando perguntou e o que achou


class NaoDeu(Exception):
    """A troca nao aconteceu. O texto aparece na tela."""


def _ler(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Illume"}), timeout=30) as r:
        return r.read()


def _github(caminho):
    return json.loads(_ler(f"https://api.github.com/repos/{REPO}/{caminho}"))


def _rodar(comando, pasta):
    return subprocess.run(comando, cwd=pasta, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=180,
                          env={**os.environ, "GIT_TERMINAL_PROMPT": "0"}, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))


def _git(*args, erro="o git não conseguiu atualizar esta pasta"):
    r = _rodar(["git", *args], AQUI)
    if r.returncode:
        raise NaoDeu(erro)
    return r.stdout.strip()


def _do_git():
    return (AQUI / ".git").exists()


def instalada():
    """O commit desta copia. No ZIP, o GitHub escreve em versao.txt; numa pasta do git, so o ramo main se atualiza."""
    try:
        v = (_git("rev-parse", "HEAD") if _git("branch", "--show-current") == "main" else "") if _do_git() else (AQUI / "versao.txt").read_text().strip()
    except (OSError, NaoDeu):
        return None
    return v if re.fullmatch("[0-9a-f]{40}", v) else None


def nova():
    """A versao mais nova que esta, se ja passou nos testes do GitHub. Sem internet ou sem novidade: None."""
    global _vista
    with _consulta:
        if time.time() - _vista[0] < ESPERA:
            return _vista[1]
        achada, espera = None, ESPERA
        try:
            atual = instalada()
            d = _github(f"compare/{atual}...main") if atual else {}
            if d.get("status") == "ahead":
                testes = _github("commits/main/check-runs")["check_runs"]
                if not testes or any(t["status"] != "completed" for t in testes):
                    espera = LOGO
                elif all(t["conclusion"] == "success" for t in testes):
                    titulos = [c["commit"]["message"].split("\n")[0] for c in reversed(d["commits"]) if len(c["parents"]) < 2]
                    achada = {"versao": testes[0]["head_sha"], "mudancas": titulos}
        except (OSError, ValueError, KeyError):
            pass
        _vista = (time.time() - ESPERA + espera, achada)
        return achada


def instalar(servidor):
    """Prepara a versao nova numa pasta a parte, ve se ela abre e so entao troca os arquivos. A mesma janela continua, ja com o codigo novo."""
    if not _troca.acquire(blocking=False):
        raise NaoDeu("a atualização já está em andamento")
    try:
        v = nova()
        if not v:
            raise NaoDeu("não há versão nova para instalar")
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as t:
            pasta = _preparar(v["versao"], pathlib.Path(t))
            if _rodar([sys.executable, "-B", "-X", "utf8", "-c", "import servidor"], pasta).returncode:
                raise NaoDeu("a versão nova não abriu neste PC, então nada foi trocado")
            if _do_git():
                _git("merge", "--quiet", "--ff-only", "--autostash", v["versao"])
            else:
                _copiar(pasta)
        try:
            servidor.RequestHandlerClass = _recarregar()
        except Exception:
            raise NaoDeu("os arquivos já são os novos: feche o Illume e abra de novo") from None
        return v
    except (OSError, subprocess.SubprocessError, zipfile.BadZipFile):
        raise NaoDeu("não consegui baixar ou preparar a versão nova; nada foi trocado") from None
    finally:
        _troca.release()


def _preparar(versao, t):
    """A versao nova inteira, extraida em t. Numa pasta do git, ja com as mudancas que so existem neste PC."""
    if _do_git():
        _git("fetch", "--quiet", "origin", "main")
        local = _git("stash", "create")  # uma foto das mudancas sem commit; nao mexe em nada
        juntas = _git("merge-tree", "--write-tree", "--merge-base=HEAD", local, versao,
                      erro="a versão nova mexe nos mesmos trechos que foram mudados neste PC; é preciso juntar à mão. Nada foi trocado") if local else versao
        _git("archive", "--format=zip", "--prefix=illume/", "-o", str(t / "illume.zip"), juntas)
    else:
        (t / "illume.zip").write_bytes(_ler(f"https://github.com/{REPO}/archive/{versao}.zip"))
    with zipfile.ZipFile(t / "illume.zip") as z:
        z.extractall(t / "nova")
    pasta = next((t / "nova").iterdir())
    if not _do_git() and (pasta / "versao.txt").read_text().strip() != versao:
        raise NaoDeu("o arquivo baixado não é o da versão nova; nada foi trocado")
    return pasta


def _copiar(pasta):
    """Troca so o que mudou e guarda o que saiu em versao-anterior. Se a gravacao falhar no meio, volta tudo."""
    lista = [p.relative_to(pasta) for p in pasta.rglob("*") if p.is_file()]
    mudou = sorted((a for a in lista if not (AQUI / a).exists() or (AQUI / a).read_bytes() != (pasta / a).read_bytes()), key=lambda a: a.name == "versao.txt")
    anterior = AQUI / "versao-anterior"
    shutil.rmtree(anterior, ignore_errors=True)
    for a in mudou:
        if (AQUI / a).exists():
            (anterior / a).parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(AQUI / a, anterior / a)
    try:
        for a in mudou:
            (AQUI / a).parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(pasta / a, AQUI / a)
    except OSError:
        shutil.copytree(anterior, AQUI, dirs_exist_ok=True)
        raise NaoDeu("não consegui gravar na pasta do Illume, e deixei a versão de antes") from None


def _recarregar():
    for p in AQUI.glob("*.py"):
        sys.modules.pop(p.stem, None)
    importlib.invalidate_caches()
    return importlib.import_module("servidor").Pedido
