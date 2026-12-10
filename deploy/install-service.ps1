#Requires -RunAsAdministrator
<#
  Installs the portal as a Windows service with NSSM (download NSSM separately) and restricts folder permissions.
  Run it from an elevated PowerShell, at the repository root, after creating the .env file:

    .\deploy\install-service.ps1 -NssmPath C:\Tools\nssm\nssm.exe

  Behind a corporate proxy, add: -HttpsProxy http://proxy.company.local:8080
  Keep messages in this file ASCII-only: Windows PowerShell misreads UTF-8 files without a BOM.
#>
param(
  [Parameter(Mandatory = $true)][string]$NssmPath,
  [string]$ServiceName = 'PlastitecSegura',
  [string]$NodePath,
  [string]$HttpsProxy
)

$ErrorActionPreference = 'Stop'

function Invoke-Tool([string]$Tool, [string[]]$Arguments) {
  & $Tool @Arguments | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "Error al ejecutar: $Tool $($Arguments -join ' ') (salida $LASTEXITCODE)" }
}

$appDir = Split-Path -Parent $PSScriptRoot
$envFile = Join-Path $appDir '.env'
if (-not (Test-Path $envFile)) { throw "No existe $envFile. Copia deploy\env.example como .env y revisa sus valores." }
if (-not (Test-Path $NssmPath)) { throw "NSSM no existe en $NssmPath." }
if (-not $NodePath) { $NodePath = (Get-Command node.exe).Source }
if (Get-Service -Name $ServiceName -ErrorAction SilentlyContinue) { throw "El servicio $ServiceName ya existe." }

# The .env file is the single source of truth for folders and port.
function Get-Setting([string]$Name, [string]$Default) {
  $line = Get-Content $envFile | Where-Object { $_ -match "^\s*$Name=" } | Select-Object -Last 1
  $value = if ($line) { ($line -split '=', 2)[1].Trim() } else { '' }
  if ($value) { $value } else { $Default }
}
function Resolve-AppPath([string]$Value) {
  if ([IO.Path]::IsPathRooted($Value)) { $Value } else { Join-Path $appDir $Value }
}

$dataDir = Resolve-AppPath (Get-Setting 'DATA_DIR' 'data')
$backupDir = Resolve-AppPath (Get-Setting 'BACKUP_DIR' (Join-Path $dataDir 'backups'))
$port = Get-Setting 'PORT' '3080'
$logDir = Join-Path $dataDir 'logs'

# The backup folder gets administrator-only permissions below, so it must be a folder of its own.
# The trailing separator keeps C:\Data from counting as a parent of C:\Data-old.
function Get-FolderKey([string]$Path) { [IO.Path]::GetFullPath($Path).TrimEnd('\') + '\' }
$backupKey = Get-FolderKey $backupDir
$isDriveRoot = $backupKey.TrimEnd('\') -eq [IO.Path]::GetPathRoot($backupKey).TrimEnd('\')
$coversNeeded = @($dataDir, $appDir) | Where-Object { (Get-FolderKey $_).StartsWith($backupKey, [StringComparison]::OrdinalIgnoreCase) }
if ($isDriveRoot -or $coversNeeded) {
  throw "BACKUP_DIR debe ser una carpeta propia: no puede ser la raiz de un disco, ni DATA_DIR, ni contener los datos o el repositorio. Valor: $backupDir"
}

New-Item -ItemType Directory -Force -Path $dataDir, $backupDir, $logDir | Out-Null

Invoke-Tool $NssmPath @('install', $ServiceName, $NodePath, 'server\src\server.js')
Invoke-Tool $NssmPath @('set', $ServiceName, 'AppDirectory', $appDir)
Invoke-Tool $NssmPath @('set', $ServiceName, 'DisplayName', 'Plastitec Segura')
Invoke-Tool $NssmPath @('set', $ServiceName, 'Start', 'SERVICE_AUTO_START')
Invoke-Tool $NssmPath @('set', $ServiceName, 'AppStdout', (Join-Path $logDir 'service.log'))
Invoke-Tool $NssmPath @('set', $ServiceName, 'AppStderr', (Join-Path $logDir 'service.log'))
Invoke-Tool $NssmPath @('set', $ServiceName, 'AppRotateFiles', '1')
Invoke-Tool $NssmPath @('set', $ServiceName, 'AppRotateOnline', '1')
Invoke-Tool $NssmPath @('set', $ServiceName, 'AppRotateBytes', '10485760')
if ($HttpsProxy) {
  Invoke-Tool $NssmPath @('set', $ServiceName, 'AppEnvironmentExtra', 'NODE_USE_ENV_PROXY=1', "HTTPS_PROXY=$HttpsProxy", 'NO_PROXY=localhost,127.0.0.1')
}

# Low-privilege virtual account instead of LocalSystem.
$account = "NT SERVICE\$ServiceName"
Invoke-Tool 'sc.exe' @('config', $ServiceName, 'obj=', $account)

# SIDs: S-1-5-18 = SYSTEM, S-1-5-32-544 = Administrators (valid in any Windows language).
$admins = @('*S-1-5-18:(OI)(CI)F', '*S-1-5-32-544:(OI)(CI)F')
# Code: read-only for the service. Nobody else may change files that a SYSTEM task executes.
Invoke-Tool 'icacls.exe' (@($appDir, '/inheritance:r', '/grant:r') + $admins + "${account}:(OI)(CI)RX")
# Data: database (password hashes), uploads and logs.
Invoke-Tool 'icacls.exe' (@($dataDir, '/inheritance:r', '/grant:r') + $admins + "${account}:(OI)(CI)M")
# Backups: administrators only, also when nested in DATA_DIR, so the service cannot alter or delete them.
# This must run after the data folder rule. The backup task runs as SYSTEM and keeps write access.
Invoke-Tool 'icacls.exe' (@($backupDir, '/inheritance:r', '/grant:r') + $admins)

Start-Service $ServiceName
Start-Sleep -Seconds 3
$health = Invoke-RestMethod "http://127.0.0.1:$port/api/health"
Write-Host "Servicio $ServiceName instalado. Estado: $($health.status). Registro: $logDir\service.log"
