param([Parameter(Mandatory)][string]$DataRoot)
$ErrorActionPreference = 'Stop'
if (-not [IO.Path]::IsPathFullyQualified($DataRoot)) { throw 'Use an absolute data root.' }
$base = Join-Path ([IO.Path]::GetFullPath($DataRoot)) 'bigfattyfish'
for ($dir = [IO.DirectoryInfo]::new($base); $dir; $dir = $dir.Parent) {
    if (Test-Path -LiteralPath (Join-Path $dir.FullName '.git')) { throw 'Choose storage outside Git.' }
}
$venv = Join-Path $base 'media-env'
$python = Join-Path $venv 'Scripts/python.exe'
if (!(Test-Path -LiteralPath $python)) {
    uv venv --python 3.11 $venv
    if ($LASTEXITCODE) { throw 'Environment creation failed.' }
}
uv pip install --only-binary :all: --python $python -r (Join-Path $PSScriptRoot 'requirements.txt')
if ($LASTEXITCODE) { throw 'Dependency installation failed.' }
$model = Join-Path $base 'models/base'
$download = @"
import os, sys
if os.environ.get("ALL_PROXY","").startswith("socks") and os.environ.get("HTTPS_PROXY"):
    os.environ["ALL_PROXY"] = os.environ["HTTPS_PROXY"]
os.environ["HF_HUB_DISABLE_XET"] = "1"
from huggingface_hub import snapshot_download
snapshot_download("Systran/faster-whisper-base", revision="ebe41f70d5b6dfa9166e2c581c45c9c0cfc57b66",
                  local_dir=sys.argv[1], allow_patterns=["config.json","model.bin","vocabulary.txt","tokenizer.json"])
"@
$weights = Join-Path $model 'model.bin'
if (!(Test-Path $weights) -or !(Test-Path "$model/tokenizer.json") -or !(Test-Path "$model/config.json") -or !(Test-Path "$model/vocabulary.txt")) {
    & $python -c $download $model
    if ($LASTEXITCODE) { throw 'Whisper model download failed.' }
}
if ((Get-FileHash $weights).Hash -ne 'd01c3014881c9c6f3133c182f3d2887eb6ca1c789a7538c5c007196857a0a6a9') { throw 'Model checksum mismatch.' }
& $python -B -c 'import av, pysubs2, rapidocr_onnxruntime, faster_whisper, PIL'
if ($LASTEXITCODE) { throw 'Media import failed.' }
