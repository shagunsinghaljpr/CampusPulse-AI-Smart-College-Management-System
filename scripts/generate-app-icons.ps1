$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$publicDirectory = Join-Path $root 'client\public'
$electronIconDirectory = Join-Path $root 'electron\icons'
New-Item -ItemType Directory -Force -Path $publicDirectory, $electronIconDirectory | Out-Null
$logoAssetPath = Join-Path $publicDirectory 'campuspulse-logo.jpeg'
$uploadedLogoPath = Join-Path $root 'campus pulse ai logo.jpeg'
if (Test-Path -LiteralPath $uploadedLogoPath -PathType Leaf) {
  Copy-Item -LiteralPath $uploadedLogoPath -Destination $logoAssetPath -Force
}
if (-not (Test-Path -LiteralPath $logoAssetPath -PathType Leaf)) {
  throw "CampusPulse logo source was not found: $uploadedLogoPath"
}

$script:logoImage = [System.Drawing.Image]::FromFile($logoAssetPath)

function New-CampusPulseBitmap {
  param(
    [Parameter(Mandatory = $true)][int]$Size,
    [switch]$Maskable
  )

  $bitmap = New-Object System.Drawing.Bitmap($Size, $Size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

  $background = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(4, 10, 32))
  $graphics.FillRectangle($background, 0, 0, $Size, $Size)

  $padding = if ($Maskable) { [Math]::Round($Size * 0.1) } else { 0 }
  $targetSize = $Size - ($padding * 2)
  $target = New-Object System.Drawing.Rectangle($padding, $padding, $targetSize, $targetSize)
  $graphics.DrawImage(
    $script:logoImage,
    $target,
    0,
    0,
    $script:logoImage.Width,
    $script:logoImage.Height,
    [System.Drawing.GraphicsUnit]::Pixel
  )

  $background.Dispose()
  $graphics.Dispose()
  return $bitmap
}

function Save-CampusPulsePng {
  param(
    [Parameter(Mandatory = $true)][int]$Size,
    [Parameter(Mandatory = $true)][string]$Path,
    [switch]$Maskable
  )

  $bitmap = New-CampusPulseBitmap -Size $Size -Maskable:$Maskable
  try {
    $bitmap.Save($Path, [System.Drawing.Imaging.ImageFormat]::Png)
  } finally {
    $bitmap.Dispose()
  }
}

try {
  Save-CampusPulsePng -Size 180 -Path (Join-Path $publicDirectory 'app-icon-180.png')
  Save-CampusPulsePng -Size 192 -Path (Join-Path $publicDirectory 'app-icon-192.png')
  Save-CampusPulsePng -Size 512 -Path (Join-Path $publicDirectory 'app-icon-512.png')
  Save-CampusPulsePng -Size 512 -Path (Join-Path $publicDirectory 'app-icon-maskable-512.png') -Maskable

  $frameSizes = @(16, 32, 48, 64, 128, 256)
  $frames = foreach ($size in $frameSizes) {
    $bitmap = New-CampusPulseBitmap -Size $size
    $buffer = New-Object System.IO.MemoryStream
    try {
      $bitmap.Save($buffer, [System.Drawing.Imaging.ImageFormat]::Png)
      [pscustomobject]@{ Size = $size; Bytes = $buffer.ToArray() }
    } finally {
      $buffer.Dispose()
      $bitmap.Dispose()
    }
  }

  $iconPath = Join-Path $electronIconDirectory 'campuspulse.ico'
  $stream = [System.IO.File]::Create($iconPath)
  $writer = New-Object System.IO.BinaryWriter($stream)
  try {
    $writer.Write([uint16]0)
    $writer.Write([uint16]1)
    $writer.Write([uint16]$frames.Count)
    $offset = 6 + (16 * $frames.Count)
    foreach ($frame in $frames) {
      $dimension = if ($frame.Size -eq 256) { [byte]0 } else { [byte]$frame.Size }
      $writer.Write($dimension)
      $writer.Write($dimension)
      $writer.Write([byte]0)
      $writer.Write([byte]0)
      $writer.Write([uint16]1)
      $writer.Write([uint16]32)
      $writer.Write([uint32]$frame.Bytes.Length)
      $writer.Write([uint32]$offset)
      $offset += $frame.Bytes.Length
    }
    foreach ($frame in $frames) {
      $writer.Write($frame.Bytes)
    }
  } finally {
    $writer.Dispose()
    $stream.Dispose()
  }
} finally {
  $script:logoImage.Dispose()
}

Write-Output "Generated PWA and Windows icons from $logoAssetPath"
