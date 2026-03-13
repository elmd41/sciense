@echo off
setlocal EnableExtensions

cd /d "%~dp0"

set "CHECK_ONLY=0"
set "OPEN_BROWSER=1"
set "CLIENT_PORT=6500"
set "SERVER_PORT=8787"

if /I "%~1"=="--check" set "CHECK_ONLY=1"
if /I "%~1"=="--no-browser" set "OPEN_BROWSER=0"
if /I "%~2"=="--no-browser" set "OPEN_BROWSER=0"

title AI Mission Demo Launcher
echo [AI Mission Demo] Preparing startup in %CD%

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install Node.js 22+ and try again.
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo npm was not found. Reinstall Node.js and try again.
  pause
  exit /b 1
)

where python >nul 2>nul
if errorlevel 1 (
  echo Python was not found. Install Python 3.11+ and try again.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo Dependency install failed. Check your network or npm config.
    pause
    exit /b 1
  )
)

if not exist ".env" (
  if exist ".env.example" (
    copy /Y ".env.example" ".env" >nul
    echo Created .env from .env.example
    echo Add AI_API_KEY to .env if you want live AI responses.
  )
)

python -c "import fastapi, uvicorn, openai, dotenv" >nul 2>nul
if errorlevel 1 (
  if exist "requirements.txt" (
    echo Installing Python backend dependencies...
    python -m pip install -r requirements.txt
    if errorlevel 1 (
      echo Python dependency install failed.
      pause
      exit /b 1
    )
  )
)

if "%CHECK_ONLY%"=="1" (
  if not exist "backend_py\main.py" (
    echo Missing backend_py\main.py
    exit /b 1
  )
  if not exist "vite.config.ts" (
    echo Missing vite.config.ts
    exit /b 1
  )
  echo Startup check passed.
  exit /b 0
)

echo Starting client and AI proxy...
echo Frontend: http://localhost:%CLIENT_PORT%
echo Backend : http://localhost:%SERVER_PORT%

set "CLIENT_PID="
set "SERVER_PID="

for /f "tokens=5" %%p in ('netstat -ano ^| findstr /R /C:":%CLIENT_PORT% .*LISTENING"') do set "CLIENT_PID=%%p"
for /f "tokens=5" %%p in ('netstat -ano ^| findstr /R /C:":%SERVER_PORT% .*LISTENING"') do set "SERVER_PID=%%p"

if defined SERVER_PID (
  echo Backend already running on port %SERVER_PORT% ^(PID %SERVER_PID%^). Skipping new backend window.
) else (
  start "AI Mission Backend" /D "%CD%" cmd /k "python -m uvicorn backend_py.main:app --reload --host 127.0.0.1 --port %SERVER_PORT%"
)

if defined CLIENT_PID (
  echo Frontend already running on port %CLIENT_PORT% ^(PID %CLIENT_PID%^). Skipping new frontend window.
) else (
  start "AI Mission Frontend" /D "%CD%" cmd /k "npm run dev:client"
)

if "%OPEN_BROWSER%"=="1" (
  ping -n 5 127.0.0.1 >nul
  start "" "http://localhost:%CLIENT_PORT%"
)

echo.
echo Startup command finished.
echo.
echo If the page does not open automatically, visit:
echo   http://localhost:%CLIENT_PORT%
echo.
echo Close the service windows to stop the demo.

endlocal
