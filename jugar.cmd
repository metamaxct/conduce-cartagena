@echo off
rem Doble clic para jugar. Deja esta ventana abierta; al cerrarla se apaga el servidor.
cd /d "%~dp0"
title Cartagena Virtual - no cerrar mientras juegas
python scripts\serve.py 8794 --jugar
if errorlevel 1 pause
