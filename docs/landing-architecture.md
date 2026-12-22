# Engenharia gráfica da Biblioteca Áurea

Motor aprovado integrado no repositório original. Consulte [a homologação consolidada e os limites medidos](intervencao1-homologacao.md). Os documentos de saneamento de 19 de dezembro descrevem o estado anterior.

## Construção

Na raiz do repositório original, execute `npm.cmd run build`. A receita exige as dependências já fixadas, Chrome ou Chromium e Python com Pillow. `scripts/build-home.mjs` produz o CSS, as entradas ESM, os links Razor, as versões das texturas e os manifests. O grafo em `docs/landing-build-graph.json` inclui os hashes das receitas, fontes, arquivos gerados e da raiz pública. O build remove os chunks que saíram do grafo. Execute `npm.cmd run verify:assets` e `npm.cmd run test:assets` para verificar a distribuição e a rejeição de artefatos alterados.

O gate de empacotamento também verifica as entradas no estágio Node do Docker e antes de gerar o pacote .NET. Para conferir cada arquivo público e descomprimir as variantes .br e .gz, execute `node scripts/audit-publish.mjs DIRETORIO_LOCAL`. A compressão aplicada pelo servidor deve ser medida separadamente.

## Ciclo de vida

`home.js` inicia o Silver e observa a proximidade dos capítulos III e IV de forma independente. Não há espera pela conclusão de outra seção. A página Razor já contém o texto, os links das 35 obras, a navegação e os títulos da estante. O CSS define a altura da estante antes da montagem. `assets.js` limita os decodificadores de cada preparação conforme memória e núcleos. O navegador prioriza os arquivos do capítulo inicial.

A densidade considera área real, DPR, memória, núcleos e limite de textura WebGL. O buffer permanece fixo durante o movimento. O modo reduzido respeita as mudanças da preferência durante a sessão. A página suspende o trabalho quando oculta e preserva os componentes no cache de navegação. Na saída definitiva, os componentes cancelam as observações, requisições e quadros e liberam recursos de renderização. A perda do contexto mantém o conteúdo em HTML, com retorno ao 3D por recarga.

## Capítulos I e II

- `scripts/build-silver.mjs` constrói as tábuas, frisos, costuras, miolo, guardas e 13 poses locais da lombada. O arquivo gzip contém o tamanho do cabeçalho em uint32 little endian, JSON alinhado a quatro bytes e blocos de índices Uint16 e atributos Float32. Cada intervalo contém deslocamento em bytes e número de elementos. As texturas ficam fora do rig.
- `binding.js` lê os blocos por vistas tipadas. Duas tábuas articuladas compartilham o eixo da costura. A lombada acompanha a bissetriz. O miolo interpola posições e normais na GPU. Frente, verso e corte da folha compartilham o mesmo cálculo de tangentes com comprimento constante em 48 segmentos. O mesmo modelo permanece montado nos dois capítulos.
- Um GLB com esqueleto exigiria pesos ou alvos de deformação para representar a lombada variável e a curvatura dependente da linha da folha. Manter a folha analítica ainda exigiria código no navegador. O formato dedicado reutiliza o descompressor do estúdio e dispensa carregador adicional. Em troca, exige manter gerador e leitor juntos. A escolha considera esses custos e o tamanho medido do rig. Não foi realizado um benchmark de decodificação de um GLB equivalente.
- `scripts/build-editorial-pages.mjs` usa o Razor e `page-artwork.js` para imprimir em substrato transparente e a ilustração sobre branco. `materials.js` combina tinta, grafite e papel no shader. Apenas a fibra controla o relevo das páginas. O programa metálico preserva pigmento, ouro, facetas e interferência do filme.
- `cinematics.js` concentra a trajetória e o amortecimento reversível. `scene.js` enquadra o livro, controla a luz, antecipa compilação e envio de mapas e aquece a passagem de profundidade. `atmosphere.js` desenha o gradiente, sombra de contato e partículas na mesma lista de renderização. A leitura estática e a saída da área visível encerram o ciclo de quadros.

## Capítulo III

`category-artwork.js` continua sendo a fonte artística. `categories.js` controla seleção, foco, toque, rolagem lateral, perspectiva, sombra e marcador. Cada interrupção parte das sete aberturas efetivamente apresentadas. `shelf-projection.js` inverte a projeção dos quatro cantos para determinar a posição horizontal que respeita a distância entre silhuetas. A posição do diamante vem dos dois cantos da face frontal. As dimensões do palco são lidas no redimensionamento.

`genre-atmosphere.js` mantém cada imagem decodificada em sua camada. Para peso w, a opacidade é w dividido pela soma dos pesos até essa camada, incluindo o fundo neutro. A regra de composição source-over recupera assim a contribuição desejada mesmo em reversões com três ou mais imagens. As capas são artes impressas estáticas; os tons físicos ficam em category-tones.js. Não há overlays animados, controladores SMIL ou atualização de holografia. O relógio da estante controla projeção física e ambientes. Os controles são liberados após preparar as faces e as atmosferas.

## Capítulo IV

`collection-model.js` preserva o modelo, os materiais e as duas faces disponíveis. O arco do carrossel dispensa a contracapa em tempo de execução. Uma geometria e os mapas compartilhados atendem às duas fileiras. `collection.js` prepara a vizinhança, mede o custo das submissões, aguarda compilação e texturas antes de mostrar cada volume e pausa o movimento automático durante a preparação visível. Os títulos funcionam como links independentes da consulta ao catálogo. Em falha, a capa original atende ao HTML.

## Verificação

Os testes em `tests/browser` cobrem a página real. `native-graphics.spec.mjs` também isola o Silver e os Universos. `reload.spec.mjs` mede a recarga comum e com cache ignorado no Chrome. `scripts/audit-graphics.mjs` registra métricas da integração e `scripts/load-home.mjs` envia somente leituras para o endereço de loopback na porta 5140. Passe a este último um caminho de saída JSON. Não execute carga simultaneamente com medições gráficas.

## Progressão temporal e distribuição

StoryMotion consome segundos reais, limitando deslocamento por segundo. O relógio reinicia na retomada de visibilidade. Fixture a 60 Hz preserva a trajetória aprovada. Readiness dos Universos depende das decodificações efetivas, sem RAF final obrigatório, com filas independentes e limitadas. Só fundos usam canvas com memória CPU; faces preservam bitmaprenderer. Pausas iniciais continuam bloqueantes.

Testes Linux usam Chromium completo/Xvfb/Mesa, sem reduzir DPR ou materiais. Leituras de uma pose são agregadas; velocidade usa timestamp do RAF que alterou a pose. Performance de referência é medida separadamente em Intel UHD.

Brotli/Gzip atendem somente paths estáticos públicos e MIME types explícitos. HTML/API com tokens ficam fora. Cache do catálogo usa namespace atômico e busca exata. PublicSiteUrl define origem HTTPS confiável para canonical/OG/sitemap; Host recebido não define URLs públicas. Só Home/catálogo sem filtros são indexáveis; noindex não substitui autorização. Logs usam o ambiente efetivo do host e correlação existente.


## Declaração acadêmica e fronteiras de logs

A declaração acadêmica é uma partial compartilhada entre Home e layout interno, acrescentada após o conteúdo existente do rodapé. A licença do código não se estende às artes de terceiros. Não foram alterados os 35 volumes nem suas fontes gráficas.

LogText.SingleLine escapa controles apenas nas propriedades registradas, preservando valores de domínio, busca e cache. Console/File usam eventos JSON compactos; correlação e ambiente efetivo permanecem. Sete regressões novas verificam controles e busca fria/quente. O CodeGraph voltou a responder no encerramento, com partes do índice ainda desatualizadas.

## Identidade e consolidação

_Favicon.cshtml atende aos dois layouts globais. SVG autossuficiente incorpora exatamente images/quill.webp; PNG e ICO usam o mesmo arquivo. O fundo é o bordô canônico #800E1B de identity.css. Navbar e rodapés permanecem preservados.

livros.zip foi removido após comparação das entradas com fontes canônicas e validação do build sem dependência do ZIP. Fontes artísticas utilizadas e receitas permanecem; máscaras, atlas e metadados exclusivos dos efeitos saíram da árvore ativa. Medições anteriores são registros históricos, não contratos do visual estático atual.


## Acervo consolidado

O capítulo IV consome somente as 35 edições aprovadas em `editions.json`, projetadas no manifesto público, com 105 WebP. As lombadas e contracapas aprovadas estão preservadas; os originais e comprovantes ficam fora de `wwwroot`, em `artwork-sources/acervo/provenance`. A substituição alterou dados, links e identificadores gerados; os fontes gráficos foram preservados byte a byte conforme `consolidation-integrity.json`. Evidências anteriores e ressalvas: [acervo-licensing.md](acervo-licensing.md).
