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
& $python -B -c 'import av, pysubs2, numpy, PIL'
if ($LASTEXITCODE) { throw 'Media import failed.' }
