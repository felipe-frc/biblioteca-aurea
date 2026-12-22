# Biblioteca Áurea — homologação consolidada

> **Nota de contextualização (`v4.0.0-alpha.3`):** Este documento preserva integralmente as medições e o diagnóstico da etapa de homologação local (commit `9b3c8da`). Após os ajustes finais de acervo, segurança e CI, o PR [#12](https://github.com/felipe-frc/biblioteca-aurea/pull/12) foi integrado em `main` (`5f52f90`) com oito verificações aprovadas e a release [`v4.0.0-alpha.3`](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v4.0.0-alpha.3) foi publicada no GitHub. As ressalvas técnicas sobre pausas iniciais em alguns gêneros e procedência das artes de terceiros permanecem válidas.

**NÃO APROVADA PARA OFICIALIZAÇÃO.** Visual aprovado preservado; permanecem pausas >100 ms na primeira seleção de alguns gêneros e direitos de distribuição das artes/35 capas não comprovados. PR em draft. Sem merge, tag, release, deploy ou alteração faturável Azure.

Código homologado localmente: §9b3c8da§; o commit seguinte altera somente documentação. [Medições estruturadas](intervencao1-medicoes.json), seção §definitive§; seções anteriores conservam resultados históricos. Dados brutos, traces e capturas: sessão externa §01a29321-b584-76f0-ac65-63c3e860dc9a§, sem grandes artefatos novos no Git.

## Causas comprovadas e correções

| Causa | Correção e comprovação |
|---|---|
| Silver recortava tempo por frame em 40 ms e deslocamento em 0,026 | Tempo real e limite de 1,32/segundo; fixture de 180 posições a 60 Hz estritamente preservada. A 2 Hz, movimento real em ~2,08 s; simulação anterior ~22 s. |
| Readiness dos Universos aguardava RAF final após decodificar | Removida essa barreira; filas limitadas de imagens/atmosferas independentes, controles habilitados somente após preparo real. Regressão com RAF retido passou. |
| Fundos bitmaprenderer geravam readbacks | Canvas 2D com memória CPU só nos fundos, em resolução original. Faces aprovadas permanecem bitmaprenderer. Capas nativas perderam nitidez e foram descartadas. |
| Linux SwiftShader sem compilação paralela e screenshots de 5–11 s | Chromium completo, Xvfb/Mesa llvmpipe e KHR_parallel_shader_compile. Sem redução de qualidade/DPR nem aumento de timeouts. |
| Hover aguardava estabilidade do carrossel móvel | Ponteiro real e confirmação de :hover, mantendo o limite original. |
| Roundtrips CDP repetiam leituras da mesma pose | Medições agregadas; mantidas fórmulas, poses e capturas. Culling aguarda visibilidade efetiva além do dataset. |
| RAF de teste associava pose antiga a timestamp posterior | Timestamp do callback que atualizou o progresso. Mesa reproduziu falso excesso até 0,54, enquanto o renderer respeitava o limite. Mesma asserção de velocidade e sequência; acrescentada contagem de amostras. |
| Get/Set não atômico na versão do cache | Interlocked.Read/Increment. Antes: 8 × 1.000 incrementos terminaram em 3.850, esperado 8.001, com 81 regressões. Depois: regressão passou. |
| Busca sem-busca colidia com catálogo; lowercase colidia em banco case-sensitive | Chave tipada com busca exata, versão, filtros, página e categoria. Dois testes falharam antes/passaram depois; HTTP confirmou isolamento. |
| Variantes comprimidas não implicavam negociação HTTP | Brotli/Gzip somente em paths públicos estáticos e MIME types explícitos; HTML/API com tokens excluídos. Bytes, q=0, Vary e cache verificados. |
| Base vazia ocultava 20 links de paginação sem quebra | Quebra de linha corrigiu quatro larguras com overflow; 40 casos populados passaram. |
| Host Development gerava logs Production | EnvironmentName vem do host efetivo; eventos e resposta correlacionados em Development confirmados. |

A revisão automática rejeitou dividir os testes de geometria por risco de enfraquecer cobertura. A divisão não foi aplicada; a alternativa preservou os testes e suas sequências.

## Gráficos e fluidez

Chrome 159, Intel UHD 0xA7A8/ANGLE D3D11, 1440 × 900, DPR 1. Independência dos capítulos, materiais, resolução, iluminação, geometrias, animações e 35 obras preservadas. Sem barreira global.

| Primeira seleção integrada, ms | P50 | P95 | P99 | Máximo |
|---|---:|---:|---:|---:|
|Romance|16.7|50|283.3|283.3|
|Fantasia|16.7|33.4|233.4|233.4|
|Ficção científica|16.7|16.8|216.6|216.6|
|Aventura|16.7|33.4|83.3|83.3|
|Clássicos|16.7|16.8|133.3|133.3|
|Infantojuvenil|16.7|33.4|66.6|66.6|
|Terror e suspense|16.7|16.8|83.3|83.3|

Máximos anteriores observados no console: ~566,6 / 383,2 / 366,7 / 200,1 / 200 / 150 / 299,9 ms. A gravação bruta desse baseline falhou; não é uma série bruta recuperável. A série posterior foi preservada. Hero pronta em 1.273,5 ms versus 1.286,4 ms observados antes; entrada do acervo 50,2 versus 150,1 ms. Não são garantias universais.

Trace restante: flush de rasterização GPU ~199 ms, main thread até 27 ms, decodificação/submissões observadas <4 ms. Latência de chamada não mede integralmente execução GPU. Um A/B de superfícies opacas foi descartado: reiniciar o processo GPU eliminou o ganho aparente. Nenhuma mudança dessa hipótese foi aplicada. Metas de 60 FPS, P95 ≤20 ms e ausência de pausas >100 ms não foram integralmente atendidas.

Na observação integrada da suíte final, Hero e acervo ficaram em ~60 FPS/P95 16,8 ms; estrelas, ~54,5 FPS/P95 33,4 ms. São amostras instrumentadas, sem substituir os máximos da primeira seleção. Repetições posteriores do braço original em processos GPU independentes ainda mostraram máximos de 149,9/116,7/116,8 ms nos três primeiros gêneros. A variação entre séries não foi atribuída a uma correção adicional.

Onze estados determinísticos: Hero/abertura/leitura/acervo com zero diferença; sete gêneros com máximo de um nível por canal e zero pixels acima de oito níveis/0,1% de área. Baseline não atualizado. Mudanças posteriores são metadados e páginas internas. Folha, reversões, sombras, intermediários e 35 obras continuam na suíte.

## Responsividade, compatibilidade e acessibilidade

Reutilizada matriz da Home em dez resoluções, 360 × 640 a 3840 × 2160, incluindo 3440 × 1440, DPRs 1/2. Páginas internas: 90 casos/nove rotas com base vazia +40 casos populados em catálogo/livros/usuários/empréstimos, sem overflow, clipping indevido, campos sem label ou erros JS. Página 2 mudou conteúdo nas quatro listagens. Controles de tabelas foram alcançados por rolagem e foco.

Chromium/Chrome/Edge/Firefox 159 e WebKit 27.2 passaram nos fluxos disponíveis, sete gêneros, Escape e 35 obras. Binários alinhados ao Playwright fixado resolveram o protocolo Firefox. SwiftShader adicional concluiu fluxos mas excedeu 30 s na screenshot: captura não homologada. Mesa passou na suíte Linux. WebKit em Windows não é Safari físico.

Removida restrição de zoom; skip link, foco visível e navegação identificada. Contraste do menu/texto secundário corrigido com cores existentes; 18 casos sólidos verificados, gradientes/imagens/transparências não integralmente medidos. Zoom CSS 200% é ensaio laboratorial. Teclado, labels, menu mobile, fallback e movimento reduzido cobertos. Sem declaração integral WCAG 2.2 AA; leitores de tela e dispositivos físicos pendentes.

## HTTP e desempenho web

CSS final identity/Brotli/Gzip: 33.848/9.098/9.738 bytes; home.js: 120.781/57.970/77.479. Oito negociações preservaram bytes após descompressão, cache e Vary. Pacote: 243 assets/92 variantes. Não se presume homologação de proxy/hospedagem.

LCP local frio/quente: 648/496 ms; CLS de sessão: 0,000761/0,000321. Event Timing máximo: 656/144 ms, **proxy laboratorial, não INP de campo**. Frio excede meta de 200 ms. Driver/OS caches não foram expurgados; redes móveis físicas e dados de campo indisponíveis.

## Backend e capacidade

SQLite isolado: 120 obras/exemplares, 42 leitores, sete categorias, 12 empréstimos iniciais e três devoluções. Disputas HTTP de empréstimo/reserva: um 201 +um 409, uma única cópia ativa. Dois leitores com perfis isolados e 403 no dashboard. Trinta e dois testes dirigidos de cache/circulação/concorrência passaram.

Servidor e gerador são processos separados no mesmo host. Leitura mista de 11 rotas, uma identidade administrativa sintética compartilhada, think time 150 ms. VUs não são pessoas distintas nem requisições simultâneas. Escritas concorrentes verificadas antes da carga.

| VUs | Pico HTTP | Req/s | P95 ms | P99 ms | Máximo ms |
|---|---:|---:|---:|---:|---:|
|5|5|31.6|7.67|9.34|12.84|
|10|10|62.6|8.44|10.21|14.25|
|20|20|124.1|8.95|11.13|15.01|
|50|50|307.3|12.16|14.84|18.11|
|100|98|609.1|16.67|24.85|39.62|
|200|176|1164.8|25.79|32.72|81.37|
|500|353|2739.4|42.59|62.21|99.44|
|1000|924|3582.7|134.8|194.97|237.27|

406.846 respostas HTTP 200, zero erros. Spike 1.000 VUs aquecidos: 3.699 req/s, P95 118,9 ms. Soak 180 s/200 VUs: 204.598 req., 1.135,6 req/s, P95 57 ms, P99 80,8 ms, máximo 308,7 ms. Recuperação cinco VUs: P95 6,92 ms, zero erros. Três minutos não certificam horas.

A 1.000 VUs, servidor até 79,2% CPU da máquina, fila ThreadPool 320 e gerador perto de um núcleo completo: ambos limitam a extrapolação. Soak: CPU média 30,5%, heap GC 31,8–119,6 MB, working set 234,1–325,3 MB; recuperação sem fila sustentada. Kestrel/GC/alocações/filas registrados, sem contagem de conexões SQLite ou planos Azure SQL.

Falhas antigas de conexão não se reproduziram. O perfil legacy-connection-burst usou maxFreeSockets 1000, diferente do default antigo 256: não é reprodução exata. Origem antiga não pode ser atribuída retrospectivamente. Resultados caracterizam o host local, não capacidade máxima ou Azure. Sem carga de produção.

## Azure e custos

ARM somente leitura: Azure for Students, spendingLimit On; F1 Free/Windows compartilhado, HTTPS obrigatório, TLS mínimo 1.2, Always On/HTTP2 desligados. Plano retorna capacidade/worker zero, sem indicar worker dedicado. SQL GP_S_Gen5 **Paused**, 0,5–2 vCores, 32 GiB, pausa 60 min. Nenhuma conexão SQL ou operação de retomada; nenhuma alteração faturável. Saldo/vencimento dos créditos não obtidos.

Créditos não significam gratuidade permanente; armazenamento SQL pode ser cobrado pausado. F1 compartilha CPU e não escala horizontalmente; cold start/retomada acrescentam latência. Código otimizado com compressão, cache e suspensão fora da viewport, sem provisionamento. Cache/paginação permitem reduzir trabalho sem novos recursos; plano dedicado exigiria avaliação de custos e autorização posterior. [Planos App Service](https://learn.microsoft.com/en-us/azure/app-service/overview-hosting-plans), [SQL serverless/faturamento](https://learn.microsoft.com/en-us/azure/azure-sql/database/serverless-tier-overview), [operações de retomada](https://learn.microsoft.com/en-us/azure/azure-sql/database/serverless-tier-auto-pause-resume).

## Segurança, estabilidade, SEO e direitos

Gates existentes de autorização, CSRF, cookies, rate limiting, ProblemDetails e cabeçalhos preservados. Logs estruturados/correlação corrigidos sem telemetria adicional. Dez ciclos incluindo aquecimento: dois renderizadores, 16 canvases, 284 listeners e 35 obras estabilizados; geometrias/texturas estáveis. Programas do acervo 12→14 durante aquecimento, depois estáveis. Heap após GC forçado ~13,9→14,7 MB: ensaio limitado, sem certificação universal de ausência de vazamentos. Fallback, contexto perdido, recargas e movimento reduzido mantêm cobertura.

Home/catálogo: descrição de biblioteca física, canonical, Open Graph e compartilhamento. PublicSiteUrl valida origem HTTPS independente do Host. Sitemap só Home/catálogo. Áreas privadas, APIs, erros e variantes filtradas: noindex. Autorização mantém controle de acesso; robots não é segurança. [Diretivas de exclusão](https://developers.google.com/search/docs/crawling-indexing/block-indexing). Não houve solicitação de indexação pública.

Three.js MIT e avisos Bootstrap/jQuery/validação mantidos; quatro fontes com OFL (Allura, Brygada 1918, Cormorant Garamond, IBM Plex Mono). Esses avisos não comprovam direitos das artes, imagens, atmosferas e 35 capas: **bloqueador de publicação**. Capturas atuais preservadas externamente; README identifica capturas antigas como históricas até liberação. ZIP artístico histórico: 76.034.531 bytes (~72,51 MiB), sem reescrita. Candidata/referência/checkpoints/skills-review/branches preservados; sem saneamento indiscriminado.

## Gates e parecer

.NET Release: **400/400**, 4.902/5.479 linhas (**89,46%**, gate 80%). Motion 2; assets 1; browser Intel UHD **30/30**. Build frontend e Docker aprovados. Smoke Docker: seis rotas 200, saúde live/ready, usuário sem root, pacote 434 arquivos sem itens indevidos. Sem nova dependência de aplicação.

CI de referência `9fa211c` passou em [50702784441](https://github.com/felipe-frc/biblioteca-aurea/actions/runs/50702784441), incluindo 30 testes Linux. Essa aprovação não substitui o SHA final; conclusão final, links e status individuais ficam no [PR #12](https://github.com/felipe-frc/biblioteca-aurea/pull/12). Sem merge automático.

| Área | Parecer |
|---|---|
| Identidade visual/funcionalidade gráfica | APROVADO nos estados executados |
| Fluidez inicial/Event Timing frio | NÃO APROVADO |
| Responsividade/compatibilidade disponível | APROVADO COM RESSALVAS: emulação e WebKit |
| Acessibilidade | APROVADO COM RESSALVAS: sem conformidade integral WCAG |
| Backend/cache/integridade concorrente | APROVADO nos testes |
| Capacidade local/estabilidade | APROVADO COM RESSALVAS: duração/host compartilhado |
| Segurança/build/assets/Docker locais | APROVADO nos gates; CI deve corresponder ao SHA final |
| SEO/observabilidade | APROVADO nos testes HTTP |
| Produção Azure e métricas de campo | NÃO HOMOLOGADO POR LIMITAÇÃO DE AMBIENTE/custo |
| Redistribuição artística | NÃO APROVADO: direitos não comprovados |
| Oficialização | NÃO APROVADA |

Skills: biblioteca-aurea-graphics (preservação), threejs-performance (profiling), debugging (causas), testing (regressões), accessibility (teclado/zoom/fallback), deployment (pacote). CodeGraph: Transport closed na etapa anterior; operacional no encerramento, com índice parcialmente desatualizado e fontes/imports/manifests conferidos. Ferramentas: Playwright/CDP, PerformanceObserver, dotnet-counters, xUnit/Coverlet, Docker, Azure CLI read-only, Gitleaks, GitHub Actions. Contadores instalados externamente para medir GC/filas; nenhuma skill nova.

## Encerramento técnico de 21 de dezembro

**A fluidez inicial permanece NÃO APROVADA; não se comprovou um limite físico inevitável.** Nenhuma hipótese gráfica sem ganho demonstrado foi aplicada. O motor, resolução, texturas, transições e interação imediata permanecem preservados. As únicas mudanças finais de produto são a segurança dos logs e a declaração acadêmica solicitada.

O protocolo estrito novo seleciona cada gênero no mesmo microtask que observa prontidão, com atraso medido de 0–0,1 ms, em processo Chrome novo por gênero, Intel UHD, 1440 × 900, DPR 1 e movimento normal. Difere da série anterior com polling RAF e não permite declarar melhora/regressão direta entre datas/condições de host.

| Primeiro gênero após prontidão, ms | P50 | P95 | P99 | Máximo |
|---|---:|---:|---:|---:|
|Romance|33.5|816.6|816.6|816.6|
|Fantasia|33.3|766.6|766.6|766.6|
|Ficção científica|66.6|949.8|949.8|949.8|
|Aventura|16.7|33.4|66.6|66.6|
|Clássicos|17.1|566.7|566.7|566.7|
|Infantojuvenil|16.8|550.1|550.1|550.1|
|Terror e suspense|83.3|783.3|783.3|783.3|

Seis de sete gêneros excederam 100 ms. Premultiplicação explícita não removeu as pausas. Cópia CPU temporária, mantendo bitmaprenderer visível e resolução original, também não ajudou: Romance 633,2→683,2 ms e preparação 4.468,1→7.763 ms; descartada. Controle exclusivo do navegador com rasterização GPU desligada, WebGL ainda na Intel, observou 666,7→100 ms e P95 66,7 ms em Romance. Essa flag é diagnóstico, não configuração do site ou solução implantada. Corrobora a relevância do caminho GPU identificado nas traces, sem comprovar limitação física nem aprovação de fluidez. Os dados brutos das duas condições foram preservados.

Nove avisos CodeQL de log forging foram tratados nas fronteiras de registro. A reprodução HTTP anônima de duas buscas criou duas linhas falsas no Console antes; depois criou zero. Valores registrados escapam CR/LF, separadores Unicode e escape de terminal; Console usa um evento JSON por linha, incluindo exceções. Busca, filtros, cache e regras de domínio não foram alterados. Os testes cobrem seis classes de entrada e a busca real no cache frio/quente. [Referência técnica do CodeQL](https://codeql.github.com/codeql-query-help/csharp/cs-log-forging/).

Declaração acadêmica compartilhada nos rodapés da Home e páginas internas, e no README. Texto de 14 px, cores/tipografia existentes e sem novas imagens. O aviso não estabelece autorização de terceiros. Onze estados revalidados: quatro idênticos, sete com máximo de um nível por canal, zero pixels acima da tolerância; oito verificações dos rodapés sem overflow ou erros JS. As 130 combinações anteriores e as medições de carga foram reutilizadas; não se repetiu carga nem investigação de infraestrutura.

104 testes dirigidos e **407 testes .NET completos aprovados**, incluindo os 400 preservados e sete novos. Cobertura Coverlet: **89,59%** (4915/5486 linhas). Build frontend, 243 assets/224 referências e teste adversarial do gate aprovados. Suíte local anterior 30/30 preservada; a suíte integral e Docker serão confrontados com o SHA definitivo no CI. O primeiro build completo precisou de uma tentativa de cópia de DLL ao encerrar o host QA; prosseguiu e terminou aprovado.

CodeGraph voltou a responder nesta etapa. Foram consultados preparação, efeitos, fluxo de montagem e consumidores; parte do índice estava desatualizada. Não houve reindexação indiscriminada, instalação de skill/ferramenta, alteração de backend de domínio ou de infraestrutura. O PR permanece draft até resolver os bloqueadores; não houve merge, tag, release ou deploy.

## Apresentação preparada, sem publicação

About: **Academic physical-library management system with ASP.NET Core MVC, a versioned REST API, EF Core, and an independently rendered Three.js literary showcase.**

Topics: `aspnet-core`, `dotnet`, `csharp`, `entity-framework-core`, `library-management`, `physical-library`, `rest-api`, `razor`, `threejs`, `webgl`, `playwright`, `azure`, `docker`, `academic-project`.

Pendências: direitos/capturas públicas, telefones/tablets/Safari/leitores de tela físicos, métricas de campo e infraestrutura equivalente à produção sem custo autorizado. Pausas iniciais continuam caracterizadas e impedem aprovação de fluidez. Versão sem autorização para oficialização.


## Aceitação final das capas estáticas e consolidação da candidata alpha.3

Esta seção substitui o parecer visual anterior: o proprietário aprovou a página pública e as sete capas estáticas e encerrou o desenvolvimento gráfico. A aprovação visual não afirma eliminação das pausas.

Eliminados os overlays SVG/CSS, SMIL, holografia responsiva, estrelas, dourado dinâmico, luzes e neblina das capas. Permanecem os movimentos físicos, projeção, sombras, lettering, diamante, títulos e transições dos fundos. Sete pares de capturas estáveis foram idênticos, com zero animações WAAPI/CSS ativas ou SMIL. Sete seleções por toque sem overflow e sem erros JavaScript. Dois testes de movimento e cinco de navegador direcionados passaram; o teste das sete capas foi repetido após a conferência do lettering.

Intel UHD 0xA7A8/D3D11, Chrome 159, viewport 1440x900, DPR1, processos independentes, janela de 1600 ms após prontidão. Baseline: 36 medições válidas anteriores. Capas estáticas: 14 válidas, uma imediata e uma por ponteiro real em cada gênero. Séries não contemporâneas e com amostras diferentes, sem descarte de resultado válido: comparação descritiva, sem garantia causal ou universal.

| Gênero | N antes/depois | Mediana P95 antes/depois (ms) | Mediana do pico antes/depois (ms) |
|---|---:|---:|---:|
| Romance | 6/2 | 100,0 / 41,6 | 583,3 / 274,9 |
| Fantasia | 5/2 | 50,1 / 99,8 | 633,4 / 374,9 |
| Ficção científica | 5/2 | 166,7 / 66,8 | 850,0 / 416,7 |
| Aventura | 5/2 | 116,6 / 33,3 | 449,9 / 291,7 |
| Clássicos | 5/2 | 99,9 / 58,3 | 466,7 / 291,7 |
| Infantojuvenil | 5/2 | 100,0 / 75,0 | 583,1 / 400,0 |
| Terror e suspense | 5/2 | 66,8 / 66,7 | 449,8 / 441,7 |

34/36 execuções anteriores e 14/14 estáticas tiveram pausa >100 ms. Limitação conhecida preservada; nenhuma nova investigação GPU nesta consolidação.

Favicon: pena original quill.webp sem redesenho, bordô canônico #800E1B, SVG/PNG/ICO e partial global nos dois layouts. ZIP de transferência e favicon anterior removidos; fontes canônicas e receitas necessárias preservadas. Não há implementação Ofélia/Feather ativa.

O proprietário confirmou finalidade acadêmica, educacional, não comercial e ausência de autorização expressa comprovada dos titulares. Declaração de direitos mantida integralmente no README, sem nova auditoria jurídica. A oficialização permanece suspensa: há direitos de redistribuição não comprovados e o workflow main_biblioteca-aurea.yml dispara migração/deploy em main. Não houve merge, tag, release ou deploy. Resultados dos oito checks do SHA final devem ser consultados no PR #12.
