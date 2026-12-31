# Stop the app (Windows). Data is kept in the pm-data volume.
docker rm -f pm-app | Out-Null
Write-Output "Stopped"
