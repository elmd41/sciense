@echo off
REM Initialize Python 3.8 virtual environment for Win7 packaging
setlocal enabledelayedexpansion

set "ROOT=%~dp0.."
for %%I in ("%ROOT%") do set "ROOT=%%~fI"
set "VENV_DIR=%ROOT%\.venv-py38"
set "PYTHON_EXE=%VENV_DIR%\Scripts\python.exe"

where py >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Python Launcher py.exe not found.
  echo [HINT] Install Python 3.8.x 64-bit and ensure py.exe is available.
  exit /b 1
)

py -3.8 -c "import sys; print(sys.version)" >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Python 3.8 runtime not found.
  echo [HINT] Install Python 3.8.x 64-bit first.
  exit /b 1
)

if not exist "%PYTHON_EXE%" (
  echo [setup-py38] Creating virtual environment: %VENV_DIR%
  py -3.8 -m venv "%VENV_DIR%"
  if errorlevel 1 (
    echo [ERROR] Failed to create .venv-py38
    exit /b 1
  )
)

echo [setup-py38] Upgrading pip toolchain (using tsinghua mirror)...
"%PYTHON_EXE%" -m pip install --upgrade pip setuptools wheel -i https://pypi.tuna.tsinghua.edu.cn/simple --trusted-host pypi.tuna.tsinghua.edu.cn
if errorlevel 1 (
  echo [ERROR] Failed to upgrade pip/setuptools/wheel
  exit /b 1
)

echo [setup-py38] Installing requirements.txt (using tsinghua mirror)...
"%PYTHON_EXE%" -m pip install -r "%ROOT%\requirements.txt" -i https://pypi.tuna.tsinghua.edu.cn/simple --trusted-host pypi.tuna.tsinghua.edu.cn
if errorlevel 1 (
  echo [ERROR] Failed to install Python dependencies
  exit /b 1
)

echo [setup-py38] Ready. Python executable: %PYTHON_EXE%
exit /b 0
