# 앱 아이콘 만들기 — 웹 아이콘(web/src/lib/appIcon.tsx)과 같은 그림: 초록(#1f7a45) 바탕에 흰 산.
# 새 패키지 없이 Windows 기본 그리기(System.Drawing)로 만듭니다. 실행: powershell -File docs/store/make_icons.ps1 (저장소 맨 위에서)
#   - 안드로이드 런처 아이콘(mipmap 5가지, 둥근 네모)
#   - Play 스토어 아이콘 512x512 (꽉 찬 네모 — 모서리는 Play 가 둥글림)
#   - App Store 아이콘 1024x1024 (꽉 찬 네모, 투명 없음)
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$green = [System.Drawing.ColorTranslator]::FromHtml('#1f7a45')

function New-Icon([int]$size, [double]$radius, [double]$mountainRatio, [string]$path, [bool]$opaque) {
  $fmt = if ($opaque) { [System.Drawing.Imaging.PixelFormat]::Format24bppRgb } else { [System.Drawing.Imaging.PixelFormat]::Format32bppArgb }
  $bmp = New-Object System.Drawing.Bitmap $size, $size, $fmt
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.Clear([System.Drawing.Color]::Transparent)
  $brush = New-Object System.Drawing.SolidBrush $green
  if ($radius -gt 0) {
    $r = [int]($size * $radius); $d = $r * 2
    $bg = New-Object System.Drawing.Drawing2D.GraphicsPath
    $bg.AddArc(0, 0, $d, $d, 180, 90); $bg.AddArc($size - $d, 0, $d, $d, 270, 90)
    $bg.AddArc($size - $d, $size - $d, $d, $d, 0, 90); $bg.AddArc(0, $size - $d, $d, $d, 90, 90); $bg.CloseFigure()
    $g.FillPath($brush, $bg)
  } else { $g.FillRectangle($brush, 0, 0, $size, $size) }
  # 산: lucide Mountain 모양(24 칸 그림 m8 3 4 8 5-5 5 15H2L8 3z)을 가운데에
  $m = $size * $mountainRatio; $s = $m / 24; $ox = ($size - $m) / 2; $oy = ($size - $m) / 2
  $pts = @(@(8,3), @(12,11), @(17,6), @(22,21), @(2,21)) | ForEach-Object { New-Object System.Drawing.PointF ([float]($ox + $_[0] * $s)), ([float]($oy + $_[1] * $s)) }
  $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::White), ([float](1.5 * $s))
  $pen.LineJoin = 'Round'
  $g.FillPolygon([System.Drawing.Brushes]::White, $pts); $g.DrawPolygon($pen, $pts)
  $dir = Split-Path -Parent $path
  if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Force $dir | Out-Null }
  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
}

$res = Join-Path $root 'app/android/app/src/main/res'
foreach ($p in @(@('mdpi',48), @('hdpi',72), @('xhdpi',96), @('xxhdpi',144), @('xxxhdpi',192))) {
  New-Icon $p[1] 0.22 0.62 (Join-Path $res "mipmap-$($p[0])/ic_launcher.png") $false
}
New-Icon 512 0 0.56 (Join-Path $root 'docs/store/play_icon_512.png') $true
New-Icon 1024 0 0.56 (Join-Path $root 'docs/store/ios_icon_1024.png') $true
Write-Output '아이콘을 만들었어요.'
