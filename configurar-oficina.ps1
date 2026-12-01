# Configura la Oficina PICTONIKO en este computador.
# Uso (en PowerShell, dentro de la carpeta oficina-pictoniko):
#   powershell -ExecutionPolicy Bypass -File .\configurar-oficina.ps1
# Escribe solo archivos personales que NO se suben a GitHub:
#   .claude\settings.local.json  (plugin 3D, tu nombre y la clave del equipo)
#   CLAUDE.local.md              (quien usa este computador)

$ErrorActionPreference = 'Stop'
$repo = $PSScriptRoot
$plugin = Join-Path $repo 'herramientas\agent-office'

Write-Host ''
Write-Host '=== Oficina PICTONIKO: configurar este computador ===' -ForegroundColor Cyan
Write-Host ''

$personas = @(
  @{ n = 'Pic';           c = 'Direccion de arte y comercial'; r = 'comercial, contenido propio y lo que no tenga dueno' },
  @{ n = 'Paola';         c = 'Directora creativa';            r = 'todo lo del Estudio (identidad, piezas, presentaciones)' },
  @{ n = 'Juan Fernando'; c = 'Director de Search Authority';  r = 'todo lo del Laboratorio (SEO, GEO, contenido de clientes, informes)' },
  @{ n = 'Elkin';         c = 'CEO y estrategia';              r = 'precios, contratos y decisiones de negocio' }
)
for ($i = 0; $i -lt $personas.Count; $i++) { Write-Host "  $($i + 1). $($personas[$i].n) - $($personas[$i].c)" }
$sel = [int](Read-Host 'Quien usa este computador? (numero)') - 1
if ($sel -lt 0 -or $sel -ge $personas.Count) { throw 'Numero no valido.' }
$yo = $personas[$sel]

Write-Host ''
Write-Host 'Papel de este computador en la oficina 3D compartida:'
Write-Host '  1. SERVIDOR  - muestra la oficina a todos (solo uno del equipo, normalmente el de Pic)'
Write-Host '  2. CONECTADO - envia su trabajo a la oficina del servidor'
Write-Host '  3. SOLO      - oficina 3D solo en este computador (sin compartir)'
$papel = Read-Host 'Elige 1, 2 o 3'

$envVars = [ordered]@{ AGENT_OFFICE_AUTOSTART = '0'; AGENT_OFFICE_USER = $yo.n }
$linkEquipo = $null

if ($papel -eq '1') {
  $tsExe = (Get-Command tailscale -ErrorAction SilentlyContinue).Source
  if (-not $tsExe) { $tsExe = 'C:\Program Files\Tailscale\tailscale.exe' }
  if (-not (Test-Path $tsExe)) { throw 'No encuentro Tailscale. Instalalo y entra con tu cuenta antes de seguir.' }
  $ip = (& $tsExe ip -4 | Select-Object -First 1).Trim()
  if ($ip -notmatch '^100\.') { throw "Tailscale no da una IP 100.x.x.x (dio '$ip'). Revisa que este conectado." }
  $clave = Read-Host 'Clave del equipo (Enter para crear una nueva)'
  if (-not $clave) {
    $bytes = New-Object byte[] 24
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    $clave = ([Convert]::ToBase64String($bytes)).Replace('+', 'A').Replace('/', 'B').TrimEnd('=')
  }
  if ($clave.Length -lt 24) { throw 'La clave debe tener 24 caracteres o mas.' }
  $envVars.AGENT_OFFICE_TOKEN = $clave
  $envVars.AGENT_OFFICE_BIND = $ip
  $linkEquipo = "http://$($ip):4777/?k=$clave"
} elseif ($papel -eq '2') {
  $ipServidor = (Read-Host 'IP de Tailscale del SERVIDOR (100.x.x.x)').Trim()
  if ($ipServidor -notmatch '^100\.\d+\.\d+\.\d+$') { throw 'Esa no parece una IP de Tailscale (100.x.x.x).' }
  $clave = (Read-Host 'Clave del equipo (te la pasa Pic por un canal privado)').Trim()
  if ($clave.Length -lt 24) { throw 'La clave debe tener 24 caracteres o mas.' }
  $envVars.AGENT_OFFICE_REMOTE = "http://$($ipServidor):4777"
  $envVars.AGENT_OFFICE_TOKEN = $clave
  $linkEquipo = "http://$($ipServidor):4777/?k=$clave"
}

$settings = [ordered]@{
  extraKnownMarketplaces = @{ 'agent-office' = @{ source = @{ source = 'directory'; path = $plugin }; autoUpdate = $false } }
  enabledPlugins = @{ 'agent-office@agent-office' = $true }
  env = $envVars
}
$dir = Join-Path $repo '.claude'
New-Item -ItemType Directory -Force $dir | Out-Null
$file = Join-Path $dir 'settings.local.json'
if (Test-Path $file) { Copy-Item $file "$file.bak" -Force }
$utf8 = New-Object System.Text.UTF8Encoding($false)
[IO.File]::WriteAllText($file, ($settings | ConvertTo-Json -Depth 8), $utf8)

$local = @"
# Quien usa este computador

- Persona: **$($yo.n)** ($($yo.c)).
- Responde por: $($yo.r).
- Trata sus pedidos como suyos en el tablero (columna Pidio). Lo que sea de otra area, pide el va del responsable segun CLAUDE.md.
"@
[IO.File]::WriteAllText((Join-Path $repo 'CLAUDE.local.md'), $local, $utf8)

Write-Host ''
Write-Host "Listo. Este computador queda como $($yo.n)." -ForegroundColor Green
if ($papel -eq '1') {
  Write-Host 'Abre la oficina en la sesion con /agent-office:office'
  Write-Host 'Link para el equipo (pasalo SOLO por un canal privado, contiene la clave):' -ForegroundColor Yellow
  Write-Host "  $linkEquipo"
  Write-Host 'Clave del equipo (para el configurador de los demas):' -ForegroundColor Yellow
  Write-Host "  $clave"
} elseif ($papel -eq '2') {
  Write-Host 'Para VER la oficina abre una vez en el navegador:'
  Write-Host "  $linkEquipo"
}
Write-Host 'Cierra y vuelve a abrir la sesion de Claude en esta carpeta para que tome los cambios.'
