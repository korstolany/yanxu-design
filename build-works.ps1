# 作品整合程式
# 讀取「案例資料夾」（例如 彰化陳宅/），把照片縮成網頁大小，產生 works.js 給網站使用。
#
# 每個案例資料夾的放法：
#   彰化陳宅/
#     01.jpg 02.jpg 03.jpg ...   照片，依檔名排序。命名為「封面.jpg」的會當封面，沒有就用第一張
#     資料.txt                    （可不放）類型、坪數、風格、說明等，格式見 _範本/資料.txt
#
# 資料夾名稱開頭是 _ 的（例如 _範本、_未完成）會被略過。
#
# 用法：powershell -ExecutionPolicy Bypass -File build-works.ps1
param(
  [string]$CasesRoot = '',
  [int]$PhotoMax = 1800,
  [int]$ThumbMax = 900,
  [int]$Quality = 82
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$siteRoot = $PSScriptRoot
if (-not $CasesRoot) {
  $nas = '\\192.168.0.16\MAN\Claude\Claude code\設計公司\硯序設計'
  $CasesRoot = if (Test-Path $nas) { $nas } else { $siteRoot }
}
$outRoot = Join-Path $siteRoot 'images\works'
New-Item -ItemType Directory -Force -Path $outRoot | Out-Null

$skip = @('images', '.claude', 'node_modules')
$photoExt = @('.jpg', '.jpeg', '.png')
$unsupported = @('.heic', '.heif', '.webp', '.cr2', '.nef', '.arw', '.dng')
$warnings = New-Object System.Collections.Generic.List[string]

function Get-Id([string]$s) {
  $md5 = [System.Security.Cryptography.MD5]::Create()
  $h = $md5.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($s))
  'c' + (($h[0..3] | ForEach-Object { $_.ToString('x2') }) -join '')
}

function Read-Text([string]$path) {
  $bytes = [System.IO.File]::ReadAllBytes($path)
  try { return (New-Object System.Text.UTF8Encoding($false, $true)).GetString($bytes).TrimStart([char]0xFEFF) }
  catch { return [System.Text.Encoding]::GetEncoding(950).GetString($bytes) }  # 舊版記事本的 Big5
}

function Read-Info([string]$path) {
  $info = @{}
  if (-not (Test-Path $path)) { return $info }
  $lines = (Read-Text $path) -split "`r?`n"
  $descLines = $null
  foreach ($line in $lines) {
    if ($null -ne $descLines) { $descLines.Add($line); continue }
    if ($line -match '^\s*([^:：]+?)\s*[:：]\s*(.*)$') {
      $k = $Matches[1].Trim(); $v = $Matches[2].Trim()
      if ($k -eq '說明') { $descLines = New-Object System.Collections.Generic.List[string]; if ($v) { $descLines.Add($v) } }
      else { $info[$k] = $v }
    }
  }
  if ($descLines) { $info['說明'] = (($descLines -join "`n").Trim()) }
  $info
}

function Save-Jpeg([string]$src, [string]$dst, [int]$max) {
  if ((Test-Path $dst) -and ((Get-Item $dst).LastWriteTime -ge (Get-Item $src).LastWriteTime)) { return }
  $ms = New-Object System.IO.MemoryStream(, [System.IO.File]::ReadAllBytes($src))
  $img = [System.Drawing.Image]::FromStream($ms)
  try {
    # 手機照片的方向資訊（EXIF Orientation）
    if ($img.PropertyIdList -contains 0x0112) {
      switch ([int]$img.GetPropertyItem(0x0112).Value[0]) {
        3 { $img.RotateFlip([System.Drawing.RotateFlipType]::Rotate180FlipNone) }
        6 { $img.RotateFlip([System.Drawing.RotateFlipType]::Rotate90FlipNone) }
        8 { $img.RotateFlip([System.Drawing.RotateFlipType]::Rotate270FlipNone) }
      }
    }
    $scale = [Math]::Min(1.0, $max / [Math]::Max($img.Width, $img.Height))
    $w = [int][Math]::Round($img.Width * $scale); $h = [int][Math]::Round($img.Height * $scale)
    $bmp = New-Object System.Drawing.Bitmap($w, $h)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.Clear([System.Drawing.Color]::White)
    $g.DrawImage($img, 0, 0, $w, $h)
    $codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
    $ep = New-Object System.Drawing.Imaging.EncoderParameters(1)
    $ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]$Quality)
    $bmp.Save($dst, $codec, $ep)
    $g.Dispose(); $bmp.Dispose()
  } finally { $img.Dispose(); $ms.Dispose() }
}

Write-Host "讀取案例資料夾：$CasesRoot"
$works = New-Object System.Collections.Generic.List[object]
$keepIds = @{}

$dirs = Get-ChildItem -LiteralPath $CasesRoot -Directory |
  Where-Object { $skip -notcontains $_.Name -and -not $_.Name.StartsWith('_') -and -not $_.Name.StartsWith('.') } |
  Sort-Object Name

foreach ($dir in $dirs) {
  $files = Get-ChildItem -LiteralPath $dir.FullName -File
  foreach ($f in $files | Where-Object { $unsupported -contains $_.Extension.ToLower() }) {
    $warnings.Add("$($dir.Name)：$($f.Name) 是 $($f.Extension) 格式，網站不支援，已略過。請轉成 JPG 再放進來。")
  }
  $photos = @($files | Where-Object { $photoExt -contains $_.Extension.ToLower() } | Sort-Object Name)
  if ($photos.Count -eq 0) { $warnings.Add("$($dir.Name)：資料夾裡沒有 JPG 或 PNG 照片，這個案例沒有放上網站。"); continue }

  $cover = $photos | Where-Object { $_.BaseName -in @('封面', 'cover') } | Select-Object -First 1
  if ($cover) { $photos = @($cover) + @($photos | Where-Object { $_.FullName -ne $cover.FullName }) }

  $info = Read-Info (Join-Path $dir.FullName '資料.txt')
  $name = $dir.Name.Trim()
  $id = Get-Id $name
  $keepIds[$id] = $true
  $caseOut = Join-Path $outRoot $id
  New-Item -ItemType Directory -Force -Path $caseOut | Out-Null

  $region = $info['地區']
  if (-not $region) {
    $plain = ($name -replace '\s', '')
    if ($plain.EndsWith('宅') -and $plain.Length -gt 2) { $region = $plain.Substring(0, $plain.Length - 2) }
  }
  if (-not $info['類型']) { $warnings.Add("$($name)：沒有填「類型」，只會出現在「全部」。") }

  Write-Host "  $name（$($photos.Count) 張）"
  $urls = New-Object System.Collections.Generic.List[string]
  $i = 0
  foreach ($p in $photos) {
    $i++
    $fn = '{0:D2}.jpg' -f $i
    try {
      Save-Jpeg $p.FullName (Join-Path $caseOut $fn) $PhotoMax
      $urls.Add("images/works/$id/$fn")
    } catch { $warnings.Add("$($name)：$($p.Name) 無法讀取（$($_.Exception.Message)），已略過。") }
  }
  if ($urls.Count -eq 0) { continue }
  Save-Jpeg $photos[0].FullName (Join-Path $caseOut 'thumb.jpg') $ThumbMax
  # 刪掉照片變少時留下的舊檔
  Get-ChildItem -LiteralPath $caseOut -File | Where-Object { $_.Name -ne 'thumb.jpg' -and $urls -notcontains "images/works/$id/$($_.Name)" } | Remove-Item

  $order = 9999
  $n = 0
  if ([int]::TryParse(([string]$info['排序'] -replace '\D', ''), [ref]$n)) { $order = $n }
  $works.Add([ordered]@{
    id       = $id
    name     = $name
    subtitle = [string]$info['副標']
    type     = [string]$info['類型']
    region   = [string]$region
    size     = [string]($info['坪數'] -replace '\s*坪$', '')
    style    = [string]$info['風格']
    year     = [string]$info['完工']
    desc     = [string]$info['說明']
    thumb    = "images/works/$id/thumb.jpg"
    photos   = @($urls)
    order    = $order
  })
}

# 移除已刪除案例的舊圖片
Get-ChildItem -LiteralPath $outRoot -Directory | Where-Object { -not $keepIds.ContainsKey($_.Name) } | Remove-Item -Recurse -Force

$sorted = @($works | Sort-Object @{ Expression = { $_.order } }, @{ Expression = { $_.year }; Descending = $true }, @{ Expression = { $_.name } })
$json = if ($sorted.Count) { ConvertTo-Json -InputObject $sorted -Depth 5 } else { '[]' }
$js = "// 這個檔案由 build-works.ps1 自動產生，請不要手動修改。`n// 產生時間：$(Get-Date -Format 'yyyy-MM-dd HH:mm')`nwindow.WORKS = $json;`n"
[System.IO.File]::WriteAllText((Join-Path $siteRoot 'works.js'), $js, (New-Object System.Text.UTF8Encoding($false)))

Write-Host ""
Write-Host "完成：共 $($sorted.Count) 個案例寫入 works.js"
if ($warnings.Count) {
  Write-Host ""
  Write-Host "需要注意："
  $warnings | ForEach-Object { Write-Host "  - $_" }
}
