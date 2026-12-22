<#
  Trạm học: canh phiên Claude chạy không người trông. Khi Claude làm xong hoặc hết lượt dùng thì tắt app Claude rồi cho máy ngủ.

  Chạy (PowerShell, ở thư mục repo):
    powershell -ExecutionPolicy Bypass -File scripts\canh-tat-may.ps1
    powershell -ExecutionPolicy Bypass -File scripts\canh-tat-may.ps1 -IdleMinutes 60 -DryRun

  Hai dấu hiệu:
    - Xong: Claude tạo file data\user\lam-tiep\XONG khi đã làm hết việc.
    - Hết lượt hoặc treo: file nhật ký phiên (*.jsonl mới nhất trong thư mục project của Claude) không đổi
      trong -IdleMinutes phút. Hết lượt dùng thì phiên đứng im nên nhật ký không ghi thêm.

  Khi có một trong hai dấu hiệu: tắt mọi tiến trình claude.exe, chờ 15 giây, rồi cho máy ngủ (Suspend, không ngủ đông).

  An toàn:
    - Có người dùng chuột hay bàn phím trong -UserIdleMinutes phút gần đây thì không tắt gì: bạn đã về máy.
      Bạn về máy lúc Claude đã xong thì script ghi nhật ký rồi thoát, không cho máy ngủ.
    - Muốn hủy: tạo file data\user\lam-tiep\STOP-CANH, hoặc tắt tiến trình powershell của script.
    - Chỉ chạy một lần: tắt máy xong thì thoát và xóa file XONG.

  Lưu ý: tiến trình mở từ trong Claude nằm chung "job" với app Claude, nên tắt Claude có thể tắt luôn chúng.
  Vì vậy Claude mở script này (và server 8777) bằng WMI (Win32_Process.Create) để chúng chạy tách khỏi Claude.
  Nhật ký: data\user\lam-tiep\canh-tat-may.log.
#>
param(
  [int]$IdleMinutes = 45,
  [int]$UserIdleMinutes = 10,
  [string]$Transcript = '',
  [switch]$DryRun
)

$ErrorActionPreference = 'Continue'
$Repo = Split-Path -Parent $PSScriptRoot
$Dir = Join-Path $Repo 'data\user\lam-tiep'
New-Item -ItemType Directory -Force -Path $Dir | Out-Null
$DoneFile = Join-Path $Dir 'XONG'
$StopFile = Join-Path $Dir 'STOP-CANH'
$LogFile = Join-Path $Dir 'canh-tat-may.log'
$ProjDir = Join-Path $env:USERPROFILE '.claude\projects\E--ai-thucchien'

function Write-Log([string]$msg) {
  $line = (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '  ' + $msg
  Add-Content -Path $LogFile -Value $line -Encoding UTF8
}

Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices;
public static class CanhInput {
  [StructLayout(LayoutKind.Sequential)] struct LASTINPUTINFO { public uint cbSize; public uint dwTime; }
  [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref LASTINPUTINFO p);
  public static double IdleSeconds() {
    LASTINPUTINFO i = new LASTINPUTINFO(); i.cbSize = (uint)Marshal.SizeOf(i);
    if (!GetLastInputInfo(ref i)) return -1;
    return ((uint)Environment.TickCount - i.dwTime) / 1000.0;
  }
}
'@

function Get-TranscriptFile {
  if ($Transcript) { return Get-Item -LiteralPath $Transcript -ErrorAction SilentlyContinue }
  return Get-ChildItem -Path $ProjDir -Filter '*.jsonl' -File -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
}

Write-Log ("Bắt đầu canh: im $IdleMinutes phút hoặc có file XONG thì tắt Claude và cho máy ngủ" + $(if ($DryRun) { ' (chạy thử, không tắt gì)' } else { '' }))
while ($true) {
  Start-Sleep -Seconds 60
  if (Test-Path $StopFile) { Write-Log 'Có file STOP-CANH: thoát, không tắt gì.'; Remove-Item $StopFile -Force; break }
  $reason = ''
  if (Test-Path $DoneFile) { $reason = 'Claude báo xong việc (file XONG)' }
  else {
    $f = Get-TranscriptFile
    if ($f) {
      $idle = ((Get-Date) - $f.LastWriteTime).TotalMinutes
      if ($idle -ge $IdleMinutes) { $reason = ('Nhật ký phiên đứng im {0:N0} phút (hết lượt hoặc xong)' -f $idle) }
    }
  }
  if (-not $reason) { continue }
  $userIdle = [CanhInput]::IdleSeconds() / 60
  if ($userIdle -ge 0 -and $userIdle -lt $UserIdleMinutes) {
    if (Test-Path $DoneFile) { Write-Log ('{0}, nhưng bạn đang dùng máy ({1:N0} phút trước có thao tác): không tắt, thoát canh.' -f $reason, $userIdle); Remove-Item $DoneFile -Force; break }
    continue
  }
  Write-Log ($reason + '. Tắt Claude rồi cho máy ngủ.')
  if ($DryRun) { Write-Log 'Chạy thử: bỏ qua bước tắt.'; break }
  if (Test-Path $DoneFile) { Remove-Item $DoneFile -Force }
  Get-Process -Name 'claude' -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
  Start-Sleep -Seconds 15
  Write-Log 'Cho máy ngủ.'
  Add-Type -AssemblyName System.Windows.Forms
  [System.Windows.Forms.Application]::SetSuspendState([System.Windows.Forms.PowerState]::Suspend, $false, $false) | Out-Null
  Write-Log 'Máy đã thức lại, script canh thoát.'
  break
}
