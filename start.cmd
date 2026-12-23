@echo off
setlocal
cd /d "%~dp0" || exit /b 1
set "CRM_DEMO=1"
if not exist "dist\index.html" (
    call npm.cmd run build || exit /b 1
)
".venv\Scripts\python.exe" -m uvicorn server.main:app --host 127.0.0.1 --port 8000
