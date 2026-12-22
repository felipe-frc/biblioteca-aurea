param([Parameter(Mandatory)][string]$Artifact)
$ErrorActionPreference='Stop'
$global:aureaCase='';$global:aureaCalls=@();$global:aureaMigrated=$false;$global:aureaDeleted=$false
function az {
    $line=$args -join ' ';$global:aureaCalls+=,$line;$global:LASTEXITCODE=0
    if($line -match 'webapp config show'){if($global:aureaCase -eq 'runtime'){return 'v8.0'};return 'v10.0'}
    if($line -match 'appsettings list'){if($global:aureaCase -eq 'azure'){$global:LASTEXITCODE=42;return};return '[]'}
    if($line -match 'connection-string list'){return 'Server=synthetic;Database=synthetic;User Id=test;Password=not-a-real-secret;Encrypt=True'}
    if($line -match 'firewall-rule create' -and $global:aureaCase -eq 'create'){$global:LASTEXITCODE=1}
    if($line -match 'firewall-rule list'){return 'temporary-rule'}
    if($line -match 'firewall-rule delete'){$global:aureaDeleted=$true;if($global:aureaCase -eq 'cleanup'){$global:LASTEXITCODE=13}}
}
function Invoke-RestMethod {return '192.0.2.1'}
function dotnet {
    if((Get-Location).Path -ne (Resolve-Path $Artifact).Path){throw 'Wrong migrator working directory'}
    $global:LASTEXITCODE=0
    if($args -contains '--validate-deployment' -and $global:aureaCase -eq 'sql'){$global:LASTEXITCODE=9}
    if($args -contains '--migrate-only'){$global:aureaMigrated=$true;if($global:aureaCase -eq 'migration'){$global:LASTEXITCODE=7}}
}
foreach($scenario in @('success','runtime','azure','create','sql','migration','cleanup')){
    $global:aureaCase=$scenario;$global:aureaMigrated=$false;$global:aureaDeleted=$false;$failed=$false
    try {& (Join-Path $PSScriptRoot 'deploy-migrations.ps1') -Artifact $Artifact}catch{$failed=$true}
    $shouldFail=$scenario -notin @('success','create')
    if($failed -ne $shouldFail){throw "Wrong exit behavior: $scenario"}
    if($scenario -in @('sql','runtime','azure') -and $global:aureaMigrated){throw 'Migrations started after preflight failure'}
    if($scenario -in @('success','create','sql','migration','cleanup') -and -not $global:aureaDeleted){throw "Cleanup missing: $scenario"}
}
Write-Host 'Seven deployment orchestration regression scenarios passed.'

# Expected failure simulations must not become the test process exit code.
$global:LASTEXITCODE=0
