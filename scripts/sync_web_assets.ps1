# Sync Web Assets to www/ and Capacitor Android
Write-Host "Copying index.html to www/..."
Copy-Item -Path "index.html" -Destination "www\index.html" -Force

Write-Host "Syncing css/ to www/css/..."
Copy-Item -Path "css\*" -Destination "www\css\" -Recurse -Force

Write-Host "Syncing js/ to www/js/..."
Copy-Item -Path "js\*" -Destination "www\js\" -Recurse -Force

if (Test-Path "assets") {
    Write-Host "Syncing assets/ to www/assets/..."
    if (-not (Test-Path "www\assets")) { New-Item -ItemType Directory -Path "www\assets" -Force }
    Copy-Item -Path "assets\*" -Destination "www\assets\" -Recurse -Force
}

Write-Host "Running npx cap sync android..."
npx cap sync android
Write-Host "Web assets synced successfully to Capacitor Android."
