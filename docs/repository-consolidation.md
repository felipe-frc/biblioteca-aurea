# Consolidação do repositório

> Registro histórico. Os caminhos, scripts e restrições descritos abaixo refletem aquela intervenção. A arquitetura vigente e o saneamento de 19/12/2026 estão em [landing-architecture.md](landing-architecture.md) e [graphics-sanitation.md](graphics-sanitation.md).

Intervenção de 15 de dezembro de 2026.

## Base preservada

Após `git fetch origin`, a referência principal era `f52cfe8605a281a9fbc30e04a3a0fbb8bf64cd91` e a branch remota da Home era `7eb843dc2fb1f89073cd4f864be5328140cc8620`. O HEAD local era `62af36e7e3d933657515c0189227fe3d865386e5`, com vinte commits locais e alterações não publicadas.

Nenhum arquivo rastreado foi excluído ou renomeado nesta intervenção. As 34 exclusões que já existiam na árvore de trabalho foram mantidas sem restauração. Entre elas está `Biblioteca.Web/wwwroot/images/home-hero.png`, presente nas referências remotas. Essa exclusão anterior precisa de decisão antes da integração futura. O inventário completo está em [cleanup.json](../TestResults/consolidation/cleanup.json).

## Alterações

- `wwwroot/css/identity.css` centraliza as quatro faces locais, os tokens de família e as quatro cores institucionais. As duas folhas de estilo próprias importam essa identidade.
- Os fallbacks explícitos legados foram substituídos por `serif` e `monospace`. Os controles e páginas internas usam IBM Plex Mono e os títulos usam Cormorant Garamond.
- Os valores cromáticos existentes foram preservados, incluindo as cores específicas da Home, das categorias e dos materiais. Somente valores institucionais idênticos receberam aliases.
- Foram removidas duas conexões antecipadas ao Google Fonts no layout interno, que usa arquivos locais.
- O build conserva bundles rastreados ou presentes no histórico Git disponível. A limpeza automática fica limitada a bundles locais sem essa proteção.
- Foram excluídos 197 arquivos descartáveis locais, cerca de 356 MB. Incluem coberturas e relatórios intermediários, capturas antigas, scripts temporários de inspeção e logs históricos. Diretórios vazios resultantes também foram removidos. As chaves de proteção de dados, os assets externos originais e a galeria visual entregue foram preservados.
- Não houve remoção de dependências. Todas as quatro dependências npm continuam utilizadas. Não houve reorganização da arquitetura ou alteração do livro.

## Candidatos para intervenção futura

| Arquivo ou grupo | Encaminhamento |
| --- | --- |
| `wwwroot/css/home-v4.css` | Renomear para `home.css` quando autorizada a alteração do nome remoto protegido. |
| `scripts/inspect-reference.mjs` | Avaliar a retirada do laboratório da referência anterior e do comando npm `reference`. Foi preservado por pertencer à versão remota. |
| `DMMono-*` e `InstrumentSerif-*` em `wwwroot/fonts` na referência remota | Fontes substituídas na implementação atual. Já não estavam no checkout local. Registrar sua retirada na integração, incluindo as licenças correspondentes. |
| Bundles de cenas antigas e antigos modelos e mapas constantes de `deletedBefore` no inventário | Revisar as exclusões anteriores em conjunto com a aprovação da implementação atual. |

## Validação essencial

O build frontend passou. O build Release de `Biblioteca.sln` passou sem erros ou avisos. O teste `typography.spec.mjs` passou, verificando Home, Hero, Sobre, categorias, Catálogo e respostas dos recursos carregados.

A comparação antes/depois em 1440 e 390 pixels preservou tamanhos, pesos, itálicos, alturas de linha, espaçamentos e transformação de texto dos elementos de Categorias. O Chrome confirmou glifos renderizados pelas fontes locais oficiais e o carregamento das quatro faces. O arquivo de Cormorant apresenta o nome interno `Cormorant Garamond Light` e o nome PostScript `CormorantGaramond`, sem mudança do asset. Evidências em [fonts.json](../TestResults/consolidation/fonts.json).

`git diff --check` passou. Os módulos, assets e bundle exclusivos de Categorias permaneceram sem alterações. Nenhuma investigação gráfica ou medição de desempenho foi realizada nesta intervenção. Não houve commit, push, merge ou deploy.
