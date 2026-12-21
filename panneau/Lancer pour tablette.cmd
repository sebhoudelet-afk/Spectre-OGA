@echo off
chcp 65001 >nul
title Spectre ORGA - tablette
cd /d "%~dp0"
node serveur.js --reseau --ouvrir
pause
