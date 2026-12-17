# nightly backup, Windows setup. Run once in PowerShell:  powershell -ExecutionPolicy Bypass -File install-windows.ps1
# (run it again to update: pressing return at the key keeps the one already saved)
# - asks for the site's address (https only: the key is sent to it)
# - asks for the download key (admin tools -> backup -> make download key) and keeps it encrypted to your Windows account
# - asks where the copies go (a folder, or a folder on an external drive)
# - checks every hour and saves at most one copy a day, so a night the PC was off or the drive was unplugged
#   is caught up the next time it can.
# - keeps each copy 30 days, then deletes it, the same as the site's own nightly copies. only a file named backup-YYYY-MM-DD.json.gz
#   (or backup-YYYY-MM-DD.json.gz.enc, a sealed one) in the chosen folder is ever deleted, by the date in its name; any other file or folder there is left alone.
# - once encrypted backups are turned on in admin tools, the copies are sealed (.enc): they stay sealed here, and open only with the key file saved when they were
#   turned on (node tools/backup/decrypt.js).
$ErrorActionPreference = 'Stop'
$dir = Join-Path $env:APPDATA 'site backup'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$keyFile = Join-Path $dir 'key.txt'
$site = Read-Host "the site's address (https://example.com)"
$site = $site.TrimEnd('/')
if ($site -notmatch '^https://[A-Za-z0-9.-]+$') { Write-Host "that doesn't look like a site's address (https://example.com)"; exit 1 }
$have = Test-Path $keyFile
$prompt = 'download key'; if ($have) { $prompt = 'download key (return keeps the one already saved)' }
$sec = Read-Host $prompt -AsSecureString
$keep = $false
if ($sec.Length -eq 0 -and $have) { $keep = $true } else {
  $plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
  if ($plain.Length -ne 64) { Write-Host "that doesn't look like a download key (it's 64 characters: admin tools -> backup -> make download key)"; exit 1 }
}
$default = Join-Path $env:USERPROFILE 'site backups'
$dest = Read-Host "save copies in [$default]"; if (-not $dest) { $dest = $default }

# copies are kept 30 days, then deleted: say so, and say how many already there would go now, before anything is changed
$cut = (Get-Date).AddDays(-30).ToString('yyyy-MM-dd')
$old = @(Get-ChildItem -LiteralPath $dest -File -Filter 'backup-*.json.gz*' -ErrorAction SilentlyContinue | Where-Object { $_.Name -match '^backup-(\d{4}-\d{2}-\d{2})\.json\.gz(\.enc)?$' -and [string]::CompareOrdinal($Matches[1], $cut) -le 0 -and -not ($_.Attributes -band [IO.FileAttributes]::ReparsePoint) })
Write-Host "copies are kept for 30 days, then deleted, the same as the site's own nightly copies."
Write-Host "only files named backup-YYYY-MM-DD.json.gz or backup-YYYY-MM-DD.json.gz.enc in that folder are ever deleted."
if ($old.Count -gt 0) {
  $yes = Read-Host "$($old.Count) already in $dest are older than 30 days and would be deleted now. continue? [y/N]"
  if ($yes -notmatch '^[yY]') { Write-Host 'nothing was changed'; exit 1 }
}

if (-not $keep) { $sec | ConvertFrom-SecureString | Set-Content $keyFile }
@"
`$dest = '$($dest -replace "'", "''")'
`$site = '$site'

"@ + @'
$dir = Join-Path $env:APPDATA 'site backup'
$log = Join-Path $dir 'log.txt'
$root = [IO.Path]::GetPathRoot($dest); if (-not (Test-Path $root)) { exit 0 }   # external drive not plugged in: next hour
New-Item -ItemType Directory -Force -Path $dest | Out-Null
# copies are kept 30 days: a file named backup-YYYY-MM-DD.json.gz (or .json.gz.enc) dated 30 days back or earlier is deleted, so 30 are kept (today's and the 29 days
# before), the rule the site's own nightly copies follow.
# nothing else is touched (other names, folders, links). it runs only while today's copy is safely there, so days of failed saves never empty the folder
function Prune {
  try {
    $cut = (Get-Date).AddDays(-30).ToString('yyyy-MM-dd')
    $gone = @(Get-ChildItem -LiteralPath $dest -File -Filter 'backup-*.json.gz*' -ErrorAction Stop | Where-Object { $_.Name -match '^backup-(\d{4}-\d{2}-\d{2})\.json\.gz(\.enc)?$' -and [string]::CompareOrdinal($Matches[1], $cut) -le 0 -and -not ($_.Attributes -band [IO.FileAttributes]::ReparsePoint) })
    foreach ($p in $gone) { Remove-Item -LiteralPath $p.FullName -Force -ErrorAction Stop; Add-Content $log "$(Get-Date) deleted $($p.Name)" }
  } catch { Add-Content $log "$(Get-Date) could not delete old copies: $_" }
}
$f = Join-Path $dest ("backup-" + (Get-Date -Format 'yyyy-MM-dd') + ".json.gz")
foreach ($n in @($f, "$f.enc")) { if ((Test-Path $n) -and (Get-Item $n).Length -gt 0) { Prune; exit 0 } }
$sec = Get-Content (Join-Path $dir 'key.txt') | ConvertTo-SecureString
$key = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
try {
  $r = Invoke-WebRequest -UseBasicParsing -Uri "$site/api/backup" -Headers @{ Authorization = "Bearer $key" } -OutFile "$f.part" -TimeoutSec 300 -PassThru
  if (([string]$r.Headers['x-backup-encrypted']).Trim() -eq '1') {
    # a sealed copy (the site says so in a header) is checked as far as it can be without the private key: it starts with LBK1 or LBK2 and is more than its header
    $h = New-Object byte[] 4; $in = [IO.File]::OpenRead("$f.part"); $len = $in.Length; [void]$in.Read($h, 0, 4); $in.Close()
    if ($len -le 400 -or [Text.Encoding]::ASCII.GetString($h) -notin @('LBK1', 'LBK2')) { throw 'the sealed copy is not whole' }
    $t = "$f.enc"
  } else {
    $s = New-Object IO.Compression.GZipStream ([IO.File]::OpenRead("$f.part")), ([IO.Compression.CompressionMode]::Decompress)
    $s.CopyTo([IO.Stream]::Null); $s.Close()   # a whole, readable file before it counts
    $t = $f
  }
  Move-Item -Force "$f.part" $t
  Add-Content $log "$(Get-Date) saved $t"
} catch { Remove-Item -ErrorAction SilentlyContinue "$f.part"; Add-Content $log "$(Get-Date) failed: $_"; exit 1 }
Prune
'@ | Set-Content (Join-Path $dir 'backup.ps1')
$act = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument ('-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "' + (Join-Path $dir 'backup.ps1') + '"')
$trg = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Hours 1)
$set = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
Register-ScheduledTask -Force -TaskName 'site backup' -Action $act -Trigger $trg -Settings $set | Out-Null
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $dir 'backup.ps1')
# (the first copy runs here, to its end: today's file is the one that says it saved. an older copy already in the folder isn't today's)
$today = Join-Path $dest ("backup-" + (Get-Date -Format 'yyyy-MM-dd') + ".json.gz")
if (@($today, "$today.enc") | Where-Object { (Test-Path -LiteralPath $_) -and (Get-Item -LiteralPath $_).Length -gt 0 }) { Write-Host "done. today's copy is in: $dest" } else { Write-Host "set up, but the first copy didn't save. see: $(Join-Path $dir 'log.txt')" }
