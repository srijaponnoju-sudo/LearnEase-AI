param(
    [Parameter(Mandatory=$true)]
    [string]$BackupFile
)

$ErrorActionPreference = "Stop"
if (!(Test-Path $BackupFile)) {
    throw "Backup file not found: $BackupFile"
}

$dbPath = "backend\learnease.db"
$pythonExe = "backend\.venv\Scripts\python.exe"

if ($BackupFile.EndsWith(".sql")) {
    if (-not $env:DATABASE_URL) {
        throw "Set DATABASE_URL before restoring a PostgreSQL .sql backup."
    }
    Write-Host "Restoring PostgreSQL backup from $BackupFile..."
    psql $env:DATABASE_URL -f $BackupFile
} else {
    Write-Host "Restoring SQLite backup from $BackupFile to $dbPath..."
    & $pythonExe -c "import sqlite3; src=sqlite3.connect(r'$BackupFile'); dst=sqlite3.connect(r'$dbPath'); src.backup(dst); dst.close(); src.close()"
}
Write-Host "Restore completed successfully."
