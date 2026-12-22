param([Parameter(Mandatory)][string]$Artifact)
$ErrorActionPreference='Stop'
$root=(Resolve-Path -LiteralPath $Artifact).Path
$temp=Join-Path ([IO.Path]::GetTempPath()) ('aurea-production-'+[guid]::NewGuid().ToString('N'))
$null=New-Item -ItemType Directory -Path $temp
$env:ASPNETCORE_ENVIRONMENT='Production';$env:DOTNET_ENVIRONMENT='Production'
$env:DataProtection__KeysDirectory=Join-Path $temp 'keys'
$env:BootstrapAdmin__ResetExistingPassword='false'
$env:BootstrapAdmin__Username='';$env:BootstrapAdmin__Password=''
if(-not $env:ConnectionStrings__DefaultConnection){$env:ConnectionStrings__DefaultConnection="Data Source=$(Join-Path $temp 'synthetic.db')"}
$process=$null
Push-Location -LiteralPath $temp
try {
    $env:PublicSiteUrl='http://invalid.example/'
    foreach($mode in @('--validate-deployment','--migrate-only','')){
        $output=& dotnet (Join-Path $root 'Biblioteca.Web.dll') --contentRoot $root $mode 2>&1
        if($LASTEXITCODE -eq 0 -or "$output" -notmatch 'PublicSiteUrl must'){throw "Invalid origin accepted in mode $mode"}
    }
    Remove-Item Env:PublicSiteUrl
    # From an unrelated directory, load the artifact's configuration explicitly.
    & dotnet (Join-Path $root 'Biblioteca.Web.dll') --contentRoot $root --migrate-only
    if($LASTEXITCODE -ne 0){throw 'Published Production migrator failed'}
    & dotnet (Join-Path $root 'Biblioteca.Web.dll') --contentRoot $root --validate-deployment
    if($LASTEXITCODE -ne 0){throw 'Published SQL preflight failed'}
    # Reapply to prove migrations are repeatable without recreating the database.
    & dotnet (Join-Path $root 'Biblioteca.Web.dll') --contentRoot $root --migrate-only
    if($LASTEXITCODE -ne 0){throw 'Repeated migrations failed'}
    $listener=[Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,0);$listener.Start();$port=$listener.LocalEndpoint.Port;$listener.Stop()
    $start=[Diagnostics.ProcessStartInfo]::new('dotnet');$start.WorkingDirectory=$root;$start.UseShellExecute=$false
    $start.CreateNoWindow=$true;$start.RedirectStandardOutput=$true;$start.RedirectStandardError=$true
    foreach($arg in @((Join-Path $root 'Biblioteca.Web.dll'),'--urls',"http://127.0.0.1:$port")){$start.ArgumentList.Add($arg)}
    $process=[Diagnostics.Process]::Start($start)
    $stdout=$process.StandardOutput.ReadToEndAsync();$stderr=$process.StandardError.ReadToEndAsync()
    $ready=$false
    for($n=0;$n -lt 40;$n++){
        if($process.HasExited){throw 'Published server exited before readiness'}
        try {$null=Invoke-WebRequest "http://127.0.0.1:$port/health/ready" -TimeoutSec 2;$ready=$true;break}catch{Start-Sleep -Milliseconds 500}
    }
    if(-not $ready){throw 'Published server did not become ready'}
    foreach($path in @('/health/live','/health/ready','/','/Catalogo','/api/v1/livros','/assets/home/acervo/manifest.json')){
        $response=Invoke-WebRequest "http://127.0.0.1:$port$path" -TimeoutSec 20
        if($response.StatusCode -ne 200){throw "Published endpoint failed: $path"}
    }
    Write-Host 'Published Production startup, migrations, configuration rejection, SQL and HTTP regression checks passed.'
} finally {
    if($process -and -not $process.HasExited){$process.Kill($true);$process.WaitForExit()}
    Pop-Location
    Remove-Item -LiteralPath $temp -Recurse -Force
}
