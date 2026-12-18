# Starts Mayur in production mode and keeps it running.
# Task Scheduler runs this at boot (see install-autostart.ps1); you can also run it by hand.
$ErrorActionPreference = "Continue"
$root = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
Set-Location $root
New-Item -ItemType Directory -Force (Join-Path $root "logs") | Out-Null
$log = Join-Path $root "logs\mayur.log"
$port = if ($env:MAYUR_PORT) { $env:MAYUR_PORT } else { "3000" }

function Log($m) { "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')  $m" | Out-File -FilePath $log -Append -Encoding utf8 }

# 1. Wait (up to 3 minutes) for the database. PostgreSQL's Windows service can start a little after us.
$dbHost = "127.0.0.1"; $dbPort = 5432
$envFile = Join-Path $root ".env"
if (Test-Path $envFile) {
  $m = Select-String -Path $envFile -Pattern '^DATABASE_URL="?postgres(?:ql)?://[^@]+@([^:/]+):(\d+)/' | Select-Object -First 1
  if ($m) { $dbHost = $m.Matches[0].Groups[1].Value; $dbPort = [int]$m.Matches[0].Groups[2].Value }
}
$ready = $false
for ($i = 0; $i -lt 36 -and -not $ready; $i++) {
  try { $c = New-Object Net.Sockets.TcpClient; $c.Connect($dbHost, $dbPort); $c.Close(); $ready = $true }
  catch { Start-Sleep -Seconds 5 }
}
if (-not $ready) { Log "Database ${dbHost}:${dbPort} not reachable after 3 minutes. Starting anyway." }

# 2. Build once (and again after an update, when you delete the .next folder).
if (-not (Test-Path (Join-Path $root ".next\BUILD_ID"))) {
  Log "No production build found. Building (takes a few minutes)..."
  & npm run build 2>&1 | Out-File -FilePath $log -Append -Encoding utf8
}

# 3. Run, and start again 5 seconds after any crash.
while ($true) {
  Log "Starting Mayur on port $port"
  & npx next start -p $port 2>&1 | Out-File -FilePath $log -Append -Encoding utf8
  Log "Mayur stopped (exit $LASTEXITCODE). Restarting in 5 seconds."
  Start-Sleep -Seconds 5
}
