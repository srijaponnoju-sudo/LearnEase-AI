# Stop LearnEase AI local processes listening on ports 8000 (backend) and 5173 (frontend)
$ErrorActionPreference = "SilentlyContinue"

foreach ($port in @(8000, 5173)) {
    $connections = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
    if (-not $connections) {
        Write-Host "No active listener on port $port."
        continue
    }
    $pids = $connections | Select-Object -ExpandProperty OwningProcess -Unique
    foreach ($procId in $pids) {
        if ($procId -gt 0) {
            $proc = Get-Process -Id $procId -ErrorAction SilentlyContinue
            cmd /c "taskkill /F /T /PID $procId" >$null 2>&1
            Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
            Write-Host "Stopped process '$($proc.ProcessName)' (PID $procId) on port $port." -ForegroundColor Yellow
        }
    }
}
