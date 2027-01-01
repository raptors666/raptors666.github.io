@echo off
setlocal
title Ma Maison
set "BASE=%LOCALAPPDATA%\MaMaison"
set "SITE=https://raptors666.github.io/maison"
set "NODEV=v24.24.0"
set "APP=%~dp0."
if not exist "%BASE%" mkdir "%BASE%"

rem Lance depuis le dossier du projet : on prend les fichiers a cote. Sinon on les telecharge.
if exist "%~dp0serveur\serveur.js" goto node
set "APP=%BASE%\app"
echo Telechargement de Ma Maison...
if exist "%BASE%\neuf" rmdir /s /q "%BASE%\neuf"
mkdir "%BASE%\neuf\serveur"
for %%F in (package.json coeur.js app.js index.html style.css serveur/serveur.js serveur/pilotes.js serveur/recherche.js) do (
  curl.exe -fsSL "%SITE%/%%F" -o "%BASE%\neuf\%%F" || goto horsligne
)
if exist "%APP%" rmdir /s /q "%APP%"
move /y "%BASE%\neuf" "%APP%" >nul
goto node
:horsligne
if exist "%APP%\serveur\serveur.js" (
  echo Pas d'Internet : on garde la version deja installee.
  goto node
)
echo Telechargement impossible. Verifie ta connexion Internet puis recommence.
goto fin

:node
set "ARCH=x64"
set "SHA=48d1892809ac34d21aed7b21b3fbf6d6a4273b34a6637215e02f2d8fcefcb38e"
if /i "%PROCESSOR_ARCHITECTURE%"=="ARM64" (
  set "ARCH=arm64"
  set "SHA=d195496fd982b3eb399836039a4e94a110c887aa500d33ac3e4c0a4f347de096"
)
set "NODE=%BASE%\node-%NODEV%.exe"
if exist "%NODE%" goto lancer
echo Premiere fois : telechargement du moteur Node.js (environ 90 Mo)...
curl.exe -fL "https://nodejs.org/dist/%NODEV%/win-%ARCH%/node.exe" -o "%BASE%\node.tmp"
if errorlevel 1 (
  echo Telechargement impossible. Verifie ta connexion Internet puis recommence.
  goto fin
)
certutil -hashfile "%BASE%\node.tmp" SHA256 | findstr /i "%SHA%" >nul
if errorlevel 1 (
  del "%BASE%\node.tmp"
  echo Le fichier telecharge est abime. Recommence.
  goto fin
)
move /y "%BASE%\node.tmp" "%NODE%" >nul

:lancer
"%NODE%" "%APP%\serveur\serveur.js"
if not errorlevel 1 goto :eof
:fin
echo.
pause
