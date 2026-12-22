# Biblioteca Áurea · Homologação gráfica local

20 de dezembro de 2026 · [Abrir a candidata](http://127.0.0.1:5140/) · [Arquitetura](landing-architecture.md) · [Medições por execução](homologacao-grafica.json)

## Resultado

A decisão visual cabe ao proprietário. A amostra cobre Chrome 159 headless no Windows, ANGLE Direct3D 11 com Intel UHD Graphics 0xA7A8, confirmado pelo contexto WebGL2 nas 15 execuções. Não há certificação de desempenho universal. O pacote servido localmente usa SQLite, logs e chaves de teste separados do sistema original.

## Intervenção e evidências

- A montagem de cada capítulo passou a ser independente. O estúdio, o rig e a tinta são versionados com o mesmo hash dos seus consumidores. A rotina anterior esperava a cadeia de capítulos e fazia uploads em etapas separadas. A apresentação do Silver agora depende apenas de seu próprio modelo, seus mapas e seus programas. As fontes HTML carregam em paralelo.
- O Silver usa um rig próprio de 366.003 bytes comprimidos, com 704.296 bytes de atributos. A geometria foi retirada da inicialização e a lombada tem poses pré-calculadas. Foram preservados proporções, UVs, frisos, filme iridescente, arte e papel neutro. A deformação contínua da folha usa um eixo neutro comum. Testes detectaram e permitiram corrigir a reutilização indevida da memória das poses e a interseção junto à costura. A resolução não muda durante o giro ou a leitura. As camadas editoriais WebP sem perdas de 1536 × 2304 passaram de 6.721.494 para 1.109.958 bytes ao tirar o papel repetido. A tinta é independente do relevo.
- A estante usa um relógio e reprojeta sete silhuetas em cada quadro ativo. Os efeitos sobre as capas mantêm suas próprias propriedades. O controlador de fundo por limiar e os caminhos WAAPI que concorriam na interrupção saíram. As imagens persistem e a soma das contribuições é contínua. A arte das capas e os nomes vieram da candidata. A imagem de Ficção Científica é compartilhada com o efeito de calor. O teste de cobertura observa opacidades efetivas, sem inferir cor de pixels a partir de FPS.
- A criação do segundo contexto custou 224 ms em uma sondagem na entrada da estante. Antecipar somente o contexto ainda deixou 268 ms de tarefa longa no primeiro uso. Mesmo com o renderer antecipado, persistiram tarefas de 250 a 313 ms em três sondagens. A biblioteca consulta o limite de anisotropia sob demanda. O renderer e essa consulta agora são preparados no início. Isso reserva o contexto antes de o acervo ser visto. Manifestos, modelos e texturas do carrossel permanecem sob demanda. O envio respeita o custo observado das submissões. Uma chamada WebGL isolada pode exceder a previsão. O carrossel mantém os 35 títulos e suas interações.
- O retorno do catálogo ficou 78 px deslocado na primeira validação sem prévias. Os títulos agora saem do Razor e o CSS reserva a altura real da projeção. A verificação de identidade conta renderers vinculados ao canvas institucional, distinguindo o renderer independente do acervo.
- Removidos 44 arquivos de prévias (10.257.434 bytes), três parciais, manifesto, gerador e estilos correspondentes. O HTML oferece links reais e apresentação para falha ou ausência de WebGL. Não há requisição ao modelo Ofélia na versão nova. Foram preservados os arquivos de arte, o atlas, a assinatura, a fábrica de volumes e as dependências efetivamente usadas. Os 143 arquivos C# comparados com a árvore original coincidem byte a byte. Não houve modificação do backend, autenticação ou banco existente.
- [Stripe Press](https://stripe.press/) foi consultado visualmente para avaliar volume, reflexos e continuidade. [Captura da referência visual](file:///C:/Users/mfeli/.codex/visualizations/2026/12/20/01a29321-b584-76f0-ac65-63c3e860dc9a/stripe.png). O código e os recursos dessa página não integram a aplicação.

## Comparação

Cinco execuções por variante em 1440 × 900, DPR 1, perfis temporários separados e um navegador por vez. Mesma sequência de rolagens e focos. A histórica usa o pacote de teste reference-run do checkpoint, com entrada JS conferida contra o checkout 62af36e. A anterior usa publish-verified do checkpoint, com entrada JS conferida antes das edições. A reconstruída usa o pacote verified. O servidor reinicia para cada percurso. A visita fria é a primeira do perfil. A quente volta à mesma URL. Caches de sistema e driver não foram apagados. Programas em segundo plano, compilação .NET e aquecimento variam. As primeiras sondagens das referências foram descartadas porque o observador lia o estado anterior antes de o scroll produzir quadros. Foram usadas as execuções 2 a 6 das referências e 1 a 5 da versão servida.

| Mediana por percurso | Histórica | Anterior | Reconstruída |
|---|---:|---:|---:|
| Cena pronta a frio (ms) | 2222,0 | 1752,6 | 870,0 |
| Cena pronta a quente (ms) | 1169,3 | 948,2 | 541,8 |
| Tráfego CDP (MB) | 87,15 | 44,07 | 34,79 |
| Tarefas longas | 11,0 | 6,0 | 3,0 |
| Soma das tarefas longas (ms) | 1065,0 | 978,0 | 383,0 |
| Chamadas compileAsync (ms) | 417,0 | 288,3 | 140,3 |
| Chamadas initTexture (ms) | n/d | 245,8 | 178,9 |

A marca aurea:ready é emitida após a renderização inicial. O teste separado de recarga registra aurea:first-frame após dois callbacks de apresentação. Essas marcas não medem a latência do painel físico. Tráfego inclui as duas navegações e os cenários seguintes. A histórica não tem o acervo equivalente. Tarefas longas, programação e uploads foram observados no documento da navegação quente. As latências de API podem se sobrepor e não medem o tempo interno da GPU.

### Distribuição dos quadros

P50, P95, P99 e FPS são medianas dos resultados das cinco execuções. Máximo é o pior quadro registrado em qualquer uma delas. Perdas somam intervalos de 16,67 ms excedidos, arredondados por quadro. A última coluna conta execuções com intervalo superior a 100 ms. As amostras de entrada da estante são curtas e um percentil isolado pode ocultar o atraso. Use também os máximos, tarefas longas e contagens no JSON.

| Cenário | P95 hist. | P95 antes | P50 novo | P95 novo | P99 novo | Máx. novo | FPS | Perdas | >100 ms |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Flutuação | 16,8 | 16,8 | 16,7 | 16,8 | 16,9 | 17,1 | 60,4 | 0 | 0 |
| Giro | 16,8 | 16,8 | 16,7 | 16,8 | 16,8 | 16,9 | 60,8 | 0 | 0 |
| Abertura | 16,8 | 33,2 | 16,7 | 16,8 | 16,9 | 17,2 | 60,7 | 0 | 0 |
| Folheamento | 16,8 | 33,2 | 16,7 | 16,8 | 16,9 | 17,3 | 60,6 | 0 | 0 |
| Final | 16,8 | 16,8 | 16,7 | 16,8 | 16,8 | 100,0 | 57,2 | 16 | 0 |
| Retorno | 16,8 | 16,8 | 16,7 | 16,8 | 16,9 | 17,3 | 60,5 | 0 | 0 |
| Chegada à estante | 16,7 | 16,8 | 16,7 | 16,7 | 16,7 | 216,6 | 68,3 | 12 | 1 |
| Romance | 83,4 | 120,0 | 16,7 | 16,8 | 33,3 | 166,7 | 53,1 | 42 | 5 |
| Fantasia | 33,3 | 33,3 | 16,7 | 16,8 | 17,0 | 149,9 | 56,4 | 30 | 3 |
| Ficção Científica | 49,9 | 16,9 | 16,7 | 16,8 | 16,9 | 83,1 | 58,3 | 14 | 0 |
| Aventura | 50,0 | 33,2 | 16,7 | 16,9 | 33,2 | 83,7 | 59,0 | 17 | 0 |
| Clássicos da Literatura | 50,0 | 33,3 | 16,7 | 16,8 | 17,0 | 50,1 | 59,8 | 5 | 0 |
| Infantojuvenil | 133,3 | 17,0 | 16,7 | 16,8 | 16,9 | 49,9 | 59,7 | 8 | 0 |
| Terror e Suspense | 16,9 | 16,8 | 16,7 | 16,8 | 16,9 | 66,7 | 59,4 | 8 | 0 |
| Interrupções | 50,0 | 33,4 | 16,7 | 16,8 | 33,3 | 49,8 | 59,1 | 7 | 0 |
| Entrada do acervo | — | 16,8 | 16,7 | 16,8 | 16,8 | 66,7 | 60,3 | 4 | 0 |
| Carrossel | — | 16,8 | 16,7 | 16,8 | 16,8 | 16,9 | 60,3 | 0 | 0 |

**Limite de aceite.** Ocorreram quadros acima de 100 ms em Chegada à estante, Romance, Fantasia. A meta de ausência de congelamentos não foi atingida. A tarefa longa máxima no documento quente foi de 314 ms. Os intervalos de requestAnimationFrame são aproximações da cadência. Uma tarefa síncrona que termine fora da janela amostrada pode não aparecer no máximo de quadros.

Nos ciclos de navegação, o heap JS observado variou de 14,5 a 16,1 MiB. No último registro, os renderers apresentaram 28 texturas e 35 geometrias, 47 texturas e 1 geometrias. Os contadores completos de chamadas, triângulos e programas constam do JSON. Não se mediu VRAM, tempo de GPU por consulta de hardware ou estabilidade em uso prolongado.

## Navegador, distribuição e acessibilidade

- Build gráfico e recompilação Release concluídos. O aviso NU1900 indica falha na consulta remota de vulnerabilidades NuGet. A suíte .NET executou 385 testes sem falhas. O teste negativo do gate passou. Pacote local de 435 arquivos, 175.719.289 bytes, 243 arquivos públicos e 92 variantes comprimidas conferidas byte a byte após descompressão.
- Playwright registrou 27 resultados esperados, 0 inesperados, 0 ignorados e 0 instáveis. Nos cinco percursos instrumentados foram registrados 0 eventos de erro JS/console, falha de rede ou resposta HTTP inválida. Eventos de navegação cancelados pelo navegador são excluídos. Duplicatas de URL na navegação quente por execução foram [0, 0, 0, 0, 0].
- Desktop e notebook na Intel UHD, larguras de 320 a 3840, telefone e tablet emulados, toque, teclado, DPR 1 e 2, zoom de leitura, movimento reduzido, ausência e perda de contexto. A apresentação de contingência prioriza conteúdo e navegação. Não foram testados GPU dedicada, smartphone ou tablet físicos, leitores de tela, E-Ink e outros motores de navegador.
- Em rede emulada de 400000 bytes/s com 150 ms de latência, o acesso ao catálogo já estava disponível no HTML. O 3D ficou pronto em 17,96 s. A espera permanece perceptível e não há imagem de prévia na Hero.
- A política HTTP observada foi de um ano e immutable com versão e sete dias com stale-while-revalidate de um dia sem versão. Em requisições com Accept-Encoding br,gzip, o servidor local entregou CSS, JS e o binário sem Content-Encoding. Os bytes conferem com o pacote. A negociação HTTP de compressão permanece uma limitação de hospedagem.

| Chrome em tablet DPR 2 | Primeiro quadro (ms) | Bytes de subrecursos | URLs duplicadas |
|---|---:|---:|---:|
| cold | 884,2 | 7015673 | 0 |
| F5 | 816,7 | 0 | 0 |
| Ctrl+Shift+R | 766,0 | 4634690 | 0 |

Recarga normal e forçada via Page.reload do Chrome, equivalentes às ações F5 e Ctrl+Shift+R. O volume vem da API Resource Timing no instante da marca e não inclui o HTML.

## Carga HTTP local

Cada usuário virtual leu a Home, CSS, entrada JS e manifesto do acervo, com 80 ms entre leituras e distribuição das partidas em 200 ms. Uma rodada por nível, conexões reutilizáveis, pausa de um segundo entre níveis. Pico mede requisições simultâneas no cliente. A latência inclui o recebimento do corpo. Foram leituras HTTP no loopback, sem navegador, autenticação, execução 3D ou fluxo transacional completo. Servidor e gerador compartilham CPU. A hospedagem de produção, rede externa, TLS e CDN não foram avaliados.

| Usuários | Pico HTTP | Tempo (s) | Requisições | Req/s | Erros | P50 ms | P95 ms | P99 ms | Máx. ms |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 5 | 2 | 0,43 | 20 | 46,44 | 0 | 3,52 | 9,31 | 64,65 | 64,65 |
| 10 | 5 | 0,47 | 40 | 85,34 | 0 | 2,72 | 6,56 | 7,61 | 7,61 |
| 20 | 7 | 0,47 | 80 | 169,61 | 0 | 3,24 | 6,19 | 7,34 | 7,34 |
| 50 | 18 | 0,49 | 200 | 409,04 | 0 | 4,00 | 14,17 | 25,10 | 25,74 |
| 100 | 25 | 0,50 | 400 | 795,11 | 0 | 5,82 | 15,67 | 20,27 | 21,20 |
| 200 | 127 | 0,59 | 800 | 1365,34 | 0 | 18,88 | 47,70 | 54,07 | 62,61 |
| 500 | 336 | 0,62 | 2000 | 3213,33 | 0 | 37,10 | 76,79 | 81,11 | 87,93 |
| 1000 | 973 | 1,21 | 4000 | 3294,60 | 0 | 161,37 | 297,10 | 313,94 | 327,11 |

## Evidências e recuperação

[Histórica](file:///C:/Users/mfeli/.codex/visualizations/2026/12/20/01a29321-b584-76f0-ac65-63c3e860dc9a/history-2/hero.png) · [Anterior](file:///C:/Users/mfeli/.codex/visualizations/2026/12/20/01a29321-b584-76f0-ac65-63c3e860dc9a/before-2/hero.png) · [Silver](file:///C:/Users/mfeli/.codex/visualizations/2026/12/20/01a29321-b584-76f0-ac65-63c3e860dc9a/verified-5/hero.png) · [Abertura](file:///C:/Users/mfeli/.codex/visualizations/2026/12/20/01a29321-b584-76f0-ac65-63c3e860dc9a/verified-5/opening.png) · [Leitura](file:///C:/Users/mfeli/.codex/visualizations/2026/12/20/01a29321-b584-76f0-ac65-63c3e860dc9a/verified-5/reading.png) · [Sete universos](file:///C:/Users/mfeli/.codex/visualizations/2026/12/20/01a29321-b584-76f0-ac65-63c3e860dc9a/browser/editorial) · [Acervo](file:///C:/Users/mfeli/.codex/visualizations/2026/12/20/01a29321-b584-76f0-ac65-63c3e860dc9a/verified-5/collection.png) · [Tablet](file:///C:/Users/mfeli/.codex/visualizations/2026/12/20/01a29321-b584-76f0-ac65-63c3e860dc9a/browser/tablet-dpr2.png) · [Celular](file:///C:/Users/mfeli/.codex/visualizations/2026/12/20/01a29321-b584-76f0-ac65-63c3e860dc9a/browser/mobile-sobre-Carta.png) · [Assinatura](file:///C:/Users/mfeli/.codex/visualizations/2026/12/20/01a29321-b584-76f0-ac65-63c3e860dc9a/verified-5/signature.png) · [Percurso bruto](file:///C:/Users/mfeli/.codex/visualizations/2026/12/20/01a29321-b584-76f0-ac65-63c3e860dc9a/verified-5/audit.json) · [Testes .NET](file:///C:/Users/mfeli/.codex/visualizations/2026/12/20/01a29321-b584-76f0-ac65-63c3e860dc9a/dotnet/resultado.trx).

[Abrir o comparador visual local](file:///C:/Users/mfeli/.codex/visualizations/2026/12/20/01a29321-b584-76f0-ac65-63c3e860dc9a/comparacao.html) · [Respostas de cache e compressão](file:///C:/Users/mfeli/.codex/visualizations/2026/12/20/01a29321-b584-76f0-ac65-63c3e860dc9a/headers.json) · [Carga HTTP](file:///C:/Users/mfeli/.codex/visualizations/2026/12/20/01a29321-b584-76f0-ac65-63c3e860dc9a/load.json).

As evidências externas são locais e dependem da permanência da pasta de homologação. O checkpoint pré-existente contém o pacote anterior em publish-verified e o arquivo Biblioteca-Aurea-candidata.zip. Para recuperar a apresentação anterior, use esse pacote em uma pasta isolada. A candidata não tem metadados Git locais. Nenhum commit, merge, push ou deploy foi realizado.
