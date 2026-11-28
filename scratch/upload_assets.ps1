$cred = "b17_42454541:N6u*R*yKzy7NdWV"
$assets = @(
    "sakhi_icon_16.png",
    "sakhi_icon_32.png",
    "sakhi_icon_192.png",
    "sakhi_icon_512.png",
    "sakhi_logo.png",
    "apple-touch-icon.png"
)

foreach ($a in $assets) {
    $loc = "C:\xampp\htdocs\Gavali App\assets\$a"
    $rem = "ftp://ftp.byethost17.com/htdocs/assets/$a"
    Write-Host "Uploading $a..."
    curl.exe -s -T $loc --user $cred $rem
}

if (Test-Path "C:\xampp\htdocs\Gavali App\favicon.ico") {
    curl.exe -s -T "C:\xampp\htdocs\Gavali App\favicon.ico" --user $cred "ftp://ftp.byethost17.com/htdocs/favicon.ico"
}
