# Runs inside Windows Sandbox, a Windows that has never seen the game. tools/clean.mjs starts it.
# C:\game is this checkout and C:\node the Node program, both read-only. C:\out takes the results.
$ErrorActionPreference = 'Stop'
$checks = [System.Collections.Generic.List[object]]::new()
function Add-Check([string]$what, [bool]$ok, [string]$note = '') {
  $checks.Add([ordered]@{ ok = $ok; what = $what; note = $note })
  "$(if ($ok) { 'ok  ' } else { 'FAIL' }) $what  $note" | Out-File C:\out\log.txt -Append -Encoding utf8
}
$product = (Get-Content -LiteralPath 'C:\game\src-tauri\tauri.conf.json' -Encoding UTF8 -Raw | ConvertFrom-Json).productName
function Get-Entry { Get-ItemProperty "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\$product" -ErrorAction SilentlyContinue }
function Get-WebView {
  $id = '{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
  foreach ($k in "HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\$id", "HKCU:\Software\Microsoft\EdgeUpdate\Clients\$id") {
    $v = (Get-ItemProperty $k -ErrorAction SilentlyContinue).pv
    if ($v -and $v -ne '0.0.0.0') { return $v }
  }
  ''
}
function Get-Saves([string]$dir) {
  if (-not (Test-Path $dir)) { return '' }
  (Get-ChildItem $dir -Recurse -File | Sort-Object FullName | ForEach-Object { "$($_.Name) $((Get-FileHash $_.FullName).Hash)" }) -join "`n"
}
try {
  $os = Get-CimInstance Win32_OperatingSystem
  $setup = Get-ChildItem 'C:\game\src-tauri\target\release\bundle\nsis' -Filter "${product}_*-setup.exe" | Sort-Object LastWriteTime | Select-Object -Last 1
  $home1 = "$env:LOCALAPPDATA\$product"
  $exe = "$home1\go-to-hell.exe"
  $data = "$env:APPDATA\com.verticalvania.game"
  Add-Check 'this Windows never had the game' (-not (Test-Path $home1) -and -not (Test-Path $data) -and -not (Get-Entry)) "$($os.Caption) $($os.Version), web view before: $(Get-WebView)"

  # Setup.
  $p = Start-Process $setup.FullName '/S' -PassThru -Wait
  Add-Check 'setup ends without an error' ($p.ExitCode -eq 0) "$($setup.Name), code $($p.ExitCode)"
  Add-Check 'the program is there' (Test-Path $exe)
  Add-Check 'Windows lists it among its programs' ([bool](Get-Entry)) "version $((Get-Entry).DisplayVersion)"
  Add-Check 'the start menu has it' ([bool](Get-ChildItem "$env:APPDATA\Microsoft\Windows\Start Menu\Programs" -Recurse -Filter "$product.lnk"))
  Add-Check 'the web view is present' ([bool](Get-WebView)) (Get-WebView)

  # A first start as a player would do it.
  $g = Start-Process $exe -PassThru
  Start-Sleep 25
  $g.Refresh()
  Add-Check 'it opens a window and answers' (-not $g.HasExited -and $g.MainWindowTitle -eq "Go to Hell : GOD Won't Follow" -and $g.Responding) $g.MainWindowTitle
  [void]$g.CloseMainWindow()
  Add-Check 'it ends when its window is closed' ($g.WaitForExit(20000))
  Add-Check 'it has a data folder' (Test-Path $data)

  # The whole desktop test, with a save folder of its own.
  Set-Location C:\out
  # cmd joins both streams. PowerShell would take a single warning for a failure.
  & cmd.exe /d /c "C:\node\node.exe C:\game\tools\desktop.ts ""$exe"" > C:\out\desktop.txt 2>&1"
  $code = $LASTEXITCODE
  Add-Check 'the desktop test passes' ($code -eq 0) (Get-Content C:\out\desktop.txt -Tail 1)

  # An update keeps the saves, and so does the uninstaller.
  New-Item -ItemType Directory -Force "$data\saves" | Out-Null
  Copy-Item 'C:\game\tools\fixtures\saves\*' "$data\saves" -Recurse -ErrorAction SilentlyContinue
  Set-Content "$data\saves\kept.txt" 'A save from before the update.'
  $before = Get-Saves "$data\saves"
  $p = Start-Process $setup.FullName '/S' -PassThru -Wait
  Add-Check 'setup over an older copy ends without an error' ($p.ExitCode -eq 0) "code $($p.ExitCode)"
  Add-Check 'the program is still there' (Test-Path $exe)
  Add-Check 'the update leaves the saves alone' ((Get-Saves "$data\saves") -eq $before)
  Start-Process "$home1\uninstall.exe" '/S' -Wait
  for ($i = 0; $i -lt 90 -and (Test-Path $exe); $i++) { Start-Sleep 1 }
  Start-Sleep 3
  $left = @(Get-ChildItem $home1 -Recurse -File -ErrorAction SilentlyContinue).Count
  Add-Check 'the uninstaller takes the program away' ($left -eq 0) "$left files left"
  Add-Check 'Windows no longer lists it' (-not (Get-Entry))
  Add-Check 'the start menu no longer has it' (-not (Get-ChildItem "$env:APPDATA\Microsoft\Windows\Start Menu\Programs" -Recurse -Filter "$product.lnk"))
  Add-Check 'the uninstaller leaves the saves alone' ((Get-Saves "$data\saves") -eq $before)
} catch {
  Add-Check 'the test runs to its end' $false "$_ $($_.ScriptStackTrace)"
}
ConvertTo-Json @($checks) -Depth 4 | Out-File C:\out\part.json -Encoding utf8
Move-Item C:\out\part.json C:\out\result.json -Force
