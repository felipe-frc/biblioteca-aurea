param([switch]$OfficializationComplete,[switch]$UniqueEvidencePreserved,[switch]$Execute)
$ErrorActionPreference='Stop'
$container='C:\Users\mfeli\OneDrive\Documentos\Projetos\C#\Sistema Biblioteca'
$official=Join-Path $container 'Biblioteca'
$worktree=Join-Path $container 'Biblioteca-referencia-62af36e'
$paths=@(
 (Join-Path $container 'Biblioteca-candidata'),
 (Join-Path $container 'Biblioteca-candidata-acervo'),
 (Join-Path $container 'Checkpoint-20261219-saneamento'),
 (Join-Path $container 'Skills-Graficas-Review'),
 'C:\Users\mfeli\OneDrive\Documentos\Projetos\C#\Biblioteca-Arquivo-Diagnosticos',
 'C:\Users\mfeli\OneDrive\Documentos\Projetos\C#\Biblioteca-backup-20261218-184910'
)
# A candidata aprovada e o checkpoint ficam preservados até a regularização remota.
# Antes de usar -UniqueEvidencePreserved, integrar ou preservar cada arquivo único
# do inventário auxiliary-inventory.json, inclusive as skills da pasta de revisão.
if(-not $Execute){$paths;"git -C `"$official`" worktree remove -- `"$worktree`"";return}
if(-not ($OfficializationComplete -and $UniqueEvidencePreserved)){throw 'Regularização remota e preservação das evidências únicas são pré-condições'}
foreach($path in $paths){
  $absolute=[IO.Path]::GetFullPath($path)
  if($absolute -eq $official -or $absolute -notin $paths){throw 'Destino não permitido'}
  if(Test-Path -LiteralPath $absolute){
    $resolved=(Resolve-Path -LiteralPath $absolute).Path
    if($resolved -ne $absolute){throw 'Destino redirecionado'}
    Remove-Item -LiteralPath $resolved -Recurse -Force
  }
}
git -C $official worktree remove -- $worktree
if($LASTEXITCODE -ne 0){throw 'Worktree preservado pelo Git: revisar alterações únicas; não usar --force automaticamente'}
