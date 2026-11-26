$ErrorActionPreference = "Stop"

Write-Host "[ANIMAL BYTE AI] Building Website + Backend + Windows EXE Installer..."
$BundleRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
$RepoRoot = Split-Path $BundleRoot -Parent

if (Test-Path (Join-Path $RepoRoot "package.json")) {
  Push-Location $RepoRoot
  npm install
  npm run build
  New-Item -ItemType Directory -Force -Path (Join-Path $BundleRoot "website/dist") | Out-Null
  Copy-Item -Recurse -Force "dist/*" (Join-Path $BundleRoot "website/dist/")
  Copy-Item -Force "dist/server.js" (Join-Path $BundleRoot "backend/server.js")
  Copy-Item -Force "dist/server.js" (Join-Path $BundleRoot "backend/server.mjs")
  Pop-Location
}

Push-Location (Join-Path $BundleRoot "windows")
npm install
npm run build:win
Pop-Location

Write-Host "[ANIMAL BYTE AI] Windows NSIS Installer generated in ANIMAL_BYTE_AI/windows/release/"
