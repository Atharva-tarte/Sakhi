$cred = "b17_42454541:N6u*R*yKzy7NdWV"
$files = @(
    @{ local = "C:\xampp\htdocs\Gavali App\css\style.css"; remote = "ftp://ftp.byethost17.com/htdocs/css/style.css" },
    @{ local = "C:\xampp\htdocs\Gavali App\js\app.js"; remote = "ftp://ftp.byethost17.com/htdocs/js/app.js" },
    @{ local = "C:\xampp\htdocs\Gavali App\js\api.js"; remote = "ftp://ftp.byethost17.com/htdocs/js/api.js" },
    @{ local = "C:\xampp\htdocs\Gavali App\api\index.php"; remote = "ftp://ftp.byethost17.com/htdocs/api/index.php" },
    @{ local = "C:\xampp\htdocs\Gavali App\api\controllers\AuthController.php"; remote = "ftp://ftp.byethost17.com/htdocs/api/controllers/AuthController.php" }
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
