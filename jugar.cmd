@echo off
rem Doble clic para jugar. Deja esta ventana abierta; al cerrarla se apaga el servidor.
cd /d "%~dp0"
title Cartagena Ciudad - no cerrar mientras juegas
start "" http://localhost:8794/
python scripts\serve.py 8794
if errorlevel 1 pause
