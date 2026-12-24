param(
  [Parameter(Mandatory = $true)][string]$BackupFile,
  [string]$TargetDatabaseName = 'oneinbox_restore_test',
  [string]$TargetDatabaseUrl = $env:RESTORE_DATABASE_URL
)
$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath $BackupFile -PathType Leaf)) { throw 'Backup file does not exist.' }
if ($TargetDatabaseName -notmatch '^oneinbox_restore_[a-z0-9_]{1,48}$') { throw 'TargetDatabaseName must use the oneinbox_restore_ disposable database prefix.' }
if ([string]::IsNullOrWhiteSpace($TargetDatabaseUrl)) {
  $apiEnv = Join-Path $PSScriptRoot '..\.env'
  if (Test-Path -LiteralPath $apiEnv -PathType Leaf) {
    $line = Get-Content -LiteralPath $apiEnv | Where-Object { $_ -match '^\uFEFF?DATABASE_URL=' } | Select-Object -First 1
    if ($line) { $TargetDatabaseUrl = [regex]::Replace($line, '^\uFEFF?DATABASE_URL=', '').Trim('"') }
  }
  if ($TargetDatabaseUrl -notmatch '^(postgres(?:ql)?://[^@]+@[^/]+/)[^?]+(\?.*)?$') { throw 'Set a valid PostgreSQL DATABASE_URL in apps/api/.env or RESTORE_DATABASE_URL.' }
  $TargetDatabaseUrl = [regex]::Replace($TargetDatabaseUrl, '^(postgres(?:ql)?://[^@]+@[^/]+/)[^?]+(\?.*)?$', ('$1' + $TargetDatabaseName + '$2'))
}
try { $uri = [Uri]$TargetDatabaseUrl } catch { throw 'Target database URL is invalid.' }
if ($uri.Scheme -notin @('postgres', 'postgresql')) { throw 'Target must be a PostgreSQL URL.' }
$database = [Uri]::UnescapeDataString($uri.AbsolutePath.TrimStart('/').Split('?')[0])
if ($database -cne $TargetDatabaseName -or $database -ceq 'oneinbox') { throw 'Restore target must match the explicit disposable restore database name.' }
Write-Warning "Restore may replace objects and data in database '$database' on host '$($uri.Host)'. No database will be dropped. Use a separate empty test database for a trial restore."
$confirmation = Read-Host "Type RESTORE $database to continue"
if ($confirmation -cne "RESTORE $database") { throw 'Restore cancelled.' }
$pgRestore = Get-Command pg_restore -ErrorAction SilentlyContinue
if (-not $pgRestore) { throw 'pg_restore was not found. Install PostgreSQL client tools and add them to PATH.' }
$parts = $uri.UserInfo.Split(':', 2)
if ($parts.Count -ne 2 -or -not $database) { throw 'Target URL must include a user, password, host, and database.' }
$env:PGPASSWORD = [Uri]::UnescapeDataString($parts[1])
try {
  & $pgRestore.Source --exit-on-error --no-owner --no-acl --clean --if-exists --host $uri.Host --port $(if ($uri.IsDefaultPort) { 5432 } else { $uri.Port }) --username ([Uri]::UnescapeDataString($parts[0])) --dbname $database (Resolve-Path $BackupFile).Path
  if ($LASTEXITCODE -ne 0) { throw "pg_restore failed with exit code $LASTEXITCODE." }
} finally { Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue }
Write-Output "Restore completed into database '$database'."
