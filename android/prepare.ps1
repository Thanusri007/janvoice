$ErrorActionPreference = 'Stop'
$build = Join-Path $PSScriptRoot 'build'
New-Item -ItemType Directory -Force -Path $build | Out-Null
function Get-JanVoiceAsset([string]$url, [string]$name) {
    $path = Join-Path $build $name
    if (Test-Path -LiteralPath $path) {return}
    curl.exe -fsSL --retry 3 $url -o "$path.part"
    if ($LASTEXITCODE -ne 0) {throw "Download failed for $name"}
    Move-Item -LiteralPath "$path.part" -Destination $path
}
if (-not (Test-Path -LiteralPath "$build/whisper.cpp")) {
    git clone --depth 1 --branch v1.8.3 https://github.com/ggml-org/whisper.cpp.git "$build/whisper.cpp"
    if ($LASTEXITCODE -ne 0) {throw 'Could not fetch whisper.cpp'}
}
if (-not $env:JANVOICE_NDK -and -not (Test-Path -LiteralPath "$build/android-ndk-r28c")) {
    Get-JanVoiceAsset 'https://dl.google.com/android/repository/android-ndk-r28c-windows.zip' 'ndk.zip'
    tar.exe -xf "$build/ndk.zip" -C $build
    if ($LASTEXITCODE -ne 0) {throw 'Could not extract the Android NDK'}
}
Get-JanVoiceAsset 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base-q5_1.bin' 'ggml-base-q5_1.bin'
Get-JanVoiceAsset 'https://raw.githubusercontent.com/openai/whisper/main/LICENSE' 'whisper-LICENSE.txt'
Get-JanVoiceAsset 'https://raw.githubusercontent.com/unicode-org/cldr/main/LICENSE' 'CLDR-LICENSE.txt'
foreach ($code in 'te','en','hi','kn','gu','ml','ta','mr') {
    Get-JanVoiceAsset "https://raw.githubusercontent.com/unicode-org/cldr/main/common/subdivisions/$code.xml" "$code.xml"
}
