@echo off
setlocal
cd /d "%~dp0"

start "" "http://127.0.0.1:9527"
call npm run ops:dashboard

