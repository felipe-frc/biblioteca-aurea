# Biblioteca Áurea — saneamento gráfico integrado

> Registro histórico de 19 de dezembro. A implementação e o servidor descritos abaixo foram substituídos. Consulte a [homologação de 20 de dezembro](homologacao-grafica.md).

Candidata isolada em `../Biblioteca-candidata`, pronta para aprovação visual em **http://127.0.0.1:5140/**. A árvore original foi preservada; não houve commit, merge, push, deploy nem reescrita do Git. A referência `Biblioteca-referencia-62af36e` não foi alterada. A aprovação artística final pertence ao usuário.

## Resultado e decisões

Foram removidos **102 arquivos**, migrados **85 recursos** e consolidadas as camadas gráficas vigentes. O inventário público passou de **210.25 MB para 69.13 MB**, redução de **67.1%**. Há **285 arquivos públicos** e 261 referências de recursos resolvidas pelo auditor.

O inventário completo registra cada caminho, classificação, motivo, tamanho e SHA-256 em [resource-sanitation-inventory.json](resource-sanitation-inventory.json). Metadados regenerados após a migração possuem também o hash de destino. A lista `preservedPublic` cobre todos os recursos definitivos; `preservedDevelopment` registra fontes, ferramentas, skills, testes e documentação mantidos.

| Grupo | Classificação e fundamento |
| --- | --- |
| Ofélia | Removidos os recursos exclusivos ainda presentes e o extrator `prepare-binding.mjs`. A geometria procedural, materiais e controle atuais do Silver foram preservados. Cinco mapas neutros indispensáveis (`head`, `tail`, `fore`, `folds`, `gutter`) migraram conscientemente ao Silver com os mesmos bytes e procedência registrada. |
| Universos Literários | O markup canônico contém apenas as camadas aprovadas e URLs WebP. Foram retirados o overlay antigo de Clássicos, a tipografia frontal substituída do Infantojuvenil, placeholders de estrelas e reescritas de extensões/durações em runtime. CSS morto correspondente e SVGs sem consumidores foram removidos. |
| Estrelas | Polígonos e PNGs de preparação foram consolidados em `artwork-sources/categories`; o atlas público mantém 89 sprites. A máscara frontal e as máscaras de ouro permanecem por uso CSS comprovado. O preparador da capa Stellar foi adaptado à estrutura definitiva. |
| Acervo | As 35 obras permanecem. Capas originais e procedência foram migradas para `artwork-sources/acervo`; o manifesto público contém dados de renderização/navegação. A execução da fábrica para todas as obras, com/sem contracapa, confirmou exatamente os sete materiais preservados. Três materiais sem seleção e canais `height`/albedo nunca amostrados foram removidos. |
| CSS interno | Removidos 140 seletores e dois keyframes da landing antiga. Os ramos compartilhados `inner-*`, `crud-*`, utilitários e notificações foram preservados. `site.css`: 49.711 → 33.047 bytes. |
| Fontes e imagens | Retiradas Source Serif substituídas, imagens institucionais antigas, ícones sem consumidores e texturas de papel órfãs. Fontes oficiais atuais, licenças, arte aprovada e fontes de reprodução permanecem. |
| Bibliotecas | Mantidas as quatro dependências npm efetivamente usadas: Three.js, Playwright, esbuild e pngjs. Bootstrap, jQuery e validação permanecem nos arquivos minificados consumidos pelos layouts, com licenças. Variantes, plugins não usados e sourcemaps antigos saíram da web. Dependências .NET e backend foram preservados. |
| Build | Removidos o laboratório `inspect-reference.mjs`, seu comando npm e o reparo pontual `repair-category-edges.mjs`. Geradores atuais, medição e preparação artística necessária permanecem. Pillow já era utilizado; sua versão foi explicitada em `requirements-build.txt`, sem nova dependência npm. |
| Metadados de desenvolvimento | Manifests de bundles/cache de prévias e ilustração fonte `reader.webp` saíram da raiz pública. A galeria antiga foi posteriormente retirada na consolidação definitiva; o inventário vigente e seus comprovantes estão em `artwork-sources/acervo`. |
| Distribuição | Bundles fora do grafo são fisicamente eliminados. O gate verifica hashes de fontes/receitas e todo `wwwroot`, resolve referências e rejeita arquivos extras. `.NET publish`, Docker e pipeline Azure verificam os artefatos; CI instala Chromium/Python/Pillow antes do build. |

A coexistência de CSS, WAAPI, SMIL e Canvas nos universos não provou duplicidade de controle: eles governam propriedades e efeitos complementares. Foram preservados o Canvas e os overlays de Aventura, a distorção de calor de Ficção e os acabamentos individuais. Nenhuma biblioteca ou tecnologia gráfica nova foi introduzida. A arquitetura vigente está em [landing-architecture.md](landing-architecture.md).

## Causas confirmadas

1. O runtime do Silver ainda buscava cinco mapas neutros no diretório Ofélia. A migração eliminou essa dependência física e funcional, com versionamento dos mapas incorporado ao conteúdo do Silver.
2. Camadas de versões anteriores permaneciam no markup/CSS, embora fossem removidas antes da montagem; outros dados necessários apenas ao atlas estavam no módulo de runtime. A fonte canônica e a separação de build eliminaram esses resíduos.
3. A raiz pública acumulava fontes de preparação, originais, variantes de vendors e artefatos sem consumidores. O SDK publicava esse conteúdo por padrão. A candidata removeu/migrou os arquivos e passou a verificar o conteúdo real do pacote.
4. A folha interna ainda continha a antiga landing completa. Seus seletores não aparecem no Razor/JavaScript atual; a comparação de estilos confirmou a remoção sem alteração das páginas internas.
5. A documentação de consolidação descrevia uma regra de retenção de bundles já superada pelo build existente. Foi marcada como histórica e substituída pela descrição do mecanismo atual.

## Validações

- Build frontend final aprovado; nenhuma referência ausente ou bundle excedente. CSS, páginas editoriais, prévias e atlas foram regenerados e o build subsequente reutilizou o cache coerente.
- Build .NET limpo aprovado sem avisos/erros. A compilação final e a publicação também passaram; houve um aviso NU1900 porque o serviço remoto de advisories NuGet estava inacessível. Isso não equivale a uma auditoria de vulnerabilidades concluída.
- **385/385 testes .NET aprovados** com chaves de teste isoladas. A primeira rodada teve quatro falhas por permissão no diretório de chaves padrão; nenhuma alteração de backend foi usada para contornar o problema. Evidência: `TestResults/sanitation/dotnet/sanitation-isolated.trx`.
- **24 cenários de navegador cobertos**: 21 passaram na rodada inicial e três passaram na reexecução após corrigir testes com porta fixa e referências aos PNGs migrados. Incluem Hero/PBR, abertura/virada, sete efeitos, colisões, teclado, touch emulado, mobile, F5, âncoras, voltar/avançar, assinatura, acervo, movimento reduzido, fallback sem JS/WebGL, perda de contexto, fontes e CSP. A rodada inicial teve encerramento manual do wrapper após os 24 resultados; suas traces/capturas foram preservadas fora da candidata. O JSON da reexecução registra 3/3 sem falhas.
- Gate de pacote aprovado em fixture isolada: textura alterada, receita alterada, asset ausente e bundle excedente foram todos rejeitados; fixture restaurada voltou a passar.
- **Oito comparações de estilos calculados sem diferenças**: Catálogo/Login em 320, 390, 820 e 1440 px, incluindo pseudo-elementos. A comparação usa contexto de fixture separado; o monitoramento principal manteve CSP aplicada.
- Pacote publicado: **476 arquivos, 191.12 MB**, com 285 assets e **92 variantes Brotli/Gzip** validadas por descompressão idêntica. Zero arquivos proibidos ou conteúdos antigos. Evidência: `TestResults/sanitation/publish-audit.json`.
- Navegador sobre o pacote publicado: zero erros JS/console, falhas de requisição, overflow mobile e requisições Ofélia. A versão anterior fez 10 requisições Ofélia no mesmo percurso de duas navegações.
- Rede limitada a 400.000 bytes/s e 150 ms: navegação e prévia disponíveis antes do 3D; cena pronta em 34.95 s, sem erros.

## Desempenho medido e limites

Chrome, Windows, WebGL2/ANGLE Direct3D11 em Intel UHD Graphics; 1440 × 900, DPR 1, perfis temporários independentes e execução serial. Cache HTTP frio/quente; caches do SO/driver não foram expurgados. Há uma amostra de startup por versão e séries curtas por interação; os números não certificam desempenho universal nem causalidade.

| Métrica | Histórica | Antes | Candidata |
| --- | ---: | ---: | ---: |
| `aurea:ready` frio | 2.702 s | 2.991 s | 2.073 s |
| `aurea:ready` quente | 2.138 s | 2.753 s | 1.848 s |
| Transferência do percurso | 87.15 MB † | 44.22 MB | 44.07 MB |
| Long tasks / duração total | 8 / 977 ms | 7 / 1943 ms | 8 / 1316 ms |
| Latência somada de chamadas explícitas de upload | indisponível ‡ | 273.8 ms | 207.1 ms |

† A histórica não possui o acervo atual; a transferência total histórica não é uma comparação funcional equivalente. ‡ A histórica não usa o mesmo caminho explícito de upload; zero chamadas instrumentadas não significa ausência de uploads. Os tempos de upload/compilação são latências de API, não timestamps de execução GPU.

FPS / frame time P95 / P99 (ms):

| Cenário | Histórica | Antes | Candidata |
| --- | ---: | ---: | ---: |
| hero | 58.0 / 16.9 / 17.0 * | 60.0 / 16.9 / 16.9 | 60.0 / 16.9 / 16.9 |
| opening | 60.0 / 16.9 / 16.9 | 60.0 / 16.8 / 16.9 | 55.5 / 33.2 / 33.4 |
| page-turn | 60.0 / 16.9 / 16.9 | 55.1 / 16.8 / 50.0 | 56.6 / 16.8 / 16.9 |
| universe-0 | 31.7 / 166.7 / 166.7 | 2.8 / 16.6 / 16.6 * | 4.9 / 550.0 / 550.0 * |
| universe-1 | 46.2 / 33.1 / 100.0 | 41.9 / 50.1 / 83.4 | 49.7 / 16.8 / 33.3 |
| universe-2 | 41.5 / 33.4 / 66.6 | 42.3 / 33.2 / 99.9 | 39.1 / 50.1 / 316.5 |
| universe-3 | 25.9 / 233.2 / 233.3 | 38.3 / 83.4 / 183.4 | 42.6 / 83.4 / 116.7 |
| universe-4 | 45.0 / 50.0 / 83.4 | 50.8 / 33.5 / 50.0 | 51.9 / 16.9 / 33.2 |
| universe-5 | 9.3 / 216.7 / 216.7 * | 50.5 / 33.3 / 33.6 | 46.5 / 33.6 / 83.4 |
| universe-6 | 47.7 / 33.2 / 83.2 | 56.7 / 16.8 / 16.9 | 50.1 / 16.8 / 16.9 |
| collection | — | 60.0 / 16.8 / 16.9 | 59.2 / 16.9 / 16.9 |

* Séries com menos de 30 frames: percentis de cauda e FPS são insuficientes para uma conclusão estável. Os valores completos, contagens e condições estão em [graphics-sanitation-measurements.json](graphics-sanitation-measurements.json).

Não foi comprovada melhora geral de fluidez. A abertura, por exemplo, teve P95 de 16,8 → 33,2 ms na amostra final, enquanto a primeira medição anterior já havia apresentado 33,4 ms. Houve variação entre cenários; os percentis e carregamentos não devem ser atribuídos exclusivamente à limpeza. A redução de 67,1% refere-se ao conteúdo público em disco: a maioria dos arquivos retirados já não era requisitada em runtime. A transferência do percurso caiu apenas cerca de 148 KB.

Nos três ciclos da candidata, as contagens estabilizaram em 28 texturas/35 geometrias na Hero e 45 texturas/uma geometria compartilhada no acervo. O heap variou aproximadamente de 15,3 a 15,9 MB nos ciclos; isso não prova ausência universal de vazamentos. O frame final observado da Hero tinha 29 draw calls e 13.988 triângulos; esses números já eram iguais antes do saneamento. Valores de heap, programas, draw calls, triângulos, uploads e compilação estão no JSON.

Diagnóstico adicional de decodificação, fora das amostras comparativas: 69 chamadas `createImageBitmap`, mediana 44.9 ms, P95 158.4 ms, máximo 178.4 ms. A soma de 4154.6 ms inclui trabalho concorrente e não é tempo de parede. Os arquivos `TestResults/sanitation/decode-audit.json` e `final-browser/audit.json` guardam os eventos.

## Revisão, preservação e recuperação

Foram usados CodeGraph, a skill `biblioteca-aurea-graphics` e as especializações `threejs-asset-pipeline`, `threejs-testing` e `threejs-deployment`. O Review Agent independente confirmou as migrações byte a byte, a equivalência das camadas efetivas dos sete universos e os materiais realmente selecionados pelas 35 obras. Sua recomendação sobre abrangência do gate e ordem das ferramentas no CI foi incorporada. A última tentativa de revisão adicional terminou por limite de utilização; as alterações posteriores foram verificadas diretamente, pelo build, pelo gate e pelo navegador.

O checkpoint `../../Checkpoint-20261219-saneamento/repository.tar` contém a árvore de partida, incluindo alterações não commitadas, arquivos não rastreados e metadados Git. Caches reconstruíveis (`node_modules`, `.vs`, `bin`, `obj`, `.codegraph`) ficaram fora do arquivo. SHA-256: `15F9C3D04771D259B36A227BB85BC16AE245A68AFA37C63017E60822E4586DE5`. Para recuperar, verificar o hash e extrair em uma pasta nova; restaurar os arquivos escolhidos após comparação. Não é necessário `reset --hard`, `clean` ou reescrever histórico.

O ZIP publicado está em `../../Checkpoint-20261219-saneamento/Biblioteca-Aurea-candidata.zip`, SHA-256 `55034D63112C07F108020A46480CD49651786626FB308084ABFD26AC0A3D4D36`. O preview usa SQLite, chaves e logs isolados fora do pacote. Para encerrá-lo, consultar `../../Checkpoint-20261219-saneamento/preview.json` e parar apenas o PID ali registrado.

Limites remanescentes: aprovação artística humana pendente; nenhum dispositivo móvel físico foi testado; não se mediu VRAM real nem tempo GPU por consultas de hardware; as métricas curtas não homologam 60 FPS integralmente. A restauração automática após perda de contexto não é prometida: o fallback e a continuidade de navegação foram testados. O Dockerfile foi revisado, mas a execução Docker local ficou indisponível por permissão de acesso ao daemon. Nenhuma publicação remota foi executada.

Verificação final de preservação: 761 arquivos da árvore original comparados ao checkpoint sem diferenças; nenhum arquivo C# difere na candidata e o estado Git da referência histórica permaneceu idêntico. Evidência: `TestResults/sanitation/preservation-audit.json`. O preview final respondeu HTTP 200 com o markup Silver.
