@echo off
chcp 65001 >nul
title Spectre ORGA - demo
cd /d "%~dp0"
node serveur.js --demo --ouvrir
pause
