@echo off
setlocal

git rev-parse --is-inside-work-tree >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Not a git repository.
  exit /b 1
)

for /f %%i in ('git status --porcelain ^| find /c /v ""') do set CHANGES=%%i
if not "%CHANGES%"=="0" (
  echo [ERROR] Uncommitted changes detected. git pull blocked.
  echo [HINT] Please commit, stash or discard local changes first.
  exit /b 2
)

git pull --rebase
if errorlevel 1 (
  echo [ERROR] git pull failed. Check network or remote conflicts.
  exit /b 1
)

echo [OK] Code updated to latest.
exit /b 0
