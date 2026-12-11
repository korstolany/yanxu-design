# 簡易本機網站伺服器：讓同一個 Wi-Fi 的手機可以開啟網站
# 用法：在此資料夾執行  powershell -ExecutionPolicy Bypass -File serve.ps1
param([int]$Port = 8080)

$root = $PSScriptRoot
$types = @{
  '.html' = 'text/html; charset=utf-8'; '.css' = 'text/css; charset=utf-8'
  '.js' = 'application/javascript; charset=utf-8'; '.svg' = 'image/svg+xml'
  '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.jpeg' = 'image/jpeg'; '.webp' = 'image/webp'
  '.ico' = 'image/x-icon'; '.json' = 'application/json'
}

$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Any, $Port)
$listener.Start()

$ips = Get-NetIPAddress -AddressFamily IPv4 |
  Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' -and $_.PrefixOrigin -ne 'WellKnown' } |
  Select-Object -ExpandProperty IPAddress
Write-Host "網站已啟動。電腦開： http://localhost:$Port"
foreach ($ip in $ips) { Write-Host "手機開（同一個 Wi-Fi）： http://${ip}:$Port" }
Write-Host "按 Ctrl+C 停止。"

try {
  while ($true) {
    $client = $listener.AcceptTcpClient()
    try {
      $stream = $client.GetStream()
      $reader = [System.IO.StreamReader]::new($stream)
      $line = $reader.ReadLine()
      while (($h = $reader.ReadLine()) -ne $null -and $h -ne '') { }
      if (-not $line) { continue }
      $path = [Uri]::UnescapeDataString(($line -split ' ')[1].Split('?')[0])
      if ($path -eq '/') { $path = '/index.html' }
      $file = [System.IO.Path]::GetFullPath((Join-Path $root $path.TrimStart('/')))
      $status = '200 OK'
      if (-not $file.StartsWith($root) -or -not (Test-Path $file -PathType Leaf)) {
        $status = '404 Not Found'; $file = Join-Path $root '404.html'
      }
      $body = [System.IO.File]::ReadAllBytes($file)
      $ext = [System.IO.Path]::GetExtension($file).ToLower()
      $type = if ($types.ContainsKey($ext)) { $types[$ext] } else { 'application/octet-stream' }
      $head = [System.Text.Encoding]::ASCII.GetBytes("HTTP/1.1 $status`r`nContent-Type: $type`r`nContent-Length: $($body.Length)`r`nCache-Control: no-cache`r`nConnection: close`r`n`r`n")
      $stream.Write($head, 0, $head.Length)
      $stream.Write($body, 0, $body.Length)
    } catch { } finally { $client.Close() }
  }
} finally { $listener.Stop() }
