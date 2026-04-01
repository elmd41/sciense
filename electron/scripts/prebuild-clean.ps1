$ErrorActionPreference = "Continue"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$projectRoot = Split-Path -Parent (Split-Path -Parent $scriptDir)

Write-Host "[prebuild] project root: $projectRoot"
Write-Host "[prebuild] stopping stale processes..."

Get-Process -Name "Sciense", "electron", "sciense-server" -ErrorAction SilentlyContinue |
  Stop-Process -Force -ErrorAction SilentlyContinue

Start-Sleep -Seconds 2

function Remove-PathSafely {
  param([string]$TargetPath)

  if (-not (Test-Path -LiteralPath $TargetPath)) {
    return
  }

  Write-Host "[prebuild] removing $TargetPath"
  try {
    Remove-Item -LiteralPath $TargetPath -Recurse -Force -ErrorAction Stop
  }
  catch {
    Write-Host "[prebuild] warning: cannot remove $TargetPath, continue build" -ForegroundColor Yellow
  }
}

$staleOutputs = @(
  (Join-Path $projectRoot "release-electron\win-unpacked"),
  (Join-Path $projectRoot "release-electron\Sciense"),
  (Join-Path $projectRoot "release-electron\builder-effective-config.yaml"),
  (Join-Path $projectRoot "release-electron\builder-debug.yml"),
  (Join-Path $projectRoot "release\win-unpacked"),
  (Join-Path $projectRoot "release\Sciense"),
  (Join-Path $projectRoot "release\builder-effective-config.yaml"),
  (Join-Path $projectRoot "release\builder-debug.yml")
)

foreach ($target in $staleOutputs) {
  Remove-PathSafely -TargetPath $target
}

function Sync-BundledEnv {
  $sourceEnvPath = Join-Path $projectRoot ".env"
  $targetEnvPath = Join-Path $projectRoot "electron\assets\bundled.env"

  if (Test-Path -LiteralPath $sourceEnvPath) {
    Copy-Item -LiteralPath $sourceEnvPath -Destination $targetEnvPath -Force
    Write-Host "[prebuild] embedded env copied to $targetEnvPath"
    return
  }

  if (Test-Path -LiteralPath $targetEnvPath) {
    Remove-Item -LiteralPath $targetEnvPath -Force -ErrorAction SilentlyContinue
  }
  Write-Host "[prebuild] project .env not found, skip embedded env"
}

function Sync-SeedData {
  $seedRoot = Join-Path $projectRoot "electron\seed-data"
  $sourceDbPath = Join-Path $projectRoot "backend_py\data\science_museum.sqlite3"
  $targetDbPath = Join-Path $seedRoot "science_museum.sqlite3"
  $sourceTtsDir = Join-Path $projectRoot "output\tts-cache"
  $targetTtsDir = Join-Path $seedRoot "tts-cache"

  New-Item -ItemType Directory -Path $seedRoot -Force | Out-Null

  if (Test-Path -LiteralPath $sourceDbPath) {
    Copy-Item -LiteralPath $sourceDbPath -Destination $targetDbPath -Force
    Write-Host "[prebuild] seed DB copied to $targetDbPath"
  }
  else {
    if (Test-Path -LiteralPath $targetDbPath) {
      Remove-Item -LiteralPath $targetDbPath -Force -ErrorAction SilentlyContinue
    }
    Write-Host "[prebuild] warning: source DB not found, skip seed DB copy" -ForegroundColor Yellow
  }

  if (Test-Path -LiteralPath $targetTtsDir) {
    Remove-Item -LiteralPath $targetTtsDir -Recurse -Force -ErrorAction SilentlyContinue
  }
  New-Item -ItemType Directory -Path $targetTtsDir -Force | Out-Null

  if (Test-Path -LiteralPath $sourceTtsDir) {
    Copy-Item -Path (Join-Path $sourceTtsDir "*") -Destination $targetTtsDir -Recurse -Force -ErrorAction SilentlyContinue
    $ttsCount = (Get-ChildItem -LiteralPath $targetTtsDir -File -ErrorAction SilentlyContinue | Measure-Object).Count
    Write-Host "[prebuild] seed TTS cache copied: $ttsCount files"
  }
  else {
    Write-Host "[prebuild] source TTS cache not found, seed cache remains empty"
  }
}

Sync-BundledEnv
Sync-SeedData

Write-Host "[prebuild] cleanup complete"
