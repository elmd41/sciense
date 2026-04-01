@echo off
REM Electron safe build script for Win7 packaging
REM Solves locked app.asar by building into a unique output directory each run.
setlocal EnableExtensions EnableDelayedExpansion
cd /d "%~dp0"

set "SKIP_INSTALL=0"
set "CHECK_ONLY=0"
set "USE_PAUSE=1"

:parse_args
if "%~1"=="" goto args_done
if /I "%~1"=="--skip-install" (
  set "SKIP_INSTALL=1"
  shift
  goto parse_args
)
if /I "%~1"=="--check" (
  set "CHECK_ONLY=1"
  shift
  goto parse_args
)
if /I "%~1"=="--no-pause" (
  set "USE_PAUSE=0"
  shift
  goto parse_args
)
echo [WARN] Unknown argument: %~1
shift
goto parse_args

:args_done
echo ========================================
echo   Sciense Electron Safe Builder (Py3.8)
echo ========================================
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js not found. Please install Node.js first.
  if "%USE_PAUSE%"=="1" pause
  exit /b 1
)

where py >nul 2>&1
if errorlevel 1 (
  echo [ERROR] py.exe not found.
  echo [HINT] Install Python 3.8.x 64-bit with Python Launcher.
  if "%USE_PAUSE%"=="1" pause
  exit /b 1
)

py -3.8 -c "import sys; print(sys.version)" >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Python 3.8 runtime not found.
  echo [HINT] Install Python 3.8.x 64-bit before packaging for Win7.
  if "%USE_PAUSE%"=="1" pause
  exit /b 1
)

echo [0/6] Stopping local packaged app processes...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$root=(Resolve-Path '.').Path; $names=@('Sciense.exe','sciense-server.exe','electron.exe');" ^
  "Get-CimInstance Win32_Process | Where-Object { $names -contains $_.Name -and $_.ExecutablePath -and $_.ExecutablePath.StartsWith($root,[System.StringComparison]::OrdinalIgnoreCase) } | ForEach-Object { try { Stop-Process -Id $_.ProcessId -Force -ErrorAction Stop; Write-Output ('[kill] ' + $_.ProcessId + ' ' + $_.Name) } catch {} }"

if "%CHECK_ONLY%"=="1" (
  echo [CHECK] Environment check passed.
  if "%USE_PAUSE%"=="1" pause
  exit /b 0
)

if "%SKIP_INSTALL%"=="0" (
  echo [1/6] Installing Node.js dependencies...
  call npm install
  if errorlevel 1 (
    echo [ERROR] Failed to install Node.js dependencies.
    if "%USE_PAUSE%"=="1" pause
    exit /b 1
  )
) else (
  echo [1/6] Skipping npm install.
)

echo.
echo [2/6] Preparing Python 3.8 virtual environment...
call npm run py38:setup
if errorlevel 1 (
  echo [ERROR] Failed to prepare Python 3.8 environment.
  if "%USE_PAUSE%"=="1" pause
  exit /b 1
)

echo.
echo [3/6] Building frontend (Vite)...
call npm run build:client
if errorlevel 1 (
  echo [ERROR] Failed to build frontend.
  if "%USE_PAUSE%"=="1" pause
  exit /b 1
)

echo.
echo [4/6] Building backend (PyInstaller via .venv-py38)...
call npm run build:backend
if errorlevel 1 (
  echo [ERROR] Failed to build backend.
  if "%USE_PAUSE%"=="1" pause
  exit /b 1
)

echo.
echo [5/6] Prebuild cleanup...
call npm run electron:prebuild
if errorlevel 1 (
  echo [ERROR] Prebuild cleanup failed.
  if "%USE_PAUSE%"=="1" pause
  exit /b 1
)

for /f %%i in ('powershell -NoProfile -Command "(Get-Date).ToString(\"yyyyMMdd-HHmmss\")"') do set "BUILD_STAMP=%%i"
set "OUT_DIR=release-electron\build-!BUILD_STAMP!"

echo.
echo [6/6] Building Electron app to "!OUT_DIR!"...
call cmd /d /s /c "set CSC_IDENTITY_AUTO_DISCOVERY=false&& npx electron-builder --config.directories.output=!OUT_DIR!"
if errorlevel 1 (
  echo [ERROR] Failed to build Electron app.
  if "%USE_PAUSE%"=="1" pause
  exit /b 1
)

set "SETUP_EXE="
for /f "delims=" %%f in ('dir /b /a:-d "!OUT_DIR!\*-Setup.exe" 2^>nul') do set "SETUP_EXE=%%f"
if not defined SETUP_EXE (
  echo [ERROR] Build finished but setup exe was not found in "!OUT_DIR!".
  if "%USE_PAUSE%"=="1" pause
  exit /b 1
)

if not exist "release-electron" mkdir "release-electron"
copy /Y "!OUT_DIR!\!SETUP_EXE!" "release-electron\!SETUP_EXE!" >nul

echo.
echo ========================================
echo   Build Complete!
echo ========================================
echo.
echo Latest setup: release-electron\!SETUP_EXE!
echo Full output : !OUT_DIR!
echo.
if "%USE_PAUSE%"=="1" pause
