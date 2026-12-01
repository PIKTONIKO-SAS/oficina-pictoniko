param(
  [string]$Src = 'E:\PCTNK\BASES DE DATOS\originales-clay',
  [string]$Out = 'E:\PCTNK\BASES DE DATOS',
  [string]$Colombia = 'F:\CLAUDE\oficina-pictoniko\privado\prospectos\2026-12-01-prueba-clay.csv'
)
$ErrorActionPreference = 'Stop'
$fecha = '2026-12-01'
# Empresas o perfiles que no son prospecto (ruido detectado en la revisión)
$ruido = 'Globant|1K Sports|Huecco|Independent Contractor|Self Employed|EIT InnoEnergy|Hy Cite|Club Universidad|seotools|SEOday|niujobs|Slalom'
$paises = 'Colombia|Chile|Mexico|México|Ecuador|Guatemala|Costa Rica|Spain|España'

function Get-Segmento($name) {
  if ($name -match '^Ecommerce') { return 'Marca (e-commerce / retail)' }
  if ($name -match 'Financial') { return 'Marca (fintech / banca)' }
  if ($name -match 'Spain') { return 'Agencia (white label) - España' }
  if ($name -match 'C-Suite|Latin America') { return 'Agencia (white label) - LATAM' }
  return 'Otro'
}

$todo = New-Object System.Collections.Generic.List[object]
foreach ($f in Get-ChildItem $Src -Filter *.csv) {
  $seg = Get-Segmento $f.Name
  foreach ($r in Import-Csv $f.FullName -Encoding UTF8) {
    $todo.Add([pscustomobject]@{
      Segmento = $seg; Pais = $r.Country; Empresa = $r.Company; Nombre = $r.'Full Name'
      Cargo = $r.'Job Title'; Correo = "$($r.'Work email')".Trim(); LinkedIn = $r.'LinkedIn Profile'
      Ciudad = $r.City; Fuente = 'Clay'; Fecha = $fecha; Archivo = $f.Name
    })
  }
}
if (Test-Path $Colombia) {
  foreach ($r in Import-Csv $Colombia -Encoding UTF8) {
    $todo.Add([pscustomobject]@{
      Segmento = ($r.segmento -replace 'Agencia \(white label\)','Agencia (white label) - Colombia')
      Pais = 'Colombia'; Empresa = $r.empresa; Nombre = $r.nombre; Cargo = $r.cargo
      Correo = $r.correo; LinkedIn = ''; Ciudad = ''; Fuente = 'Clay'; Fecha = $fecha; Archivo = 'prueba Colombia'
    })
  }
}

$total = $todo.Count
$conCorreo = $todo | Where-Object { $_.Correo -match '^[^@\s]+@[^@\s]+\.[^@\s]+$' }
$limpio = $conCorreo | Where-Object { "$($_.Empresa) $($_.Cargo) $($_.Correo)" -notmatch $ruido -and ($_.Pais -eq '' -or $_.Pais -match $paises) }
$mapPais = @{ 'Spain'='España'; 'Mexico'='México'; 'Chile'='Chile'; 'Colombia'='Colombia'; 'Ecuador'='Ecuador'; 'Guatemala'='Guatemala'; 'Costa Rica'='Costa Rica' }
foreach ($x in $limpio) {
  if ($mapPais.ContainsKey($x.Pais)) { $x.Pais = $mapPais[$x.Pais] }
  if ($x.Segmento -match '^Marca \((fintech|banca)\)$') { $x.Segmento = 'Marca (fintech / banca)' }
}
$final = $limpio | Sort-Object Correo -Unique | Sort-Object Segmento, Pais, Empresa

$csv = Join-Path $Out '2026-12-01-base-prospectos-pictoniko.csv'
$final | Select-Object Segmento,Pais,Empresa,Nombre,Cargo,Correo,LinkedIn,Ciudad,Fuente,Fecha |
  Export-Csv $csv -NoTypeInformation -Encoding UTF8


"Filas leídas: $total"
"Con correo válido: $(@($conCorreo).Count)"
"Tras quitar ruido y duplicados: $(@($final).Count)"
$final | Group-Object Segmento | ForEach-Object { "  $($_.Name): $($_.Count)" }
$final | Group-Object Pais | ForEach-Object { "  $($_.Name): $($_.Count)" }
