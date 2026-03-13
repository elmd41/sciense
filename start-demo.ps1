param(
  [switch]$Check,
  [switch]$NoBrowser
)

$ErrorActionPreference = "Stop"
$clientPort = 6500
$serverPort = 8787

Set-Location -Path $PSScriptRoot

Write-Host "[AI Mission Demo] Preparing startup..." -ForegroundColor Cyan

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host "Node.js was not found. Install Node.js 22+ first." -ForegroundColor Red
  exit 1
}

if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
  Write-Host "npm was not found. Reinstall Node.js and try again." -ForegroundColor Red
  exit 1
}

if (-not (Get-Command python -ErrorAction SilentlyContinue)) {
  Write-Host "Python was not found. Install Python 3.11+ first." -ForegroundColor Red
  exit 1
}

if (-not (Test-Path "node_modules")) {
  Write-Host "Installing dependencies..." -ForegroundColor Yellow
  npm install

  if ($LASTEXITCODE -ne 0) {
    Write-Host "Dependency install failed." -ForegroundColor Red
    exit $LASTEXITCODE
  }
}

if (-not (Test-Path ".env") -and (Test-Path ".env.example")) {
  Copy-Item ".env.example" ".env"
  Write-Host "Created .env from .env.example" -ForegroundColor Green
  Write-Host "Add AI_API_KEY to .env if you want live AI responses." -ForegroundColor Yellow
}

python -c "import fastapi, uvicorn, openai, dotenv" 2>$null
if ($LASTEXITCODE -ne 0 -and (Test-Path "requirements.txt")) {
  Write-Host "Installing Python backend dependencies..." -ForegroundColor Yellow
  python -m pip install -r requirements.txt

  if ($LASTEXITCODE -ne 0) {
    Write-Host "Python dependency install failed." -ForegroundColor Red
    exit $LASTEXITCODE
  }
}

if ($Check) {
  if (-not (Test-Path "backend_py/main.py")) {
    Write-Host "Missing backend_py/main.py" -ForegroundColor Red
    exit 1
  }

  if (-not (Test-Path "vite.config.ts")) {
    Write-Host "Missing vite.config.ts" -ForegroundColor Red
    exit 1
  }

  Write-Host "Startup check passed." -ForegroundColor Green
  exit 0
}

$cwd = (Get-Location).Path

Write-Host "Starting client and AI backend..." -ForegroundColor Cyan
Write-Host "Frontend: http://localhost:$clientPort" -ForegroundColor Green
Write-Host "Backend : http://localhost:$serverPort" -ForegroundColor Green

Start-Process -FilePath "cmd.exe" -WorkingDirectory $cwd -ArgumentList "/k", "title AI Mission Backend && python -m uvicorn backend_py.main:app --reload --host 127.0.0.1 --port $serverPort" | Out-Null
Start-Process -FilePath "cmd.exe" -WorkingDirectory $cwd -ArgumentList "/k", "title AI Mission Frontend && npm run dev:client" | Out-Null

if (-not $NoBrowser) {
  Start-Sleep -Seconds 4
  Start-Process "http://localhost:$clientPort" | Out-Null
}

Write-Host ""
Write-Host "Two windows have been opened:" -ForegroundColor Cyan
Write-Host "  - AI Mission Backend"
Write-Host "  - AI Mission Frontend"
Write-Host ""
Write-Host "Close those windows to stop the demo." -ForegroundColor Yellow
