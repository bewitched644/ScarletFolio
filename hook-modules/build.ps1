$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$scarlet = Join-Path $root "ScarletNX"
$clang = Join-Path $scarlet "deps\tools\llvm-mingw-20261006-ucrt-x86_64\bin\clang.exe"
$source = Join-Path $PSScriptRoot "src\origins_tuning.c"
$output = Join-Path $PSScriptRoot "origins_tuning.dll"
if (-not (Test-Path -LiteralPath $clang)) {
    throw "ScarletNX clang toolchain not found: $clang"
}
& $clang --target=x86_64-w64-windows-gnu -shared -O2 -Wall -Wextra `
    -I (Join-Path $scarlet "src") $source -o $output
if ($LASTEXITCODE -ne 0) {
    throw "origins_tuning.dll build failed"
}
Get-Item -LiteralPath $output | Select-Object FullName, Length, LastWriteTime
