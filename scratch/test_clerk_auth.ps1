$body = @{
    clerk_user_id = "user_test_google_oauth_99"
    email = "atharvatarte3@gmail.com"
    name = "Atharva Tarte"
    phone = "+919876543210"
} | ConvertTo-Json

$res = Invoke-RestMethod -Uri "http://127.0.0.1:8088/api/auth/clerk" -Method Post -Body $body -ContentType "application/json"
$res | ConvertTo-Json -Depth 5
