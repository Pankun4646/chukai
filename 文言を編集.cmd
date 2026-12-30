@echo off
setlocal
cd /d "%~dp0"
python -X utf8 -I -B "tools\editor.py"
if errorlevel 1 pause
