# AVP AI OFFICE — private phone-to-Desktop connectivity proof of concept
# This endpoint is READ-ONLY. It exposes only /health and accepts no task commands.
# Run this script in an elevated PowerShell window for the HttpListener URL reservation.

$ErrorActionPreference = "Stop"
$port = 18765
$prefix = "http://127.0.0.1:$port/"

$listener = [System.Net.HttpListener]::new()
$listener.Prefixes.Add($prefix)

try {
    $listener.Start()
    Write-Host "AVP bridge connectivity POC listening on $prefix" -ForegroundColor Green
    Write-Host "Only GET /health is available. Press Ctrl+C to stop." -ForegroundColor Yellow

    while ($listener.IsListening) {
        $context = $listener.GetContext()
        try {
            $request = $context.Request
            $response = $context.Response
            $response.Headers["Cache-Control"] = "no-store"
            $response.Headers["X-Content-Type-Options"] = "nosniff"

            if ($request.HttpMethod -eq "GET" -and $request.Url.AbsolutePath -eq "/health") {
                $payload = @{
                    service = "avp-desktop-connectivity-poc"
                    status = "online"
                    readOnly = $true
                    timestampUtc = [DateTime]::UtcNow.ToString("o")
                } | ConvertTo-Json -Compress

                $bytes = [System.Text.Encoding]::UTF8.GetBytes($payload)
                $response.StatusCode = 200
                $response.ContentType = "application/json; charset=utf-8"
                $response.ContentLength64 = $bytes.Length
                $response.OutputStream.Write($bytes, 0, $bytes.Length)
            }
            else {
                $bytes = [System.Text.Encoding]::UTF8.GetBytes('{"error":"not_found"}')
                $response.StatusCode = 404
                $response.ContentType = "application/json; charset=utf-8"
                $response.ContentLength64 = $bytes.Length
                $response.OutputStream.Write($bytes, 0, $bytes.Length)
            }
        }
        catch {
            Write-Warning $_
            try { $context.Response.StatusCode = 500 } catch {}
        }
        finally {
            try { $context.Response.Close() } catch {}
        }
    }
}
finally {
    if ($listener.IsListening) { $listener.Stop() }
    $listener.Close()
    Write-Host "POC stopped." -ForegroundColor DarkGray
}
