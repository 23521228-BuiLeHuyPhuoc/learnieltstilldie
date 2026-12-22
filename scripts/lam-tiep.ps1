<#
  Trạm học: cho Claude (Opus) hoặc Codex làm lần lượt từng việc trong một file hàng việc, tự chạy tiếp khi hết lượt dùng.

  Cách chạy (PowerShell, ở thư mục repo):
    powershell -ExecutionPolicy Bypass -File scripts\lam-tiep.ps1                           # Claude, hàng việc docs\viec-lam-tiep.md
    powershell -ExecutionPolicy Bypass -File scripts\lam-tiep.ps1 -PermissionMode acceptEdits
    powershell -ExecutionPolicy Bypass -File scripts\lam-tiep.ps1 -Agent codex -Queue docs\viec-codex.md

  Mỗi vòng:
    - Agent làm MỘT mục "- [ ]" đầu tiên trong file hàng việc.
    - Làm xong thì đánh "- [x]" kèm một dòng kết quả. Không làm được thì đánh "- [!]" kèm lý do.
    - Gặp thông báo hết lượt dùng (usage limit, rate limit): script chờ tới giờ reset nếu đọc được giờ,
      không thì chờ -WaitMinutes phút, rồi làm lại đúng mục đó.
    - Dừng khi: hết mục "- [ ]", có file data\user\lam-tiep\STOP, quá -MaxRounds vòng,
      hoặc 3 vòng liền hàng việc không đổi (thường do agent không được phép sửa file).

  Quyền:
    - Script không tự nới quyền. Mặc định agent chạy theo cài đặt quyền của chính bạn.
    - Chạy không người trông thì lệnh nào cần hỏi quyền sẽ bị từ chối, và vòng đó không tiến.
    - Muốn agent tự sửa file thì tự chọn -PermissionMode (ví dụ acceptEdits).
    - Với Codex: tự chọn -CodexSandbox; tải file từ mạng cần sandbox có mạng.

  Nhật ký mỗi vòng nằm ở data\user\lam-tiep\ (đã gitignore).
#>
param(
  [ValidateSet('claude', 'codex')][string]$Agent = 'claude',
  [string]$Queue = '',
  [string]$PermissionMode = '',
  [string]$CodexModel = 'gpt-6.3-astra',
  [string]$CodexSandbox = '',
  [int]$WaitMinutes = 30,
  [int]$MaxRounds = 200
)

$ErrorActionPreference = 'Continue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8
$Repo = Split-Path -Parent $PSScriptRoot
Set-Location $Repo
if (-not $Queue) { if ($Agent -eq 'codex') { $Queue = 'docs\viec-codex.md' } else { $Queue = 'docs\viec-lam-tiep.md' } }
$QueuePath = Join-Path $Repo $Queue
$LogDir = Join-Path $Repo 'data\user\lam-tiep'
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
$StopFile = Join-Path $LogDir 'STOP'
$npm = Join-Path $env:APPDATA 'npm'
if ((Test-Path $npm) -and ($env:Path -notlike "*$npm*")) { $env:Path = $env:Path + ';' + $npm }

function Write-Log([string]$msg) {
  $line = (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '  ' + $msg
  Write-Host $line
  Add-Content -Path (Join-Path $LogDir 'tong.log') -Value $line -Encoding UTF8
}
function Get-Open() {
  if (-not (Test-Path $QueuePath)) { return @() }
  return @(Get-Content -Path $QueuePath -Encoding UTF8 | Where-Object { $_ -match '^\s*- \[ \]' })
}
# Số giây cần chờ khi hết lượt: đọc mốc reset nếu thông báo có ghi, không thì chờ mặc định
function Get-WaitSeconds([string]$out) {
  $m = [regex]::Match($out, 'limit reached\|(\d{10})')
  if ($m.Success) {
    $reset = [DateTimeOffset]::FromUnixTimeSeconds([long]$m.Groups[1].Value).LocalDateTime
    $s = [int]($reset - (Get-Date)).TotalSeconds + 60
    if ($s -gt 60) { return $s }
  }
  $m = [regex]::Match($out, '(?i)resets?\s+(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)')
  if ($m.Success) {
    $h = [int]$m.Groups[1].Value % 12
    if ($m.Groups[3].Value.ToLower() -eq 'pm') { $h += 12 }
    $min = 0
    if ($m.Groups[2].Success) { $min = [int]$m.Groups[2].Value }
    $t = (Get-Date).Date.AddHours($h).AddMinutes($min)
    if ($t -le (Get-Date)) { $t = $t.AddDays(1) }
    return [int]($t - (Get-Date)).TotalSeconds + 60
  }
  $m = [regex]::Match($out, '(?i)try again in\s+(\d+)\s*(second|minute|hour)')
  if ($m.Success) {
    $n = [int]$m.Groups[1].Value
    $u = $m.Groups[2].Value.ToLower()
    if ($u -eq 'hour') { return $n * 3600 + 60 }
    if ($u -eq 'minute') { return $n * 60 + 60 }
    return $n + 30
  }
  return $WaitMinutes * 60
}

$prompt = @"
Đọc AGENTS.md (và CLAUDE.md nếu có) trước, làm đúng quy tắc trong đó. Sau đó đọc file hàng việc $Queue.
Làm MỘT mục đầu tiên còn đánh dấu "- [ ]", làm kỹ và trọn vẹn, đúng phạm vi mục đó ghi.

Quy tắc:
- Làm trên nhánh tram-hoc-mvp. Không push, không merge main.
- Không ghi đè data/user/state.json hay data/user/vocab.json. Chạy thử server thì dùng TRAM_USER_DIR trỏ vào bản sao trong thư mục tạm, cổng khác 8777.
- Không chép đề, đáp án hay transcript sách vào repo. Không tải bản lậu của sách đang bán.
- Trước khi xong:
  - chạy node --check cho file js đã sửa
  - chạy mọi file trong tests/ và đọc từng dòng ✗
  - chạy node scripts/check-content.js
  - rồi commit (cuối commit ghi dòng Co-Authored-By theo hướng dẫn của công cụ).

Xong thì sửa dòng của mục đó thành "- [x]" và thêm ngay dưới một dòng "  - Kết quả: ..." (commit, file, đã kiểm gì).
Không làm được thì đánh "- [!]" kèm lý do. Chỉ làm một mục rồi dừng.
"@

$round = 0
$stuck = 0
$fails = 0
Write-Log ("Bắt đầu: agent=$Agent, hàng việc=$Queue, còn " + (Get-Open).Count + ' mục')
while ($true) {
  if (Test-Path $StopFile) { Write-Log 'Có file STOP, dừng.'; break }
  $open = Get-Open
  if ($open.Count -eq 0) { Write-Log 'Hết mục "- [ ]" trong hàng việc, dừng.'; break }
  if ($round -ge $MaxRounds) { Write-Log "Đủ $MaxRounds vòng, dừng."; break }
  $round++
  $before = (Get-FileHash -Path $QueuePath).Hash
  $log = Join-Path $LogDir ('vong-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + $Agent + '.log')
  Write-Log ("Vòng $round · mục: " + $open[0].Trim())
  if ($Agent -eq 'claude') {
    $cargs = @('-p', $prompt, '--model', 'opus', '--output-format', 'text')
    if ($PermissionMode) { $cargs += @('--permission-mode', $PermissionMode) }
    $out = (& claude @cargs 2>&1 | Out-String)
  } else {
    $cargs = @('exec', '-m', $CodexModel, '-C', $Repo)
    if ($CodexSandbox) { $cargs += @('-s', $CodexSandbox) }
    $cargs += @($prompt)
    $out = (& codex @cargs 2>&1 | Out-String)
  }
  $code = $LASTEXITCODE
  Set-Content -Path $log -Value $out -Encoding UTF8
  if ($out -match '(?i)usage limit|rate limit|limit reached|hit your limit|out of (extra )?usage|quota|try again in|\b429\b') {
    $w = Get-WaitSeconds $out
    Write-Log ('Hết lượt dùng, chờ ' + [math]::Round($w / 60) + ' phút rồi làm lại mục này.')
    $round--
    Start-Sleep -Seconds $w
    continue
  }
  if ($code -ne 0) {
    $fails++
    Write-Log "Lỗi (mã $code), xem $log. Lỗi liên tiếp: $fails."
    if ($fails -ge 5) { Write-Log 'Lỗi 5 lần liền, dừng.'; break }
    Start-Sleep -Seconds 120
    continue
  }
  $fails = 0
  if ((Get-FileHash -Path $QueuePath).Hash -eq $before) {
    $stuck++
    Write-Log "Hàng việc không đổi sau vòng này ($stuck/3). Xem $log."
    if ($stuck -ge 3) { Write-Log 'Ba vòng liền không tiến (thường do agent không được phép sửa file: thử -PermissionMode acceptEdits). Dừng.'; break }
  } else { $stuck = 0 }
}
Write-Log ('Kết thúc. Còn ' + (Get-Open).Count + ' mục chưa làm.')
