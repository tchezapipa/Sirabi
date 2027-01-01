# SIRABI - Arranque automatico do SurrealDB (porta 8001) e da API (porta 3010)
# Idempotente: nao reinicia processos que ja estejam a escutar nas portas.
$ErrorActionPreference = 'SilentlyContinue'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

function Test-Port([int]$port) {
  $c = Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue
  return [bool]$c
}

# 1) SurrealDB (persistencia em surdb\data)
if (-not (Test-Port 8001)) {
  $surreal = Get-ChildItem "$env:LOCALAPPDATA\Microsoft\WinGet\Packages\SurrealDB.SurrealDB_*\*\surreal.exe" -ErrorAction SilentlyContinue |
    Select-Object -First 1 -ExpandProperty FullName
  if (-not $surreal) {
    $surreal = (Get-Command surreal -ErrorAction SilentlyContinue).Source
  }
  if ($surreal) {
    $data = Join-Path $root 'surdb\data'
    Start-Process -FilePath $surreal -WindowStyle Hidden `
      -ArgumentList @('start', '--user', 'root', '--pass', 'root', '--bind', '127.0.0.1:8001', '--log', 'warn', "surrealkv:$data") `
      -RedirectStandardOutput (Join-Path $root 'surdb\surreal-8001.out.log') `
      -RedirectStandardError (Join-Path $root 'surdb\surreal-8001.err.log')
    for ($i = 0; $i -lt 40; $i++) {
      Start-Sleep -Milliseconds 500
      if (Test-Port 8001) { break }
    }
  }
}

# 2) API Node/Express
if (-not (Test-Port 3010)) {
  Start-Process -FilePath 'node' -WorkingDirectory (Join-Path $root 'backend') -WindowStyle Hidden `
    -ArgumentList 'src/server.js' `
    -RedirectStandardOutput (Join-Path $root 'backend\backend3010.log') `
    -RedirectStandardError (Join-Path $root 'backend\backend3010.err.log')
}

# 3) Gateway publico (Express + TypeScript, apenas 127.0.0.1:3020)
if (-not (Test-Port 3020)) {
  $gwDir = Join-Path $root 'sirabi-api-integration'
  if (Test-Path (Join-Path $gwDir 'dist\app.js')) {
    Start-Process -FilePath 'node' -WorkingDirectory $gwDir -WindowStyle Hidden `
      -ArgumentList 'dist/app.js' `
      -RedirectStandardOutput (Join-Path $gwDir 'gateway.log') `
      -RedirectStandardError (Join-Path $gwDir 'gateway.err.log')
    for ($i = 0; $i -lt 30; $i++) {
      Start-Sleep -Milliseconds 300
      if (Test-Port 3020) { break }
    }
  }
}

# 4) Agente local do relay HTTPS Cloudflare (Worker sirabi-public-gateway -> gateway 3020)
$relayAgent = Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -match 'agent\.mjs' } | Select-Object -First 1
if (-not $relayAgent) {
  $relayDir = Join-Path $root 'sirabi-gateway-relay'
  if ((Test-Path (Join-Path $relayDir 'agent.mjs')) -and (Test-Path (Join-Path $relayDir '.env'))) {
    Start-Process -FilePath 'node' -WorkingDirectory $relayDir -WindowStyle Hidden `
      -ArgumentList 'agent.mjs' `
      -RedirectStandardOutput (Join-Path $relayDir 'agent.log') `
      -RedirectStandardError (Join-Path $relayDir 'agent.err.log')
  }
}
