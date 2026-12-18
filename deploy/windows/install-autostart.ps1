#Requires -RunAsAdministrator
# One-time: makes Mayur start by itself every time this computer boots, and restart if it stops.
# Run from an Administrator PowerShell:  .\deploy\windows\install-autostart.ps1
$script = Join-Path $PSScriptRoot "start-mayur.ps1"
$action    = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$script`""
$trigger   = New-ScheduledTaskTrigger -AtStartup
$settings  = New-ScheduledTaskSettingsSet -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) `
             -ExecutionTimeLimit ([TimeSpan]::Zero) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable
$principal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest
Register-ScheduledTask -TaskName "Mayur CRM" -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Force | Out-Null
Write-Host "Done. 'Mayur CRM' will start at every boot. Start it now with:  Start-ScheduledTask -TaskName 'Mayur CRM'"
Write-Host "Reminder: set Windows power settings to never sleep, or the shop server will go offline."
