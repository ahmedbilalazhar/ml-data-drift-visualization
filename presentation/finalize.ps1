param([string]$Src = "$PSScriptRoot\build\deck_raw.pptx", [string]$Name = "23I-2581_23I-2604_DAV_Presentation")
$ErrorActionPreference = 'Stop'
$pptx = Join-Path $PSScriptRoot "$Name.pptx"
$pdf  = Join-Path $PSScriptRoot "$Name.pdf"
$app = New-Object -ComObject PowerPoint.Application
try {
  $pres = $app.Presentations.Open($Src, $true, $false, $false)
  $pres.SaveAs($pptx, 24, -1)   # ppSaveAsOpenXMLPresentation, embed TrueType fonts
  $pres.SaveAs($pdf, 32)        # ppSaveAsPDF
  $n = 0; foreach ($s in $pres.Slides) { $n += $s.TimeLine.MainSequence.Count }
  "slides: $($pres.Slides.Count); animation effects: $n"
  $pres.Close()
} finally { $app.Quit() }
Get-Item $pptx, $pdf | Select-Object Name, @{n='MB';e={[math]::Round($_.Length/1MB,2)}}
