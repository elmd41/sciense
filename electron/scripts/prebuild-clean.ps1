$ErrorActionPreference = "Continue"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$projectRoot = Split-Path -Parent (Split-Path -Parent $scriptDir)

Write-Host "[prebuild] project root: $projectRoot"

$packagingWorkers = Get-CimInstance Win32_Process | Where-Object {
  $_.Name -eq "node.exe" -and
  $_.CommandLine -match "electron-(packager|builder)" -and
  $_.CommandLine -match [regex]::Escape($projectRoot)
}

foreach ($process in $packagingWorkers) {
  Write-Host "[prebuild] stopping stale process $($process.ProcessId)"
  Stop-Process -Id $process.ProcessId -Force -ErrorAction SilentlyContinue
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
  if (Test-Path -LiteralPath $target) {
    Write-Host "[prebuild] removing $target"
    Remove-Item -LiteralPath $target -Recurse -Force -ErrorAction SilentlyContinue
  }
}

$releaseElectronDir = Join-Path $projectRoot "release-electron"
if (Test-Path -LiteralPath $releaseElectronDir) {
  Get-ChildItem -LiteralPath $releaseElectronDir -File -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -like "Sciense*.exe" -or $_.Name -like "Sciense*.exe.blockmap" } |
    ForEach-Object {
      Write-Host "[prebuild] removing $($_.FullName)"
      Remove-Item -LiteralPath $_.FullName -Force -ErrorAction SilentlyContinue
    }
}
