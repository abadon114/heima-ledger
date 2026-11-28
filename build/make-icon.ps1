Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = 'Stop'

$size = 1024
$output = Join-Path $PSScriptRoot 'icon.png'

$bitmap = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$graphics.Clear([System.Drawing.Color]::Transparent)

function New-RoundedRectPath {
  param(
    [float]$X,
    [float]$Y,
    [float]$Width,
    [float]$Height,
    [float]$Radius
  )

  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $diameter = $Radius * 2
  $path.AddArc($X, $Y, $diameter, $diameter, 180, 90)
  $path.AddArc($X + $Width - $diameter, $Y, $diameter, $diameter, 270, 90)
  $path.AddArc($X + $Width - $diameter, $Y + $Height - $diameter, $diameter, $diameter, 0, 90)
  $path.AddArc($X, $Y + $Height - $diameter, $diameter, $diameter, 90, 90)
  $path.CloseFigure()
  return $path
}

$ink = [System.Drawing.ColorTranslator]::FromHtml('#171717')
$accent = [System.Drawing.ColorTranslator]::FromHtml('#E8A33D')
$deepAccent = [System.Drawing.ColorTranslator]::FromHtml('#C17D1E')
$cream = [System.Drawing.ColorTranslator]::FromHtml('#FBF1E2')

$backgroundBrush = New-Object System.Drawing.SolidBrush($ink)
$backgroundPath = New-RoundedRectPath -X 100 -Y 100 -Width 824 -Height 824 -Radius 190
$graphics.FillPath($backgroundBrush, $backgroundPath)

$bookBrush = New-Object System.Drawing.SolidBrush($accent)
$bookPath = New-RoundedRectPath -X 300 -Y 246 -Width 424 -Height 532 -Radius 48
$graphics.FillPath($bookBrush, $bookPath)

$spineBrush = New-Object System.Drawing.SolidBrush($deepAccent)
$spinePath = New-RoundedRectPath -X 300 -Y 246 -Width 96 -Height 532 -Radius 48
$graphics.FillPath($spineBrush, $spinePath)

$spineLinePen = New-Object System.Drawing.Pen($ink, 16)
$spineLinePen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$spineLinePen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
$graphics.DrawLine($spineLinePen, 396, 292, 396, 732)

$linePen = New-Object System.Drawing.Pen($ink, 24)
$linePen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$linePen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
$graphics.DrawLine($linePen, 452, 372, 660, 372)
$graphics.DrawLine($linePen, 452, 470, 620, 470)
$graphics.DrawLine($linePen, 452, 568, 568, 568)

$pageEdgePen = New-Object System.Drawing.Pen($cream, 10)
$pageEdgePen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$pageEdgePen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
$graphics.DrawLine($pageEdgePen, 336, 306, 336, 718)

$bitmap.Save($output, [System.Drawing.Imaging.ImageFormat]::Png)

$pageEdgePen.Dispose()
$linePen.Dispose()
$spineLinePen.Dispose()
$spineBrush.Dispose()
$bookBrush.Dispose()
$backgroundBrush.Dispose()
$bookPath.Dispose()
$spinePath.Dispose()
$backgroundPath.Dispose()
$graphics.Dispose()
$bitmap.Dispose()

Write-Output "已生成 $output"
