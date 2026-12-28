param(
    [string]$BackupDir = "backups",
    [int]$KeepLast = 10
)

$ErrorActionPreference = "Stop"
if (!(Test-Path $BackupDir)) {
    New-Item -ItemType Directory -Path $BackupDir | Out-Null
}

$stamp = Get-Date -Format "yyyyMMdd_HHmmss"
$dbPath = "backend\learnease.db"
$pythonExe = "backend\.venv\Scripts\python.exe"

if ($env:DATABASE_URL -and $env:DATABASE_URL.StartsWith("postgresql")) {
    $outFile = Join-Path $BackupDir "learnease_pg_$stamp.sql"
    Write-Host "Backing up PostgreSQL database to $outFile..."
    pg_dump $env:DATABASE_URL > $outFile
} elseif (Test-Path $dbPath) {
    $outFile = Join-Path $BackupDir "learnease_sqlite_$stamp.db"
    Write-Host "Creating consistent online SQLite backup at $outFile..."
    & $pythonExe -c "import sqlite3; src=sqlite3.connect(r'$dbPath'); dst=sqlite3.connect(r'$outFile'); src.backup(dst); dst.close(); src.close()"
} else {
    Write-Warning "No local SQLite database found at $dbPath and DATABASE_URL is not PostgreSQL."
    exit 0
}

# Prune older backups beyond $KeepLast
Get-ChildItem -Path $BackupDir -File | Sort-Object LastWriteTime -Descending | Select-Object -Skip $KeepLast | Remove-Item -Force
Write-Host "Backup completed successfully."
