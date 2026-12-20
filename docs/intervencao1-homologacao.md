**Biblioteca Áurea · Intervenção 1**

A aprovação visual foi concedida pelo proprietário nesta intervenção. O motor aprovado foi congelado pelo inventário SHA-256 externo approved-baseline.json. O parecer de prontidão para publicação é **NÃO APROVADO** neste momento. A primeira apresentação de capas ainda excede 100 ms em amostras repetidas. A integração segue para revisão em PR draft e não autoriza merge, release ou deploy.

A qualidade visual foi aprovada tecnicamente nos estados observados. A correção técnica aplicada à alocação do buffer do acervo preservou exatamente os pixels de Hero, abertura, leitura, Aventura e acervo em 1440 × 900 com movimento reduzido. As imagens foram comparadas com tolerância de oito níveis por canal e 0,1% de área. A diferença efetiva foi zero em todos os cinco estados. O instante do relógio e a pose foram fixados antes da captura. Essa equivalência não certifica todas as combinações possíveis.

As cinco execuções da histórica, da candidata anterior e da reconstruída foram recuperadas integralmente da execução anterior. Os arquivos originais continuam na pasta externa de evidências. A comparação abaixo usa a mediana de cada série. Caches de sistema e do driver não foram expurgados. Chrome 159, 1440 × 900, DPR 1, WebGL2/ANGLE Direct3D11 em Intel UHD Graphics 0xA7A8 confirmada. A histórica não possui o mesmo acervo.

| Resultado recuperado | Histórica | Anterior | Reconstruída aprovada |
|---|---:|---:|---:|
|Prontidão nativa fria, ms|2222|1752.6|870|
|Prontidão quente, ms|1169.3|948.2|541.8|
|Transferência do percurso, MB|87.15|44.07|34.79|
|Long tasks|11|6|3|
|Duração total das long tasks, ms|1065|978|383|
|Latência das chamadas de compilação, ms|417|288.3|140.3|
|Latência das submissões de textura, ms|n/d|245.8|178.9|

Os arquivos JSON registram P50/P95/P99, FPS, máximos, frames perdidos, draw calls, geometrias, texturas, programas e heap por execução e por componente. Os contadores não representam VRAM. Latência de chamada de API não representa tempo de execução interna da GPU. A amostra histórica não instrumentava initTexture pelo mesmo caminho.

Na série recuperada, o P95 típico é 16,8 ms, mas os máximos chegaram a 216,6 ms na entrada da estante, 166,7 ms em Romance e 149,9 ms em Fantasia. Foram observadas três long tasks por percurso na mediana e tarefa máxima de 314 ms. A meta de fluidez não pode ser certificada apenas pelo P95.

Nesta intervenção foram executados os testes adicionais da matriz, sequências intermediárias, todas as 35 obras, Web Vitals de laboratório e a instrumentação de diagnóstico. A tabela seguinte deriva dos intervalos brutos retidos. Inclui sobrecarga de instrumentação e interferência local. É uma sondagem diagnóstica e não substitui a série comparável recuperada nem métricas reais de campo.

| Cenário adicional | FPS médio | FPS mediano | P50 | P95 | P99 | Máx. ms | >16,67 | >33,33 | >50 | >100 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|rotation|59.15|59.88|16.7|16.8|16.8|33.4|64|1|0|0|
|opening|44.67|59.88|16.7|33.5|50|50|51|12|0|0|
|finish|53.59|59.88|16.7|16.9|33.5|166.7|53|3|1|1|
|reverse|120.95|0|0|16.8|16.9|17.2|68|0|0|0|
|shelf|53.97|0|0|16.9|50|700|10|2|1|1|
|genre-0|82.81|0|0|50.1|66.7|433.4|12|7|5|1|
|genre-1|193.01|0|0|16.8|50|250.1|23|3|2|1|
|genre-2|254.18|0|0|16.7|16.9|233.3|22|3|2|1|
|genre-3|44.04|59.88|16.7|66.6|66.7|83.4|24|6|3|0|
|genre-4|93.13|0|0|33.3|66.4|66.9|28|5|3|0|
|genre-5|140.78|0|0|18|50.4|83.2|27|5|3|0|
|genre-6|144.67|0|0|33.4|49.9|216.8|22|9|1|1|

A trace first-genre-trace.json localizou 539,96 ms na função de resize do buffer do acervo, dentro de uma tarefa de 550,08 ms. A correção prepara o mesmo buffer com as mesmas dimensões na inicialização e evita repetir a alocação quando o tamanho já coincide. O diagnóstico posterior deixou de registrar essa tarefa longa na entrada. Permanecem pausas da primeira rasterização de capas e tarefas GPU. Sem uma captura GPU confiável, não foi atribuída toda essa duração exclusivamente ao hardware ou ao JavaScript.

As cinco execuções posteriores à correção foram preservadas como diagnóstico. Parte dessa série coincidiu com compilação e testes de capacidade e não satisfaz equivalência estrita com as referências. Os resultados não foram usados para afirmar superioridade geral nem para remover o bloqueio de publicação. Nenhuma qualidade, material, luz, duração de transição ou arte foi reduzida.

A API PerformanceObserver registrou LCP e eventos de interação quando suportados, CLS e decodificações. Os valores individuais estão em intervencao1-medicoes.json. LCP é parcial à janela observada, e a soma de layout shifts não foi convertida automaticamente em CLS por janela de sessão. Event Timing depende da modalidade e do arredondamento do navegador. Não há INP de campo ou CrUX. O FPS médio e mediano e os limiares acima foram calculados somente onde os intervalos brutos estavam disponíveis. Esses limiares não podem ser reconstruídos exatamente das séries antigas agregadas.

| Resolução | DPR | Modalidade emulada | Estados do Silver | Acervo | Overflow |
|---|---:|---|---:|---:|---|
|360 × 640|2|toque|3|35|não|
|390 × 844|2|toque|3|35|não|
|430 × 932|2|toque|3|35|não|
|768 × 1024|2|toque|3|35|não|
|1024 × 768|1|toque|3|35|não|
|1366 × 768|1|mouse/teclado|3|35|não|
|1920 × 1080|1|mouse/teclado|3|35|não|
|2560 × 1440|1|mouse/teclado|3|35|não|
|3840 × 2160|1|mouse/teclado|3|35|não|
|3440 × 1440|1|mouse/teclado|3|35|não|

Foram capturados 18 estados intermediários do giro, abertura, folha e retorno. A identidade do modelo permaneceu única. A sequência visual foi separada da medição de desempenho. As 35 obras foram focadas e confirmadas como apresentadas pelo renderer, incluindo as duas fileiras e o retorno ao acervo. As capturas foram inspecionadas quanto a materiais, lombada, espessura, deformação, sombras, nitidez, alinhamentos e interseções. A análise automatizada não substitui a aprovação estética do proprietário.

A suíte anterior de 27 testes e 385 testes .NET foi recuperada. A árvore integrada foi recompilada em diretório de saída isolado, pois um executável do usuário bloqueava as DLLs convencionais. Não foi encerrado esse processo. Os testes .NET integrados passaram novamente com 385 aprovações. O gate verificou 243 recursos públicos e 224 referências. O pacote passou na descompressão e comparação das 92 variantes. A ausência de WebGL, a perda de contexto, movimento reduzido, retorno do catálogo, recarga comum e forçada, teclado e toque permanecem cobertos. Recuperação do 3D após perda de contexto exige recarga. Os testes essenciais pós-transferência e o resultado dos navegadores estão no registro de encerramento.

Firefox e WebKit presentes na máquina pertenciam a versões anteriores do pacote Playwright. O lançamento padrão não os localizou nos caminhos exigidos. Uma tentativa com executablePath explícito foi registrada separadamente, sem instalar navegadores. Hardware dedicado, telefone, tablet e leitores de tela físicos continuam pendentes.

| Capacidade local adicional | Usuários | Pico HTTP | Duração s | Req. | Req/s | Erros | P50 ms | P95 ms | P99 ms |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|smoke|5|5|2.08|54|25.96|0|5.77|188.56|291.3|
|load|10|4|3.14|185|59.0|0|3.93|8.02|10.75|
|load|20|11|3.15|373|118.38|0|3.54|8.34|46.93|
|stress|50|24|3.12|927|297.0|0|3.35|9.41|14.87|
|stress|100|54|3.1|1800|580.69|0|4.97|16.69|21.77|
|stress|200|162|3.16|3612|1143.06|0|5.26|45.4|55.06|
|stress|500|500|3.33|6463|1943.53|0|30.67|267.43|434.55|
|stress|1000|1000|3.31|7150|2160.02|1929|172.13|627.99|649.78|
|recovery|5|1|3.14|94|29.92|0|1.61|3.31|8.23|
|spike|1000|929|2.57|4630|1799.89|1133|155.33|1052.85|1123.1|
|recovery|5|2|5.13|158|30.78|0|1.67|3.14|3.99|
|soak-short|20|20|60.32|5668|93.97|0|3.32|506.22|1259.36|
|recovery-final|5|1|3.13|94|30.03|0|2.02|3.71|6.49|

Foi criado um SQLite local novo e um administrador sintético com senha aleatória mantida somente em memória. As sessões realizaram leituras de landing, catálogo, busca, filtro, paginação, detalhe, sessão autenticada e dashboard. O login respeitou antiforgery. Não houve empréstimos nem acesso ao banco de produção. Em 1.000 usuários, as falhas foram de conexão no gerador. Não foi possível distinguir com segurança exaustão de sockets do cliente e saturação do servidor. A recuperação voltou a zero erros e P95 de aproximadamente 3,7 ms. O soak de 60 segundos caracteriza somente estabilidade curta. CPU acumulada, working set, memória privada, handles e threads por fase constam do JSON. GC e número exato de conexões SQLite não foram medidos.

O teste curto anterior de arquivos estáticos, com 7.540 requisições sem falhas, continua válido para seu cenário. A carga mista adicional mostrou limites que o teste estático não exercitava. Não há uma conversão demonstrável desses números em usuários simultâneos de produção.

A inspeção Azure foi somente leitura. O App Service usa F1 Free, Windows, .NET 10, um worker, Always On e HTTP/2 desligados. Planos Free compartilham CPU e não permitem scale-out conforme a documentação da Microsoft. O SQL é General Purpose serverless Gen5, máximo de dois vCores, mínimo 0,5, armazenamento de 32 GiB e pausa após 60 minutos. Foi observado pausado. Não foram abertas conexões ao banco para evitar retomada e custo. A documentação indica latência de retomada geralmente próxima de um minuto. Pool e conexões efetivas exigem medição em ambiente equivalente, sem revelar connection strings.

Fontes oficiais consultadas em 20 de dezembro de 2026
- https://learn.microsoft.com/en-us/azure/app-service/overview-hosting-plans
- https://learn.microsoft.com/en-us/azure/azure-sql/database/serverless-tier-auto-pause-resume

Cache com versão apresentou um ano e immutable. Sem versão, sete dias e stale-while-revalidate de um dia. Nas requisições HTTP locais com br,gzip, o servidor respondeu sem Content-Encoding. As variantes existem no pacote, mas a negociação de compressão da hospedagem não foi homologada. Não houve alteração de plano, serviço Azure ou infraestrutura.

| Parecer independente | Resultado | Fundamento |
|---|---|---|
| Qualidade gráfica | APROVADO | Aprovação do proprietário e capturas determinísticas idênticas após a correção técnica |
| Fluidez | NÃO APROVADO | Pausas recorrentes acima de 100 ms na primeira apresentação de gêneros |
| Responsividade | APROVADO COM RESSALVAS | Dez resoluções e toque emulado, com hardware físico pendente |
| Estabilidade | APROVADO COM RESSALVAS | Ciclos, 35 obras e recuperação verificados, soak curto |
| Arquitetura | APROVADO COM RESSALVAS | Um controlador por pose, Silver independente e gate íntegro, custo de primeira rasterização pendente |
| Escalabilidade | APROVADO COM RESSALVAS | Carga local caracterizada até saturação, sem equivalência com Azure |
| Prontidão para publicação | NÃO APROVADO | Fluidez inicial e homologação de produção ainda pendentes |

A integração usa feat/graphics-engine-reconstruction. O trabalho local anterior foi preservado no commit febcb9ae2788d6b5dbb2d458b3fd6c61167ecc37, na branch archive/graphics-before-integration-20261220, antes da reconstrução. Esse commit é pai da feature e preserva o histórico real sem datas retroativas. O checkpoint tar foi verificado pelo SHA-256. Foram comparados 706 arquivos existentes no checkpoint, sem divergências. A transferência inicial copiou 157 diferenças e removeu 238 caminhos substituídos em relação ao original. O inventário distingue essas remoções das 44 prévias retiradas somente da candidata. As pastas auxiliares e os arquivos .agents e .codegraph preexistentes permanecem.

A integração conserva o conteúdo de categoria e página, assinatura, atlas e fábrica do acervo. Não houve mudança C# em relação ao estado de trabalho original preservado. A organização Git passou a preservar os bytes dos insumos gráficos, evitando que a conversão LF/CRLF invalide a verificação em Linux. Essa regra não altera o conteúdo aprovado.

A Intervenção 2 deve tratar a primeira rasterização e a latência de interação sem reduzir qualidade, validar horas de navegação e GC, ampliar testes físicos e homologar a hospedagem equivalente ao Azure. O PR permanece draft enquanto a prontidão for NÃO APROVADO. Nenhum merge, release ou deploy foi executado.


**Encerramento dos gates locais**

A integração concluiu sete de sete testes essenciais em Chrome e 385 de 385 testes .NET. O build Release isolado terminou com zero avisos e erros. A imagem Docker compilou e respondeu HTTP 200 em saúde, Home e catálogo usando SQLite temporário. O container de teste foi encerrado. O Gitleaks examinou 24 commits, sem vazamentos. As auditorias de dependências npm e NuGet não identificaram vulnerabilidades nos relatórios obtidos.

O WebKit 27.2 instalado apresentou WebGL e permitiu seleção dos gêneros sem overflow no smoke test. O Firefox 153 instalado rejeitou um campo de protocolo do Playwright e não foi homologado. Nenhum navegador foi instalado. A cobertura completa permanece concentrada no Chrome com a Intel UHD.

O código integrado está em http://127.0.0.1:5140/. O PR foi preparado como draft. Checks remotos são uma etapa separada dos resultados locais e seu estado deve ser consultado no PR. O parecer de prontidão continua NÃO APROVADO enquanto persistirem as pausas de primeira interação e as lacunas de validação física e de produção.
