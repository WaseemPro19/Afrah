# تشغيل قواعد البيانات عن طريق دوكر ثم تشغيل الخادم والواجهة كل واحد في نافذة
# شغّل الملف من المجلد الرئيسي للمشروع
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root
docker compose up -d postgres mongo
Start-Process powershell -ArgumentList '-NoExit', '-Command', "Set-Location '$root\backend'; npm run start:dev"
Start-Process powershell -ArgumentList '-NoExit', '-Command', "Set-Location '$root\frontend'; npm run dev"
Write-Host 'الواجهة: http://localhost:5173   |  لوحة الأدمن: http://localhost:5173/admin/login  |  Swagger: http://localhost:3000/api/docs  |  الصحة: http://localhost:3000/api/health'
