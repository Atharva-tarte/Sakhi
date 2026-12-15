$cred = "b17_42454541:N6u*R*yKzy7NdWV"
$files = @(
    @{ local = "C:\xampp\htdocs\Gavali App\index.html"; remote = "ftp://ftp.byethost17.com/htdocs/index.html" },
    @{ local = "C:\xampp\htdocs\Gavali App\css\style.css"; remote = "ftp://ftp.byethost17.com/htdocs/css/style.css" },
    @{ local = "C:\xampp\htdocs\Gavali App\js\app.js"; remote = "ftp://ftp.byethost17.com/htdocs/js/app.js" },
    @{ local = "C:\xampp\htdocs\Gavali App\js\api.js"; remote = "ftp://ftp.byethost17.com/htdocs/js/api.js" },
    @{ local = "C:\xampp\htdocs\Gavali App\js\journeyPlaces.js"; remote = "ftp://ftp.byethost17.com/htdocs/js/journeyPlaces.js" },
    @{ local = "C:\xampp\htdocs\Gavali App\js\mapService.js"; remote = "ftp://ftp.byethost17.com/htdocs/js/mapService.js" },
    @{ local = "C:\xampp\htdocs\Gavali App\js\mapSync.js"; remote = "ftp://ftp.byethost17.com/htdocs/js/mapSync.js" },
    @{ local = "C:\xampp\htdocs\Gavali App\api\services\SmsService.php"; remote = "ftp://ftp.byethost17.com/htdocs/api/services/SmsService.php" },
    @{ local = "C:\xampp\htdocs\Gavali App\api\config\environment.php"; remote = "ftp://ftp.byethost17.com/htdocs/api/config/environment.php" }
)

foreach ($f in $files) {
    Write-Host "Uploading $($f.local) to $($f.remote)..."
    curl.exe -s -T $f.local --user $cred $f.remote
    if ($LASTEXITCODE -eq 0) {
        Write-Host "SUCCESS: $($f.remote)"
    } else {
        Write-Host "FAILED: $($f.remote) (Exit code $LASTEXITCODE)"
    }
}
Write-Host "Deployment to ByetHost complete."
