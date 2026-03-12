$ErrorActionPreference = "Stop"
Set-Location -Path $PSScriptRoot

Write-Host "[AI 星舰馆长挑战站] 正在准备启动..." -ForegroundColor Cyan

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host "未检测到 Node.js，请先安装 Node.js 22+ 后再启动。" -ForegroundColor Red
  exit 1
}

if (-not (Test-Path "node_modules")) {
  Write-Host "首次启动，正在安装依赖..." -ForegroundColor Yellow
  npm install

  if ($LASTEXITCODE -ne 0) {
    Write-Host "依赖安装失败，请检查网络或 npm 配置。" -ForegroundColor Red
    exit $LASTEXITCODE
  }
}

if (-not (Test-Path ".env") -and (Test-Path ".env.example")) {
  Copy-Item ".env.example" ".env"
  Write-Host "已根据 .env.example 创建 .env" -ForegroundColor Green
  Write-Host "如需接入真实 AI，请编辑 .env 并填写 OPENAI_API_KEY" -ForegroundColor Yellow
}

Write-Host "正在启动前端与 AI 代理服务..." -ForegroundColor Cyan
npm run dev
