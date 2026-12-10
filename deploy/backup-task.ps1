#Requires -RunAsAdministrator
<#
  Registers a daily Task Scheduler job that runs the backup script as SYSTEM.

    .\deploy\backup-task.ps1 -Time 02:00

  Keep messages in this file ASCII-only: Windows PowerShell misreads UTF-8 files without a BOM.
#>
param(
  [string]$Time = '02:00',
  [string]$TaskName = 'PlastitecSegura - copia de seguridad',
  [string]$NodePath
)

$ErrorActionPreference = 'Stop'

$appDir = Split-Path -Parent $PSScriptRoot
if (-not $NodePath) { $NodePath = (Get-Command node.exe).Source }

# The task runs as SYSTEM, so its log lives in a folder only administrators can write to. In a folder
# writable by the service account, that account could redirect the log to any file on the server.
$logDir = Join-Path $env:ProgramData 'PlastitecSeguraBackup'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
# SIDs: S-1-5-18 = SYSTEM, S-1-5-32-544 = Administrators.
& icacls.exe $logDir '/setowner' '*S-1-5-32-544' | Out-Null
if ($LASTEXITCODE -ne 0) { throw "No se pudo asignar el propietario de $logDir" }
& icacls.exe $logDir '/inheritance:r' '/grant:r' '*S-1-5-18:(OI)(CI)F' '*S-1-5-32-544:(OI)(CI)F' | Out-Null
if ($LASTEXITCODE -ne 0) { throw "No se pudieron restringir los permisos de $logDir" }
$logFile = Join-Path $logDir 'backup.log'

# cmd.exe is used only to append the output to a log file.
$command = "/c `"`"$NodePath`" server\scripts\backup.js >> `"$logFile`" 2>&1`""
$action = New-ScheduledTaskAction -Execute 'cmd.exe' -Argument $command -WorkingDirectory $appDir
$trigger = New-ScheduledTaskTrigger -Daily -At $Time
$principal = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable

Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force | Out-Null
Write-Host "Tarea '$TaskName' registrada: ejecuta cada noche a las $Time. Registro: $logFile"
