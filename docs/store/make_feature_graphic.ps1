# Play 스토어 그래픽 이미지(1024x500, 투명 없음) 만들기. 실행: powershell -File docs/store/make_feature_graphic.ps1
# 글자는 app/lib/brand.dart 의 이름 · 소개와 같습니다. 글꼴은 Windows 기본 "맑은 고딕".
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$w = 1024; $h = 500
$bmp = New-Object System.Drawing.Bitmap $w, $h, ([System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = 'AntiAlias'; $g.TextRenderingHint = 'AntiAliasGridFit'
$rect = New-Object System.Drawing.Rectangle 0, 0, $w, $h
$bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush $rect, ([System.Drawing.ColorTranslator]::FromHtml('#1f7a45')), ([System.Drawing.ColorTranslator]::FromHtml('#145a32')), 20
$g.FillRectangle($bg, $rect)

# 뒤쪽 오름 능선(옅은 초록) — 바닥에 겹친 언덕 세 개
$hill = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(40, 255, 255, 255))
$g.FillEllipse($hill, 560, 330, 520, 360); $g.FillEllipse($hill, 380, 380, 420, 300); $g.FillEllipse($hill, 760, 300, 360, 300)

# 왼쪽: 흰 산 (아이콘과 같은 모양)
$s = 9.0; $ox = 70; $oy = 120
$pts = @(@(8,3), @(12,11), @(17,6), @(22,21), @(2,21)) | ForEach-Object { New-Object System.Drawing.PointF ([float]($ox + $_[0] * $s)), ([float]($oy + $_[1] * $s)) }
$pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::White), ([float](1.5 * $s)); $pen.LineJoin = 'Round'
$g.FillPolygon([System.Drawing.Brushes]::White, $pts); $g.DrawPolygon($pen, $pts)

# 오른쪽: 이름 · 소개 · 기능 한 줄
$white = [System.Drawing.Brushes]::White
$soft = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(230, 255, 255, 255))
$g.DrawString('제주오름', (New-Object System.Drawing.Font 'Malgun Gothic', 76, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)), $white, 330, 120)
$g.DrawString('오름 둘레를 달리는 제주 러닝 코스', (New-Object System.Drawing.Font 'Malgun Gothic', 36, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)), $soft, 334, 230)
$g.DrawString('코스 485개 · 오늘 날씨 추천 · 달리기 길 안내 · 오름 도장', (New-Object System.Drawing.Font 'Malgun Gothic', 24, ([System.Drawing.FontStyle]::Regular), ([System.Drawing.GraphicsUnit]::Pixel)), $soft, 336, 300)

$bmp.Save((Join-Path $root 'docs/store/play_feature_1024x500.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()
Write-Output 'play_feature_1024x500.png'
