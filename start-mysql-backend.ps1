# Starts the CareSlot backend against local MySQL (careslot_db).
# Required environment variables: DB_PASSWORD, JWT_SECRET, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET
# Set them once with: setx VAR "value"   (then open a new terminal), or copy .env.example to .env.

$ErrorActionPreference = "Stop"

$required = @("DB_PASSWORD", "JWT_SECRET", "RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET")
$missing = $required | Where-Object { [string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable($_)) }
if ($missing) {
    Write-Error ("Missing environment variables: " + ($missing -join ", "))
    exit 1
}

if (-not $env:DB_USERNAME) { $env:DB_USERNAME = "root" }

$pom = Join-Path $PSScriptRoot "backend\pom.xml"
Write-Host "`nStarting CareSlot backend on MySQL (careslot_db)..." -ForegroundColor Cyan
& mvn -f $pom spring-boot:run
