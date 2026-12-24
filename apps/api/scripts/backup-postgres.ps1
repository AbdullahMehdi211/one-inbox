param(
  [string]$DatabaseUrl = $env:DATABASE_URL,
  [string]$BackupDirectory = $(if ($env:BACKUP_DIRECTORY) { $env:BACKUP_DIRECTORY } else { Join-Path $PSScriptRoot '..\..\..\backups' })
)
$ErrorActionPreference = 'Stop'
if ([string]::IsNullOrWhiteSpace($DatabaseUrl)) {
  $apiEnv = Join-Path $PSScriptRoot '..\.env'
  if (Test-Path -LiteralPath $apiEnv -PathType Leaf) {
    $line = Get-Content -LiteralPath $apiEnv | Where-Object { $_ -match '^\uFEFF?DATABASE_URL=' } | Select-Object -First 1
    if ($line) { $DatabaseUrl = [regex]::Replace($line, '^\uFEFF?DATABASE_URL=', '').Trim('"') }
  }
}
if ([string]::IsNullOrWhiteSpace($DatabaseUrl)) { throw 'Set DATABASE_URL in the process environment or apps/api/.env.' }
try { $uri = [Uri]$DatabaseUrl } catch { throw 'DATABASE_URL is not a valid PostgreSQL URL.' }
if ($uri.Scheme -notin @('postgres', 'postgresql')) { throw 'DATABASE_URL must use the PostgreSQL scheme.' }
$pgDump = Get-Command pg_dump -ErrorAction SilentlyContinue
if (-not $pgDump) { throw 'pg_dump was not found. Install PostgreSQL client tools and add them to PATH.' }
$database = [Uri]::UnescapeDataString($uri.AbsolutePath.TrimStart('/').Split('?')[0])
$userInfo = $uri.UserInfo.Split(':', 2)
if ($userInfo.Count -ne 2 -or -not $database) { throw 'DATABASE_URL must include a user, password, host, and database.' }
New-Item -ItemType Directory -Force -Path $BackupDirectory | Out-Null
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$suffix = [guid]::NewGuid().ToString('N').Substring(0, 8)
$target = Join-Path (Resolve-Path $BackupDirectory) "oneinbox-$stamp-$suffix.dump"
$env:PGPASSWORD = [Uri]::UnescapeDataString($userInfo[1])
try {
  & $pgDump.Source --format=custom --no-owner --no-acl --host $uri.Host --port $(if ($uri.IsDefaultPort) { 5432 } else { $uri.Port }) --username ([Uri]::UnescapeDataString($userInfo[0])) --dbname $database --file $target
  if ($LASTEXITCODE -ne 0) { Remove-Item -LiteralPath $target -Force -ErrorAction SilentlyContinue; throw "pg_dump failed with exit code $LASTEXITCODE." }
} finally { Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue }
$verify = Get-Command pg_restore -ErrorAction SilentlyContinue
if (-not $verify) { throw "Backup created at $target but pg_restore is unavailable for verification." }
& $verify.Source --list $target *> $null
if ($LASTEXITCODE -ne 0) { throw "Backup verification failed for $target." }
Write-Output "Verified database backup: $target"
