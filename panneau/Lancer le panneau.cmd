@echo off
chcp 65001 >nul
title Spectre ORGA
cd /d "%~dp0"
node serveur.js --ouvrir
pause
