# Regularização histórica seletiva validada

Nenhum histórico oficial foi reescrito. O ensaio aprovado está em `C:\Users\mfeli\OneDrive\Documentos\ChatGPT\Biblioteca\history-selective.git`. O ensaio inicial amplo foi descartado como plano de execução porque alterava referências desnecessárias.

## Escopo e impacto medido

O primeiro commit com o acervo retirado é `febcb9ae2788d6b5dbb2d458b3fd6c61167ecc37`. Foram identificados 148 blobs exclusivos ou versões de metadados/bundles contaminados. A seleção por identidade do blob abrange também cópias e renomeações com os mesmos bytes. `history-inventory.json` lista os caminhos, blobs e referências. Três arquivos compactados históricos foram inspecionados; não contêm caminhos do acervo antigo. O ZIP dos sete livros de categorias é compartilhado e foi preservado.

O ensaio limitado ao intervalo desde esse commit reescreveu 31 commits, preservando mensagens (inclusive referências textuais a SHAs antigos), autoria, datas e topologia, sem podar commits vazios. Assinaturas dos commits reescritos deixam de validar e precisam de nova assinatura, se exigida. Todos os 148 blobs ficaram ausentes das referências alcançáveis do clone e os 112 arquivos alterados/adicionados aprovados conferem por SHA-256, incluindo as 105 texturas. As 41 referências sem contaminação permaneceram com o mesmo SHA; nenhuma tag ou release existente foi afetada. Código-fonte não incluído na lista de blobs permanece intacto.

Mapeamentos exatos do ensaio estão em `history-ref-map.txt` e `history-commit-map.txt`. A branch oficial integrada em `2ab7c9bf944c61b38928ec317a5563054654abb6` tornou-se `d3a985863b973e6c724337d9d10d3eedb5ccca2c`. O arquivo histórico local `archive/graphics-before-integration-20261220` também precisa de tratamento. A referência remota atualmente em `31a0e77` tornou-se `41d9ff430c335052f2cfc90e0933c6b22bd488bf`. Commits posteriores de documentação exigem regenerar o mapa antes de qualquer envio.

## Reprodução local (PowerShell)

Use um diretório novo e inexistente. `git-filter-repo` 2.47.0 está disponível como ferramenta isolada em `C:\Users\mfeli\OneDrive\Documentos\ChatGPT\Biblioteca\history-tool`; não integra as dependências da aplicação.

```powershell
$official='C:\Users\mfeli\OneDrive\Documentos\Projetos\C#\Sistema Biblioteca\Biblioteca'
$tools='C:\Users\mfeli\OneDrive\Documentos\ChatGPT\Biblioteca'
$trial=Join-Path $tools 'history-final-review.git'
if(Test-Path -LiteralPath $trial){throw 'O destino precisa ser novo'}
git clone --mirror --no-hardlinks $official $trial
git --git-dir=$trial fetch --no-tags $official HEAD:refs/heads/validation-integrated
Set-Location -LiteralPath $trial
$env:PYTHONPATH=Join-Path $tools 'history-tool'
python -m git_filter_repo --force --strip-blobs-with-ids "$official/docs/history-regularization/old-blobs.txt" --prune-empty never --prune-degenerate never --preserve-commit-hashes --preserve-commit-encoding --refs 'febcb9ae^..refs/heads/archive/graphics-before-integration-20261220' 'febcb9ae^..refs/heads/feat/graphics-engine-reconstruction' 'febcb9ae^..refs/remotes/origin/feat/graphics-engine-reconstruction' 'febcb9ae^..refs/heads/validation-integrated'
$env:HISTORY_REPO=$trial
python "$official/docs/history-regularization/verify_history.py"
git fsck --full
```

O uso de `--refs` é intencional: evita reserializar os ancestrais limpos e as tags não afetadas. Reexecutar o inventário se o remoto avançar ou surgir outra cópia transformada; o inventário cobre os objetos disponíveis na consulta realizada, não objetos privados da plataforma. Não executar `push --mirror`.

## Operações remotas futuras, somente após autorização específica

Após atualizar o clone e revisar os novos mapas, confirmar por `git ls-remote` que a branch ainda está no SHA esperado. O comando abaixo é um modelo executável condicionado à autorização, não foi executado:

```powershell
git --git-dir=$trial push --force-with-lease=refs/heads/feat/graphics-engine-reconstruction:31a0e7704e353f4e0e12ebd6113c8bc8795b4e35 https://github.com/felipe-frc/biblioteca-aurea.git refs/heads/feat/graphics-engine-reconstruction:refs/heads/feat/graphics-engine-reconstruction
```

Se o SHA remoto mudar, parar e recalcular o plano. Não enviar a referência `validation-integrated` nem arquivos históricos locais como branches remotas. As tags e releases existentes permanecem como estão. O PR #12 está aberto, com base `main` em `f52cfe8605a281a9fbc30e04a3a0fbb8bf64cd91` e head em `31a0e77`: a substituição da branch altera seus SHAs, exige nova avaliação dos diffs e invalida aprovações/checks ligados aos commits anteriores. Referências internas `refs/pull`, inclusive merge sintético, não podem ser eliminadas por um push comum; é necessário consultar o suporte do GitHub quando a remoção dessa retenção for exigida.

Caches, objetos sem referências, forks, clones e downloads externos podem reter conteúdo. O ensaio não comprova eliminação física na plataforma e não promete remoção de cópias externas. A limpeza de arquivos na árvore ativa foi realizada independentemente dessa regularização.
