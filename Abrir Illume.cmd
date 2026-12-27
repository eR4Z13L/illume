@echo off
setlocal
title Illume
cd /d "%~dp0"
if not exist servidor.py goto dentrodozip

set PY=".venv\Scripts\python.exe"
if exist %PY% %PY% -c "import numpy, scipy" >nul 2>nul && goto abrir
call :procurar
if not defined PY goto sempython

:preparar
%PY% -c "import numpy, scipy" >nul 2>nul && goto abrir
echo Primeira vez neste PC: baixando o que falta (uns 50 MB). Leva um ou dois minutos...
%PY% -m venv .venv || goto falhou
set PY=".venv\Scripts\python.exe"
%PY% -m pip install --quiet --disable-pip-version-check -r requisitos.txt || goto falhou

:abrir
rem tudo numa linha: a atualizacao pode trocar este arquivo enquanto ele esta aberto
(%PY% -X utf8 servidor.py %* & (if errorlevel 1 pause) & exit /b)

:procurar
set PY=
for %%p in (python py) do if not defined PY %%p -c "import sys; sys.exit(sys.version_info < (3, 10))" >nul 2>nul && set PY=%%p
for /d %%d in ("%LOCALAPPDATA%\Programs\Python\Python3*" "%ProgramFiles%\Python3*") do if not defined PY "%%~d\python.exe" -c "import sys; sys.exit(sys.version_info < (3, 10))" >nul 2>nul && set PY="%%~d\python.exe"
exit /b

:dentrodozip
echo Extraia a pasta inteira antes: botao direito no arquivo .zip, "Extrair Tudo".
pause
exit /b 1

:sempython
echo O Illume precisa do Python 3.10 ou mais novo, que e gratis.
choice /c SN /m "Instalar agora pelo Windows"
if errorlevel 2 goto manual
winget install --exact --id Python.Python.3.13 --source winget --scope user || goto manual
call :procurar
if defined PY goto preparar
echo.
echo Python instalado. Feche esta janela e abra o Illume de novo.
pause
exit /b 1

:manual
echo.
echo Baixe em https://www.python.org/downloads/ e marque "Add python.exe to PATH" ao instalar.
echo Depois abra o Illume de novo.
pause
exit /b 1

:falhou
echo.
echo Nao consegui baixar. Confira a internet e abra o Illume de novo.
pause
exit /b 1
