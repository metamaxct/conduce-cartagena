@echo off
cd /d "%~dp0"
title Cartagena Ciudad - Editor del mapa
python scripts\serve.py 8795 --editor
if errorlevel 1 pause
