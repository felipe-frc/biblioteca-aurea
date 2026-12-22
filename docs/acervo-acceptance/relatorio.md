# Acervo · validação local

Referência 31a0e7704e353f4e0e12ebd6113c8bc8795b4e35. Chrome, DPR 1. ANGLE (Intel, Intel(R) UHD Graphics (0x0000A7A8) Direct3D11 vs_5_0 ps_5_0, D3D11). Desktop 1440 × 900 e toque emulado 390 × 844. Cinco processos por versão e tela. Cada processo faz uma navegação fria e uma segunda navegação no mesmo perfil. SQLite sintético local.

Medianas de cinco execuções. P50, P95 e P99 por execução, seguidos da mediana. Máximos absolutos e contagens acumuladas nas cinco passagens. FPS e frames por 1,8 s após a prontidão. Prontidão medida desde a rolagem dos Universos. Long tasks desde o início da página, inclusive outros capítulos. Heap JS aproximado, sem VRAM. Transferências são do caminho /acervo/ observado pelo navegador, incluindo manifests e materiais. Cache quente não implica transferência zero.

|Versão|Tela|Cache|FPS|P50 ms|P95|P99|Pico ms|Frames >100 ms|Pronto ms|Long tasks|Maior task ms|Heap MiB|Recursos|MiB rede|Recurso mais lento ms¹|
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
|base|1440|frio|60.26|16.7|16.9|16.9|17|0|873.3|17|154|14.15|46|11.65|26.4|
|nova|1440|frio|60.45|16.7|16.9|16.9|17.1|0|839.3|17|128|13.88|46|11.69|16.9|
|base|1440|quente|60.3|16.7|16.9|16.9|17|0|842.4|9|58|18.18|46|0.01|5.5|
|nova|1440|quente|60.17|16.7|16.9|16.9|17|0|828.5|9|94|18.07|46|0.0|2.9|
|base|390|frio|60.24|16.7|16.8|16.9|17.1|0|827.5|17|153|12.8|32|7.1|9.2|
|nova|390|frio|60.33|16.7|16.9|16.9|17|0|833.9|19|107|12.72|32|7.12|5.5|
|base|390|quente|60.48|16.7|16.9|16.9|17|0|339.3|6|77|18.5|30|0.0|3.6|
|nova|390|quente|60.33|16.7|16.9|16.9|33.5|0|334.8|10|73|15.47|30|0.0|1.8|

¹ Mediana do maior tempo de recurso por passagem. Não isola upload, decodificação nem custos do driver. A janela de FPS não abrange a transição anterior. Dados completos em base.json e nova.json.

## Integridade

105 WebP RGB em 35 posições. 26.139.476 → 23.469.680 bytes. Mantidos largura, altura, espessura, geometria, parâmetros PBR e canais por posição. Arte original encaixada sem corte com margem tonal quando necessário. As resoluções dos originais variam. A ampliação para as dimensões de cada textura não cria detalhe novo. Sem ISBN presumido. A consulta do catálogo usa o título, sem inclusão de livros na base de dados.

Em diferencas.json cada par contém SHA-256 de referência e da prévia. null indica ausência naquela árvore. 105 arquivos anteriores e um chunk ficam fora da prévia, 105 novos e um chunk entram, seis arquivos mudam. Fontes protegidos preservados. Os dois JavaScripts gerados coincidem byte a byte após normalizar o identificador do módulo e a versão do acervo. A árvore de referência retém todos os arquivos anteriores.

## Procedência

Ver galeria.html, licencas.json e texturas.json. Standard Ebooks dedica as contribuições editoriais a CC0. Os quadros subjacentes foram examinados separadamente pelos créditos e prazos brasileiros, preservando atribuição e integridade. Usadas revisões históricas em O Conde de Monte Cristo e O Grande Gatsby. Para Verne, ver as encadernações de 1876 e 1873. As fichas não identificam o artista da encadernação. A análise depende do caráter anônimo da publicação original. Não há autorização para publicar nesta etapa.

## Estantes e catálogo

base · 10 execuções, 10 com foco e consulta correta nos 35 links, 20 de 20 ciclos com movimento das duas estantes em 650 ms, 20 entradas no catálogo, 10 retornos finais com 35 links, 0 erros registrados. Detalhes em ciclos.json.

nova · 10 execuções, 10 com foco e consulta correta nos 35 links, 20 de 20 ciclos com movimento das duas estantes em 650 ms, 20 entradas no catálogo, 10 retornos finais com 35 links, 0 erros registrados. Detalhes em ciclos.json.


## Leitura dos resultados

O maior tempo para prontidão em desktop frio foi de 1.369 ms na referência e 1.362 ms na prévia. Inicialização mobile fria variou entre 326 e 840 ms na referência e 355 e 838 ms na prévia. As diferenças de mediana devem ser lidas considerando a dispersão e o tamanho da amostra. Houve três tarefas acima de 100 ms em cada versão no período completo observado. A janela em movimento após prontidão incluiu um frame de 33,5 ms na prévia mobile quente, contra pico de 17 ms no mesmo cenário da referência. Nenhum frame acima de 100 ms nessa janela. Os picos preexistentes de outros capítulos permanecem fora do escopo.

As texturas completas caíram 10,2% em bytes. A mediana de rede fria do subconjunto inicial cresceu aproximadamente 0,04 MiB em desktop e 0,02 MiB em mobile. Portanto a paridade estrita de bytes no primeiro carregamento não foi atingida. Sem alteração do carregador, da quantidade mediana de recursos por cenário ou da resolução. Os tempos incluem a política de espera do Playwright. Não há garantia de 60 FPS em outros dispositivos.

A análise de nitidez compara cada frente codificada com a sua própria fonte, na escala de referência de 768 px, sem as margens. PSNR de luminância mediano de 49,94 dB, mínimo de 43,99 dB. Razão mediana do gradiente de luminância de 0,989. É uma verificação de fidelidade de codificação. A comparação estética entre artes diferentes depende da aprovação visual. Ver nitidez.json.

O roteiro ciclos.mjs verifica foco e busca nos 35 links por execução. Em cada passagem há dois acessos completos ao catálogo por clique ou toque e retorno. Os dois destinos amostrados na prévia são Jane Eyre e Crime e Castigo. A existência de registros no catálogo não foi presumida. Sem erros de JavaScript, WebGL ou HTTP detectados nos roteiros de medição e navegação.

## Execução e limites

Build Release sem avisos ou erros. 407 testes .NET, 30 Playwright, dois de movimento e um de empacotamento aprovados. Validadas 214 referências e 236 arquivos públicos. O inventário de hashes baseline.json inclui as dependências declaradas e seus locks. O único arquivo diferente entre a pasta oficial local em 15281b4 e a referência solicitada foi .github/workflows/main_biblioteca-aurea.yml. Nenhuma edição na pasta oficial. As duas árvores dentro deste ambiente são isoladas e servidas separadamente. A galeria comparativa é externa à aplicação.

Para reabrir após encerrar o processo local, use node curadoria/host.mjs nova na raiz Biblioteca-candidata-acervo. A URL é http://127.0.0.1:5282/#acervo. Não apontar para a base oficial. A prévia é uma projeção de validação, sem integração, exclusão definitiva ou publicação.

Verificação gráfica complementar base em grafica-base/audit.json. Contagem de texturas por renderizador ao fim dos ciclos [47, 28]. A contagem não mede bytes residentes na GPU.

Verificação gráfica complementar nova em grafica-nova/audit.json. Contagem de texturas por renderizador ao fim dos ciclos [28, 47]. A contagem não mede bytes residentes na GPU.
