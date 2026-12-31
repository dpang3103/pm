# Build and start the app (Windows)
Set-Location "$PSScriptRoot/.."

docker build -t pm-app .
if ($LASTEXITCODE -ne 0) { exit 1 }
docker rm -f pm-app 2>&1 | Out-Null
docker run -d --name pm-app --env-file .env -p 127.0.0.1:8000:8000 -v pm-data:/data pm-app | Out-Null
if ($LASTEXITCODE -ne 0) { exit 1 }

function Get-Health { docker inspect -f '{{.State.Health.Status}}' pm-app }
while ((Get-Health) -eq "starting") { Start-Sleep -Seconds 1 }
if ((Get-Health) -ne "healthy") {
    docker logs pm-app
    Write-Output "The app failed to start"
    exit 1
}
Write-Output "Running at http://localhost:8000"
