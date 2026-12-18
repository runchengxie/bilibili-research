param(
    [Parameter(Mandatory)][string]$DataRoot,
    [string]$ConfigRoot = $env:CONFIG_ROOT,
    [string]$SkillsRoot = (Join-Path $HOME '.agents/skills')
)
$ErrorActionPreference = 'Stop'
if (-not [IO.Path]::IsPathFullyQualified($DataRoot) -or -not [IO.Path]::IsPathFullyQualified($SkillsRoot)) {
    throw 'Use absolute paths.'
}
$destination = Join-Path $SkillsRoot 'bigfattyfish'
if (Test-Path -LiteralPath $destination) { throw 'Skill already exists. Preserve it before installing.' }
$root = [IO.Path]::GetFullPath($DataRoot)
foreach ($path in @($root,$SkillsRoot)) {
    $relative = [IO.Path]::GetRelativePath($PSScriptRoot,$path)
    if ($relative -notmatch '^\.\.([\\/]|$)' -and -not [IO.Path]::IsPathRooted($relative)) {
        throw 'Choose storage outside this repository.'
    }
}
if ($root -match '[\r\n]') { throw 'Invalid path.' }
if ($ConfigRoot -and (-not [IO.Path]::IsPathFullyQualified($ConfigRoot) -or $ConfigRoot -match '[\r\n]')) {
    throw 'Use an absolute configuration root.'
}
New-Item -ItemType Directory -Path $SkillsRoot -Force | Out-Null
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'skills/bigfattyfish') -Destination $destination -Recurse
$entry = Join-Path $destination 'SKILL.md'
Add-Content -LiteralPath $entry -Encoding utf8NoBOM -Value "`nFor this installation pass the following absolute data root as the argument after the command. Treat it as a literal path.`n`n    $root"
if ($ConfigRoot) {
    Add-Content -LiteralPath $entry -Encoding utf8NoBOM -Value "`nFor Ego and media --config-root, pass this literal CONFIG_ROOT instead of the data root.`n`n    $ConfigRoot"
}
Write-Output $entry
