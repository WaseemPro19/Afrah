# تجهيز المشروع على ويندوز وإنشاء ملف الإعدادات وتشغيل قواعد البيانات وتثبيت الحزم وتجهيز قاعدة البيانات بالبيانات الأولية
#powershell -ExecutionPolicy Bypass -File scripts\setup-windows.ps1 شغّل الملف من المجلد الرئيسي للمشروع 
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)

function Need($cmd, $hint) { if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) { throw "$cmd غير مثبّت. $hint" } }
Need node 'ثبّت Node.js 22 LTS من https://nodejs.org'
Need npm  'ثبّت Node.js 22 LTS'
Need docker 'ثبّت Docker Desktop وشغّله (WSL2)'
docker info *> $null
if ($LASTEXITCODE -ne 0) { throw 'Docker Desktop غير شغّال. شغّله وانتظر حتى يصبح Running ثم أعد المحاولة.' }

function Rand([int]$n) { -join ((48..57) + (65..90) + (97..122) | Get-Random -Count $n | ForEach-Object { [char]$_ }) }
function Set-EnvValue([string]$text, [string]$key, [string]$value) { [regex]::Replace($text, "(?m)^$key=.*$", { param($m) "$key=$value" }) }

if (-not (Test-Path .env)) {
  $email = Read-Host 'بريد حساب الأدمن (مثال admin@example.com)'
  $adminPw = Read-Host 'كلمة مرور الأدمن (10 أحرف على الأقل)'
  if ($adminPw.Length -lt 10) { throw 'كلمة مرور الأدمن أقصر من 10 أحرف' }
  if ($adminPw -match '[#"''\s$\\]') { throw 'تجنّب في كلمة المرور: المسافات و # و $ و \ والاقتباس (تُفسد ملف .env)' }
  $dbUser = 'afrah'; $dbPw = Rand 24; $jwt = Rand 48
  $t = Get-Content .env.example -Raw -Encoding UTF8
  $t = Set-EnvValue $t 'POSTGRES_USER' $dbUser
  $t = Set-EnvValue $t 'POSTGRES_PASSWORD' $dbPw
  $t = Set-EnvValue $t 'DATABASE_URL' "postgresql://${dbUser}:${dbPw}@localhost:5432/afrah"
  $t = Set-EnvValue $t 'JWT_SECRET' $jwt
  $t = Set-EnvValue $t 'ADMIN_EMAIL' $email
  $t = Set-EnvValue $t 'ADMIN_PASSWORD' $adminPw
  [IO.File]::WriteAllText((Join-Path (Get-Location) '.env'), $t, (New-Object Text.UTF8Encoding($false)))
  Write-Host '✓ تم إنشاء .env (لا ترفعه إلى Git)'
} else { Write-Host '• .env موجود — لن أعدّله' }

Write-Host '→ تشغيل PostgreSQL وMongoDB...'
docker compose up -d postgres mongo
if ($LASTEXITCODE -ne 0) { throw 'فشل docker compose. إن كان المنفذ 5432 أو 27017 مشغولاً أوقف الخدمة المحلية المتعارضة.' }
for ($i = 0; $i -lt 30; $i++) {
  docker compose exec -T postgres sh -c 'pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"' *> $null
  if ($LASTEXITCODE -eq 0) { break }; Start-Sleep -Seconds 2
}
if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL لم يصبح جاهزاً. شاهد: docker compose logs postgres' }

Push-Location backend
npm install --legacy-peer-deps;      if ($LASTEXITCODE -ne 0) { throw 'فشل npm install في backend' }
npx prisma migrate deploy;           if ($LASTEXITCODE -ne 0) { throw 'فشل prisma migrate deploy' }
npm run seed;                        if ($LASTEXITCODE -ne 0) { throw 'فشل seed' }
Pop-Location

Push-Location frontend
npm install --legacy-peer-deps;      if ($LASTEXITCODE -ne 0) { throw 'فشل npm install في frontend' }
Pop-Location

Write-Host ''
Write-Host '✓ اكتمل التجهيز. للتشغيل:  powershell -ExecutionPolicy Bypass -File scripts\run-windows.ps1'
