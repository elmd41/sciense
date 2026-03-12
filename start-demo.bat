@echo off
setlocal EnableExtensions

cd /d "%~dp0"

set "CHECK_ONLY=0"
set "OPEN_BROWSER=1"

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

if "%CHECK_ONLY%"=="1" (
  echo Startup check passed.
  exit /b 0
)

echo Starting client and AI proxy...
echo Frontend: http://localhost:6500
echo Backend : http://localhost:8787

if "%OPEN_BROWSER%"=="1" (
  start "" cmd /c "ping -n 4 127.0.0.1 >nul && start \"\" http://localhost:6500"
)

call npm run dev
set "EXIT_CODE=%ERRORLEVEL%"

if not "%EXIT_CODE%"=="0" (
  echo Startup failed. Review the error output above.
  pause
  exit /b %EXIT_CODE%
)

endlocal
