# 스토어 스크린샷 만들기. 실행: powershell -File docs/store/make_screenshots.ps1
# 에뮬레이터 원본(docs/store/raw, 1080x2400)은 세로가 가로의 2배를 넘어 Play 가 받지 않아요(최대 2:1).
# 그래서 원본을 줄여 초록 바탕 가운데에 놓고, 위에 한 줄 설명을 붙여 스토어 크기로 만듭니다.
#   Play 휴대폰: 1080x1920 (9:16)   ·   App Store 6.7형: 1290x2796
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$raw = Join-Path $root 'docs/store/raw'
$out = Join-Path $root 'docs/store/screenshots'
New-Item -ItemType Directory -Force $out | Out-Null

# 파일 이름 → 위에 붙일 설명 (스토어 설명문의 기능 순서와 같게)
$shots = [ordered]@{
  '01_home'   = '오늘 날씨에 맞춘 오름 코스 추천'
  '02_list'   = '거리 · 난이도로 고르는 코스 485개'
  '03_detail' = '코스 지도와 출입 안내를 한눈에'
  '04_artrun' = '달린 길이 제주 그림이 되는 아트런'
  '05_mine'   = '즐겨찾기와 완주한 오름 모아 보기'
}
$sizes = @(@{ name = 'play'; w = 1080; h = 1920 }, @{ name = 'ios67'; w = 1290; h = 2796 })

function New-RoundRect([float]$x, [float]$y, [float]$w, [float]$h, [float]$r) {
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $p.AddArc($x, $y, 2 * $r, 2 * $r, 180, 90); $p.AddArc($x + $w - 2 * $r, $y, 2 * $r, 2 * $r, 270, 90)
  $p.AddArc($x + $w - 2 * $r, $y + $h - 2 * $r, 2 * $r, 2 * $r, 0, 90); $p.AddArc($x, $y + $h - 2 * $r, 2 * $r, 2 * $r, 90, 90)
  $p.CloseFigure(); return $p
}

foreach ($size in $sizes) {
  $W = $size.w; $H = $size.h
  $capH = [int]($H * 0.15); $padB = [int]($H * 0.03)
  foreach ($key in $shots.Keys) {
    $src = [System.Drawing.Image]::FromFile((Join-Path $raw "$key.png"))
    $bmp = New-Object System.Drawing.Bitmap $W, $H, ([System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = 'AntiAlias'; $g.InterpolationMode = 'HighQualityBicubic'; $g.TextRenderingHint = 'AntiAliasGridFit'
    $rect = New-Object System.Drawing.Rectangle 0, 0, $W, $H
    $bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush $rect, ([System.Drawing.ColorTranslator]::FromHtml('#1f7a45')), ([System.Drawing.ColorTranslator]::FromHtml('#145a32')), 90
    $g.FillRectangle($bg, $rect)

    # 위 설명 한 줄 (가운데 맞춤)
    $font = New-Object System.Drawing.Font 'Malgun Gothic', ([float]($W * 0.056)), ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
    $fmt = New-Object System.Drawing.StringFormat; $fmt.Alignment = 'Center'; $fmt.LineAlignment = 'Center'
    $g.DrawString($shots[$key], $font, [System.Drawing.Brushes]::White, (New-Object System.Drawing.RectangleF 0, 0, $W, $capH), $fmt)

    # 화면 사진: 남은 높이에 맞춰 줄이고 모서리를 둥글게
    $ih = $H - $capH - $padB; $iw = [int]($src.Width * $ih / $src.Height); $ix = [int](($W - $iw) / 2)
    $r = [float]($iw * 0.05)
    $path = New-RoundRect $ix $capH $iw $ih $r
    $g.SetClip($path); $g.DrawImage($src, $ix, $capH, $iw, $ih); $g.ResetClip()
    $g.DrawPath((New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(90, 255, 255, 255)), 3), $path)

    $name = "$($size.name)_$key.png"
    $bmp.Save((Join-Path $out $name), [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose(); $bmp.Dispose(); $src.Dispose()
    Write-Output $name
  }
}
