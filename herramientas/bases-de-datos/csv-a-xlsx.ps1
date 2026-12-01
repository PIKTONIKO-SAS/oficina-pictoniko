param([string]$Root = 'E:\PCTNK\BASES DE DATOS')
# Genera .xlsx válidos (Office Open XML) sin Excel ni librerías externas.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem

function Esc([string]$s) {
  if ($null -eq $s) { return '' }
  $s = [regex]::Replace($s, '[\x00-\x08\x0B\x0C\x0E-\x1F]', '')
  return [Security.SecurityElement]::Escape($s)
}
function ColName([int]$i) { $n = ''; $i++; while ($i -gt 0) { $m = ($i - 1) % 26; $n = [char](65 + $m) + $n; $i = [math]::Floor(($i - $m) / 26) }; $n }

function Write-Entry($zip, $name, $text) {
  $e = $zip.CreateEntry($name)
  $w = New-Object IO.StreamWriter($e.Open(), (New-Object Text.UTF8Encoding $false))
  $w.Write($text); $w.Close()
}

foreach ($f in Get-ChildItem $Root -Recurse -Filter *.csv) {
  $rows = @(Import-Csv $f.FullName -Encoding UTF8)
  if ($rows.Count -eq 0) { continue }
  $cols = $rows[0].PSObject.Properties.Name
  $sb = New-Object Text.StringBuilder
  $lastCol = ColName ($cols.Count - 1)
  [void]$sb.Append('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">')
  [void]$sb.Append('<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>')
  [void]$sb.Append("<cols><col min=`"1`" max=`"$($cols.Count)`" width=`"28`" customWidth=`"1`"/></cols><sheetData>")
  [void]$sb.Append('<row r="1">')
  for ($c = 0; $c -lt $cols.Count; $c++) { [void]$sb.Append("<c r=`"$(ColName $c)1`" t=`"inlineStr`" s=`"1`"><is><t>$(Esc $cols[$c])</t></is></c>") }
  [void]$sb.Append('</row>')
  $r = 2
  foreach ($row in $rows) {
    [void]$sb.Append("<row r=`"$r`">")
    for ($c = 0; $c -lt $cols.Count; $c++) {
      $v = [string]$row.($cols[$c])
      if ($v.Length -gt 32000) { $v = $v.Substring(0, 32000) }
      if ($v -ne '') { [void]$sb.Append("<c r=`"$(ColName $c)$r`" t=`"inlineStr`"><is><t xml:space=`"preserve`">$(Esc $v)</t></is></c>") }
    }
    [void]$sb.Append('</row>'); $r++
  }
  [void]$sb.Append("</sheetData><autoFilter ref=`"A1:$lastCol$($r-1)`"/></worksheet>")

  $out = [IO.Path]::ChangeExtension($f.FullName, '.xlsx')
  if (Test-Path $out) { Remove-Item $out -Force }
  $zip = [IO.Compression.ZipFile]::Open($out, 'Create')
  try {
    Write-Entry $zip '[Content_Types].xml' '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'
    Write-Entry $zip '_rels/.rels' '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'
    Write-Entry $zip 'xl/workbook.xml' ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Base" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">Base!$A$1:$' + $lastCol + '$' + ($r - 1) + '</definedName></definedNames></workbook>')
    Write-Entry $zip 'xl/_rels/workbook.xml.rels' '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'
    Write-Entry $zip 'xl/styles.xml' '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>'
    Write-Entry $zip 'xl/worksheets/sheet1.xml' $sb.ToString()
  } finally { $zip.Dispose() }
  "OK  $($rows.Count) filas -> $out"
}
