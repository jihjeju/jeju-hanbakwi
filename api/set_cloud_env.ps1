# Supabase 값을 물어보고 api/.env.cloud 에 저장합니다. (copy_to_cloud.py 가 이 파일을 읽습니다)
# 실행: PowerShell 에서  & .\api\set_cloud_env.ps1
# 값은 Supabase 대시보드 > Project Settings > API 에 있습니다. 키는 입력할 때 화면에 보이지 않습니다.
# .env.cloud 는 git·Vercel 에 올라가지 않습니다(.gitignore, .vercelignore).

$file = Join-Path $PSScriptRoot ".env.cloud"

$url = (Read-Host "SUPABASE_URL (예: https://abcd1234.supabase.co)").Trim().TrimEnd("/")
if ($url -notmatch '^https://[a-z0-9]+\.supabase\.co$') {
    Write-Host "주소 모양이 달라요. https://프로젝트ID.supabase.co 모양으로 다시 실행해 주세요." -ForegroundColor Red
    exit 1
}

$secure = Read-Host "SUPABASE_SERVICE_ROLE_KEY (service_role 키, 화면에 안 보임)" -AsSecureString
$key = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)).Trim()
if ($key.Length -lt 30) {
    Write-Host "키가 너무 짧아요. service_role 키 전체를 붙여 넣어 주세요." -ForegroundColor Red
    exit 1
}

# BOM 없는 UTF-8 로 저장 (파이썬이 첫 줄을 올바르게 읽도록)
$text = "# 진짜 Supabase 프로젝트의 값 (set_cloud_env.ps1 이 저장)`nSUPABASE_URL=$url`nSUPABASE_SERVICE_ROLE_KEY=$key`n"
[IO.File]::WriteAllText($file, $text, (New-Object Text.UTF8Encoding $false))
Write-Host "저장했어요: $file  (키 길이 $($key.Length)자)" -ForegroundColor Green
