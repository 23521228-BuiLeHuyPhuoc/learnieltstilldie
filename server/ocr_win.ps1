# Nhan chu tieng Anh trong moi file PNG cua mot thu muc bang bo nhan chu co san trong Windows (khong can mang).
# Ghi file .txt cung ten canh anh. Thoat ma 3 khi may khong co bo nhan chu tieng Anh. (File nay chi viet ASCII vi PowerShell 5.1)
param([string]$dir)
$ErrorActionPreference = 'Stop'
try {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime
  $null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
  $null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
  $null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics, ContentType = WindowsRuntime]
  $null = [Windows.Globalization.Language, Windows.Globalization, ContentType = WindowsRuntime]
  $asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
  $eng = $null
  foreach ($l in 'en-US', 'en-GB') {
    if (-not $eng) { $eng = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage((New-Object Windows.Globalization.Language $l)) }
  }
} catch { [Console]::Error.WriteLine($_.Exception.Message); exit 3 }
if (-not $eng) { [Console]::Error.WriteLine('khong co bo nhan chu tieng Anh'); exit 3 }
function Wait-Op($op, $t) {
  $k = $asTask.MakeGenericMethod($t).Invoke($null, @($op))
  $k.Wait(-1) | Out-Null
  $k.Result
}
$utf8 = New-Object System.Text.UTF8Encoding $false
Get-ChildItem -LiteralPath $dir -Filter *.png | Sort-Object Name | ForEach-Object {
  $f = Wait-Op ([Windows.Storage.StorageFile]::GetFileFromPathAsync($_.FullName)) ([Windows.Storage.StorageFile])
  $s = Wait-Op ($f.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
  $dec = Wait-Op ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($s)) ([Windows.Graphics.Imaging.BitmapDecoder])
  $bmp = Wait-Op ($dec.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
  $r = Wait-Op ($eng.RecognizeAsync($bmp)) ([Windows.Media.Ocr.OcrResult])
  [System.IO.File]::WriteAllText([System.IO.Path]::ChangeExtension($_.FullName, '.txt'), (($r.Lines | ForEach-Object { $_.Text }) -join "`n"), $utf8)
  $bmp.Dispose()
  $s.Dispose()
}
exit 0
