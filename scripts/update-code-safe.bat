@echo off
setlocal

git rev-parse --is-inside-work-tree >nul 2>&1
if errorlevel 1 (
  echo [ERROR] 当前目录不是 Git 仓库。
  exit /b 1
)

for /f %%i in ('git status --porcelain ^| find /c /v ""') do set CHANGES=%%i
if not "%CHANGES%"=="0" (
  echo [ERROR] 检测到未提交改动，已阻止 git pull。
  echo [HINT] 请先提交、stash 或放弃本地改动后再更新代码。
  exit /b 2
)

git pull --rebase
if errorlevel 1 (
  echo [ERROR] git pull 失败，请检查网络或远端冲突。
  exit /b 1
)

echo [OK] 代码已更新到最新。
exit /b 0

