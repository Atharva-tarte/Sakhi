$body = @{
    email = "pooja.patil.real@testmail.com"
    password = "StrongPassword123!"
} | ConvertTo-Json

try {
    $res = Invoke-RestMethod -Uri "http://127.0.0.1:8088/api/auth/login" -Method POST -Body $body -ContentType "application/json"
    Write-Host "Login result:"
    $res | ConvertTo-Json -Depth 5
} catch {
    Write-Host "Login error: $_"
    if ($_.Exception.Response) {
        $stream = $_.Exception.Response.GetResponseStream()
        $reader = New-Object System.IO.StreamReader($stream)
        Write-Host "Response body: " $reader.ReadToEnd()
    }
}
