<#
.SYNOPSIS
  Package, sign-and-release, and publish an update for the Daily Drop Firefox extension.

.DESCRIPTION
  1. Bumps the version in Firefox/manifest.json.
  2. Builds a zip with manifest.json at its root (AMO upload format).
  3. Pauses for you to upload that zip to AMO (Manage Status & Versions -> Upload New Version),
     get it signed, and download the signed .xpi.
  4. Creates a GitHub release with the signed .xpi as an asset.
  5. Updates Firefox/updates.json with the new version + download link.
  6. Commits and pushes.

.PARAMETER Version
  New version string, e.g. "3.1". Must be higher than the current manifest version.

.PARAMETER Notes
  Release notes (used for both the GitHub release and as a prompt default). Optional.

.EXAMPLE
  ./release.ps1 -Version 3.1 -Notes "Fix clipboard copy on Reader View pages"
#>

param(
  [Parameter(Mandatory = $true)][string]$Version,
  [string]$Notes = "",
  [string]$RepoDir = "C:\Users\Bradly Booth\Documents\Daily Drop",
  [string]$RepoSlug = "bbooth-captech/daily-drop"
)

$ErrorActionPreference = "Stop"

$firefoxDir   = Join-Path $RepoDir "Firefox"
$manifestPath = Join-Path $firefoxDir "manifest.json"
$updatesPath  = Join-Path $firefoxDir "updates.json"
$zipPath      = Join-Path $RepoDir "daily-drop-$Version.zip"

if (-not (Test-Path $manifestPath)) {
  throw "Can't find $manifestPath"
}

# ── 1. Bump version in manifest.json ─────────────────────────────────────────

$manifestRaw = Get-Content $manifestPath -Raw
if ($manifestRaw -notmatch '"version":\s*"[^"]+"') {
  throw "Couldn't find a top-level `"version`" field in manifest.json"
}
$currentVersion = [regex]::Match($manifestRaw, '"version":\s*"([^"]+)"').Groups[1].Value
Write-Host "Current version: $currentVersion -> New version: $Version"

$manifestRaw = $manifestRaw -replace '"version":\s*"[^"]+"', "`"version`": `"$Version`""
Set-Content -Path $manifestPath -Value $manifestRaw -NoNewline

# ── 2. Build the zip (manifest.json at root, updates.json excluded) ─────────

if (Test-Path $zipPath) { Remove-Item $zipPath -Force }
$items = Get-ChildItem -Path $firefoxDir -Exclude "updates.json" | Select-Object -ExpandProperty FullName
Compress-Archive -Path $items -DestinationPath $zipPath
Write-Host "Built $zipPath"

# ── 3. Pause for manual AMO upload + signing ─────────────────────────────────

Write-Host ""
Write-Host "Now: go to https://addons.mozilla.org/developers/addon/daily_drop/versions/submit/"
Write-Host "  (or My Add-ons -> Daily_Drop -> Manage Status & Versions -> Upload New Version)"
Write-Host "Upload: $zipPath"
Write-Host "Choose 'On your own' distribution, same as before. Wait for it to validate and sign."
Write-Host "Then download the signed .xpi from that version's page."
Write-Host ""

$signedXpi = Read-Host "Full path to the downloaded, signed .xpi file"
$signedXpi = $signedXpi.Trim('"')
if (-not (Test-Path $signedXpi)) {
  throw "File not found: $signedXpi"
}

if (-not $Notes) {
  $Notes = Read-Host "Release notes for v$Version"
}

# ── 4. Create the GitHub release with the signed .xpi as an asset ──────────

$assetName = "daily-drop.xpi"
$releaseAssetPath = Join-Path (Split-Path $signedXpi) $assetName
Copy-Item $signedXpi $releaseAssetPath -Force

Push-Location $RepoDir
try {
  gh release create "v$Version" $releaseAssetPath --repo $RepoSlug --title "v$Version" --notes "$Notes"
}
finally {
  Pop-Location
}

$updateLink = "https://github.com/$RepoSlug/releases/download/v$Version/$assetName"
Write-Host "Release asset URL: $updateLink"

# ── 5. Update Firefox/updates.json ───────────────────────────────────────────

$updatesJson = Get-Content $updatesPath -Raw | ConvertFrom-Json
$addonId = "daily-drop@capitoltechsolutions.com"

$newEntry = [PSCustomObject]@{
  version     = $Version
  update_link = $updateLink
}

$existing = $updatesJson.addons.$addonId.updates
$updatesJson.addons.$addonId.updates = @($existing) + @($newEntry)

$updatesJson | ConvertTo-Json -Depth 10 | Set-Content -Path $updatesPath

Write-Host "Updated $updatesPath"

# ── 6. Commit and push ───────────────────────────────────────────────────────

Push-Location $RepoDir
try {
  git add $manifestPath $updatesPath
  git commit -m "Release v$Version`n`n$Notes"
  git push
}
finally {
  Pop-Location
}

Write-Host ""
Write-Host "Done. v$Version is released and updates.json points installed copies at it."
