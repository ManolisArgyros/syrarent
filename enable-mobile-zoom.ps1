$ErrorActionPreference = 'Stop'
if (!(Test-Path './index.html') -or !(Test-Path './booking/index.html')) { throw 'Run from syrarent-static project root.' }
$old = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no'
$new = 'width=device-width, initial-scale=1.0'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$files = Get-ChildItem -File -Filter '*.html'
foreach ($dir in @('el','c','blog','v')) { if (Test-Path $dir) { $files += Get-ChildItem $dir -Recurse -File -Filter '*.html' } }
$count = 0
foreach ($file in $files) {
  $text = [System.IO.File]::ReadAllText($file.FullName)
  if ($text.Contains($old)) { [System.IO.File]::WriteAllText($file.FullName,$text.Replace($old,$new),$utf8); $count++ }
}
Write-Output "Updated viewport in $count HTML files."
