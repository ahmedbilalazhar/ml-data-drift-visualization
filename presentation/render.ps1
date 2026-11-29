param([string]$Src = "$PSScriptRoot\build\deck_raw.pptx", [string]$OutDir = "$PSScriptRoot\build\png", [string]$Final = "")
$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force $OutDir | Out-Null
Get-ChildItem $OutDir -Filter *.png -ErrorAction SilentlyContinue | Remove-Item -Force
$app = New-Object -ComObject PowerPoint.Application
try {
  $pres = $app.Presentations.Open($Src, $true, $false, $false)   # read-only, untitled, no window
  "slides: " + $pres.Slides.Count
  $pres.Export($OutDir, 'PNG', 1920, 1080)
  if ($Final) {
    $pres.SaveCopyAs($Final)
    $pdf = [IO.Path]::ChangeExtension($Final, '.pdf')
    $pres.SaveAs($pdf, 32)   # ppSaveAsPDF
    "saved: $Final and $pdf"
  }
  $pres.Close()
} finally { $app.Quit() }
Get-ChildItem $OutDir | Select-Object Name, Length
