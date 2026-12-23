param([Parameter(Mandatory)][string]$Artifact, [switch]$ValidateOnly)
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$false
function Invoke-Azure([string[]]$Arguments) {
    $result = & az @Arguments
    if ($LASTEXITCODE -ne 0) { throw "Azure CLI operation failed: $($Arguments[0]) $($Arguments[1]) (exit $LASTEXITCODE)" }
    return $result
}
$root=(Resolve-Path -LiteralPath $Artifact).Path
foreach($file in @('Biblioteca.Web.dll','Biblioteca.Web.runtimeconfig.json','Biblioteca.Web.deps.json','appsettings.json')) {
    if(-not (Test-Path -LiteralPath (Join-Path $root $file))){throw "Missing published artifact: $file"}
}
$runtimeConfig=Get-Content -LiteralPath (Join-Path $root 'Biblioteca.Web.runtimeconfig.json') -Raw | ConvertFrom-Json
if($runtimeConfig.runtimeOptions.tfm -ne 'net10.0'){throw 'Published artifact must target .NET 10'}
$runtime=Invoke-Azure @('webapp','config','show','-g','biblioteca-central-rg','-n','biblioteca-aurea','--query','netFrameworkVersion','-o','tsv')
if($runtime.Trim() -notlike 'v10*'){throw 'App Service must use .NET 10'}
$settings=Invoke-Azure @('webapp','config','appsettings','list','-g','biblioteca-central-rg','-n','biblioteca-aurea','-o','json') | ConvertFrom-Json
# Respect the production override; absent override uses the shipped appsettings.json.
foreach($entry in $settings){
    if($entry.name -in @('ASPNETCORE_ENVIRONMENT','DOTNET_ENVIRONMENT') -and $entry.value -ne 'Production'){throw 'App Service environment must be Production'}
    if($entry.name -in @('Database__ApplyMigrationsOnStartup','BootstrapAdmin__ResetExistingPassword') -and $entry.value -eq 'true'){throw 'Production must not apply startup migrations or reset administrator passwords'}
}
$url=@($settings | Where-Object name -in @('PublicSiteUrl','PublicSiteUrl__'))
if($url.Count -gt 0){$env:PublicSiteUrl=$url[0].value}
$effectiveUrl=$env:PublicSiteUrl
if($null -eq $effectiveUrl){$effectiveUrl=(Get-Content -LiteralPath (Join-Path $root 'appsettings.json') -Raw | ConvertFrom-Json).PublicSiteUrl}
$origin=$null
if(-not [Uri]::TryCreate($effectiveUrl,[UriKind]::Absolute,[ref]$origin) -or $origin.Scheme -ne 'https' -or $origin.AbsolutePath -ne '/' -or $origin.UserInfo -or $origin.Query -or $origin.Fragment){throw 'Invalid effective production PublicSiteUrl'}
$productionConnection=Invoke-Azure @('webapp','config','connection-string','list','-g','biblioteca-central-rg','-n','biblioteca-aurea','--query',"[?name=='DefaultConnection'].value | [0]",'-o','tsv')
if([string]::IsNullOrWhiteSpace($productionConnection)){throw 'Production DefaultConnection is missing'}
Write-Host "::add-mask::$productionConnection"
$connection=$env:AZURE_SQL_MIGRATION_CONNECTION
if([string]::IsNullOrWhiteSpace($connection)){$connection=$productionConnection}
Write-Host "::add-mask::$connection"
$env:Deployment__ExpectedConnection=$productionConnection
$env:Deployment__RequireSqlServer='true'
$env:ASPNETCORE_ENVIRONMENT='Production'
$env:DOTNET_ENVIRONMENT='Production'
$env:BootstrapAdmin__ResetExistingPassword='false'
$rule="gha-migrate-$env:GITHUB_RUN_ID-$env:GITHUB_RUN_ATTEMPT"
$attempted=$false
Push-Location -LiteralPath $root
try {
    $ip=(Invoke-RestMethod -Uri 'https://api.ipify.org' -TimeoutSec 15).Trim()
    $parsed=$null
    if(-not [Net.IPAddress]::TryParse($ip,[ref]$parsed) -or $parsed.AddressFamily -ne [Net.Sockets.AddressFamily]::InterNetwork){throw 'Runner IPv4 could not be determined'}
    # Mark before the request: cleanup also runs after an ambiguous create failure.
    if($env:GITHUB_OUTPUT){"rule_name=$rule" | Out-File -LiteralPath $env:GITHUB_OUTPUT -Append}
    $attempted=$true
    & az sql server firewall-rule create -g biblioteca-central-rg --server biblioteca-central-server -n $rule --start-ip-address $ip --end-ip-address $ip --output none
    if($LASTEXITCODE -ne 0){Write-Warning 'Temporary firewall rule unavailable; verifying actual SQL access using existing rules.'}
    $dbStatus = (& az sql db show -g biblioteca-central-rg -s biblioteca-central-server -n biblioteca-central-db --query status -o tsv 2>$null)
    if($LASTEXITCODE -eq 0 -and -not [string]::IsNullOrWhiteSpace($dbStatus)){
        Write-Host "Observed Azure SQL database status before validation: $($dbStatus.Trim())"
    }
    $dnsWatch = [Diagnostics.Stopwatch]::StartNew()
    $resolvedIps = [Net.Dns]::GetHostAddresses('biblioteca-central-server.database.windows.net')
    $dnsWatch.Stop()
    $tcpWatch = [Diagnostics.Stopwatch]::StartNew()
    $tcpClient = New-Object Net.Sockets.TcpClient
    try {
        $tcpClient.Connect('biblioteca-central-server.database.windows.net', 1433)
    } finally {
        $tcpClient.Dispose()
    }
    $tcpWatch.Stop()
    Write-Host "Pre-flight network check: DNS=$($dnsWatch.ElapsedMilliseconds)ms ($($resolvedIps.Count) addr), TCP:1433=$($tcpWatch.ElapsedMilliseconds)ms"
    $candidates = New-Object System.Collections.Generic.List[string]
    $candidates.Add($productionConnection)
    if (-not [string]::Equals($connection, $productionConnection, [StringComparison]::Ordinal)) {
        $candidates.Add($connection)
    }
    foreach($candidate in $candidates) {
        $env:ConnectionStrings__DefaultConnection=$candidate
        & dotnet ./Biblioteca.Web.dll --validate-deployment
        if($LASTEXITCODE -ne 0){throw 'Production configuration or authenticated SQL connectivity failed; migrations were not started'}
    }
    if($ValidateOnly){Write-Host 'SQL connectivity validated; migrations skipped.'; return}
    $env:ConnectionStrings__DefaultConnection=$connection
    & dotnet ./Biblioteca.Web.dll --migrate-only
    if($LASTEXITCODE -ne 0){throw 'Controlled migrations failed; deployment blocked'}
} finally {
    Pop-Location
    if($attempted) {
        $existing=Invoke-Azure @('sql','server','firewall-rule','list','-g','biblioteca-central-rg','--server','biblioteca-central-server','--query',"[?name=='$rule'].name",'-o','tsv')
        if($existing){$null=Invoke-Azure @('sql','server','firewall-rule','delete','-g','biblioteca-central-rg','--server','biblioteca-central-server','-n',$rule,'--output','none')}
    }
}
