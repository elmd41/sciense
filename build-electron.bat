@echo off
REM Electron one-click build script
REM Flow: Node deps -> Python 3.8 venv -> frontend -> backend -> Electron
setlocal enabledelayedexpansion

echo ========================================
echo   Sciense Electron App Builder (Py3.8)
echo ========================================
echo.

REM Check Node.js
where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js not found. Please install Node.js first.
    pause
    exit /b 1
)

REM Check py launcher and Python 3.8
where py >nul 2>&1
if errorlevel 1 (
    echo [ERROR] py.exe not found.
    echo [HINT] Install Python 3.8.x 64-bit with Python Launcher.
    pause
    exit /b 1
)

py -3.8 -c "import sys; print(sys.version)" >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python 3.8 runtime not found.
    echo [HINT] Install Python 3.8.x 64-bit before packaging for Win7.
    pause
    exit /b 1
)

echo [1/5] Installing Node.js dependencies...
call npm install
if errorlevel 1 (
    echo [ERROR] Failed to install Node.js dependencies.
    pause
    exit /b 1
)

echo.
echo [2/5] Preparing Python 3.8 virtual environment...
call npm run py38:setup
if errorlevel 1 (
    echo [ERROR] Failed to prepare Python 3.8 environment.
    pause
    exit /b 1
)

echo.
echo [3/5] Building frontend (Vite)...
call npm run build:client
if errorlevel 1 (
    echo [ERROR] Failed to build frontend.
    pause
    exit /b 1
)

echo.
echo [4/5] Building backend (PyInstaller via .venv-py38)...
call npm run build:backend
if errorlevel 1 (
    echo [ERROR] Failed to build backend.
    pause
    exit /b 1
)

echo.
echo [5/5] Building Electron app...
call npm run electron:build
if errorlevel 1 (
    echo [ERROR] Failed to build Electron app.
    pause
    exit /b 1
)

echo.
echo ========================================
echo   Build Complete!
echo ========================================
echo.
echo Output: release-electron\Sciense-1.0.0-Setup.exe
echo.
pause
