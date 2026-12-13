@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Envoi de la mise a jour vers https://raptors666.github.io ...
echo.
git pull --rebase --quiet
git add -A
git commit -m "Mise a jour du %date% %time%"
git push
echo.
if errorlevel 1 (echo Probleme pendant l envoi : lis le message ci-dessus.) else (echo Termine ! Le site sera a jour dans 1 a 2 minutes.)
pause
