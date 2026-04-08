Add-Type -AssemblyName System.Drawing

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

$root = Split-Path -Parent $PSScriptRoot
$assetsDir = Join-Path $root "assets"
New-Item -ItemType Directory -Force -Path $assetsDir | Out-Null

$pngPath = Join-Path $assetsDir "icon.png"
$icoPath = Join-Path $assetsDir "icon.ico"

$size = 256
$bitmap = New-Object System.Drawing.Bitmap $size, $size
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$graphics.Clear([System.Drawing.Color]::Transparent)

$outerPath = New-RoundedRectPath -X 8 -Y 8 -Width 240 -Height 240 -Radius 52
$outerBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 27, 33, 38))
$borderPen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(255, 44, 53, 60), 4)
$graphics.FillPath($outerBrush, $outerPath)
$graphics.DrawPath($borderPen, $outerPath)

$calendarPath = New-RoundedRectPath -X 44 -Y 42 -Width 168 -Height 174 -Radius 28
$calendarPen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(255, 235, 242, 247), 10)
$calendarPen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
$graphics.DrawPath($calendarPen, $calendarPath)

$headerBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 29, 106, 76))
$graphics.FillRectangle($headerBrush, 56, 58, 144, 34)

$ringPen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(255, 235, 242, 247), 8)
$graphics.DrawLine($ringPen, 82, 38, 82, 64)
$graphics.DrawLine($ringPen, 174, 38, 174, 64)

$gridPen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(185, 124, 140, 151), 6)
$gridPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$gridPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
$graphics.DrawLine($gridPen, 76, 122, 180, 122)
$graphics.DrawLine($gridPen, 76, 154, 180, 154)
$graphics.DrawLine($gridPen, 112, 108, 112, 186)
$graphics.DrawLine($gridPen, 144, 108, 144, 186)

$fontFamily = New-Object System.Drawing.FontFamily("Arial")
$font = New-Object System.Drawing.Font($fontFamily, 28, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
$textBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 248, 251, 253))
$format = New-Object System.Drawing.StringFormat
$format.Alignment = [System.Drawing.StringAlignment]::Center
$format.LineAlignment = [System.Drawing.StringAlignment]::Center
$graphics.DrawString("$", $font, $textBrush, [System.Drawing.RectangleF]::new(56, 58, 144, 34), $format)

$bitmap.Save($pngPath, [System.Drawing.Imaging.ImageFormat]::Png)

$pngBytes = [System.IO.File]::ReadAllBytes($pngPath)
$fs = [System.IO.File]::Open($icoPath, [System.IO.FileMode]::Create)
$writer = New-Object System.IO.BinaryWriter($fs)

$writer.Write([UInt16]0)
$writer.Write([UInt16]1)
$writer.Write([UInt16]1)
$writer.Write([Byte]0)
$writer.Write([Byte]0)
$writer.Write([Byte]0)
$writer.Write([Byte]0)
$writer.Write([UInt16]1)
$writer.Write([UInt16]32)
$writer.Write([UInt32]$pngBytes.Length)
$writer.Write([UInt32]22)
$writer.Write($pngBytes)
$writer.Flush()
$writer.Close()
$fs.Close()

$graphics.Dispose()
$bitmap.Dispose()
$outerBrush.Dispose()
$borderPen.Dispose()
$calendarPen.Dispose()
$headerBrush.Dispose()
$ringPen.Dispose()
$gridPen.Dispose()
$textBrush.Dispose()
$font.Dispose()
$fontFamily.Dispose()
$outerPath.Dispose()
$calendarPath.Dispose()
