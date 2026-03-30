@echo off
REM Build backend exe using .venv-py38 for Win7 target consistency
setlocal enabledelayedexpansion

set "ROOT=%~dp0.."
for %%I in ("%ROOT%") do set "ROOT=%%~fI"
set "PYTHON_EXE=%ROOT%\.venv-py38\Scripts\python.exe"

if not exist "%PYTHON_EXE%" (
  echo [ERROR] %PYTHON_EXE% not found.
  echo [HINT] Run scripts\setup-py38.bat first.
  exit /b 1
)

pushd "%ROOT%\deploy"
"%PYTHON_EXE%" -m PyInstaller backend.spec --clean
if errorlevel 1 (
  echo [ERROR] PyInstaller build failed.
  popd
  exit /b 1
)
popd

if not exist "%ROOT%\dist\backend" mkdir "%ROOT%\dist\backend"
copy /Y "%ROOT%\deploy\dist\sciense-server.exe" "%ROOT%\dist\backend\sciense-server.exe" >nul
if errorlevel 1 (
  echo [ERROR] Failed to copy backend executable into dist\backend.
  exit /b 1
)

echo [build-backend-py38] Done: dist\backend\sciense-server.exe
exit /b 0
