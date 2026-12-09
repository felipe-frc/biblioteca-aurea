# Home V4 — Biblioteca Áurea

Implementação restrita à navegação, Hero, apresentação institucional e categorias. ASP.NET MVC/Razor, backend, autorização e páginas administrativas preservados. Nenhum recurso da referência é distribuído com o produto.

## Investigação da referência

Referência principal: [Stripe Press](https://stripe.press/). Investigação em Chrome, com Playwright e inspeção de DOM, estilos computados, rede e capturas em 1440 × 900 e 390 × 844. Também foram observadas a abertura de [Nomad Letters](https://stripe.press/book/nomad-letters), a passagem para a estante e a rolagem reversa.

| Aspecto | Evidência observada | Implementação própria |
| --- | --- | --- |
| Estrutura | Canvas cobrindo o viewport; masthead compacto; títulos em faixa; livro central e cenário independente; estante abaixo | Um canvas WebGL persistente, três capítulos e cenário 2D separado |
| Tipografia | Cardinal Fruit, título ativo de 52,59 px/57,85 px e tracking −1,58 px; Suisse Mono em controles de 11 px | Instrument Serif e DM Mono, fontes OFL locais; composição responsiva |
| Cor | Tema noturno preto observado; controles Morning/Noon/Night presentes | Papel claro `#f3f1e9`; paisagens e materiais variando por coleção |
| Objetos | Capa, lombada, miolo e páginas curvas; rotação revela a espessura | Geometria real compartilhada, capas em pivôs, miolo e endpapers curvos |
| Recursos | Rede solicitou `book.glb`, texturas KTX2 de diffuse, bump e foil | Texturas autorais geradas em canvas; nenhuma requisição para Stripe |
| Abertura | Clique abre o livro e muda para `/book/.../page/1`; páginas mantêm volume | Abertura/fechamento contínuos pelo scroll, conforme o escopo solicitado |
| Estante | Lombadas alinhadas; livros destacados avançam e revelam capas; seleção por teclado | Inserção progressiva, raycasting, projeção frontal, retorno ao sair, controles HTML por teclado/toque |
| Responsividade | Canvas reajusta ao viewport; livro e navegação mudam de escala | Câmera e layout adaptados; sem bloqueio da rolagem touch |

Complementos consultados: [Yuin Chien](https://yuinchien.com/p/stripe-press), [mesh3d](https://mesh3d.gallery/website/stripe-press), [landing.love](https://www.landing.love/sites/stripe-press-2/) e [WebGPU showcase](https://webgpu.com/showcase/3d-books-by-stripe-press/). As galerias corroboram Three.js/WebGL. Next.js foi identificado pelos recursos `_next`. Compressão Draco é citada pela galeria, mas não foi confirmada por decodificação do modelo.

Não foram determinados os valores internos originais de FOV, luzes, roughness, deformação de páginas, curvas de easing ou política de descarte GPU. Não se atribuem à referência os valores escolhidos para esta implementação. A inspeção não copiou ou incorporou bundles proprietários.

## Motor e integração

- Three.js **0.187.0**, sem React, R3F ou GSAP: a aplicação usa Razor e não necessita de outro framework.
- Câmera própria com FOV 34°, posição Z 9,6; livro-base 2,65 × 3,7 × 0,3 unidades. Luz hemisférica, duas direcionais, materiais Standard com textura de tecido e sombras discretas.
- Capas, contracapa, lombada e miolo independentes. Capa frontal gira em torno da encadernação; duas páginas editoriais mantêm geometria, normais e texturas durante a abertura. A imagem interna é uma **ilustração original**, sem alegação de representar uma instalação física real.
- Scroll usa smoothstep e interpolação exponencial por tempo. A entrada dura 1,2 s. Sem scroll hijacking; a posição é reversível. O cenário muda por crossfade e não pertence à geometria do livro.
- Texturas de categorias preparadas progressivamente perto da estante; geometrias e miolo compartilhados; no máximo três canvases de cenários em cache. Renderer para quando a cena estabiliza e quando a aba fica oculta. Dispose de texturas, materiais, geometrias, listeners, timers e renderer ao sair.
- DPR limitado a 1,35 no mobile e 1,7 no desktop, reduzido para 1 diante de quadros lentos. Perda de contexto WebGL ativa a alternativa HTML. Movimento reduzido elimina a interpolação contínua, mantendo estados de leitura. Sem JavaScript há folha de estilo própria para conteúdo e links.
- `HomeController` consulta categorias persistidas sem escrever no banco. O ViewModel associa as oito coleções editoriais por nome normalizado e inclui outras categorias reais. IDs e URLs não são simulados.
- O catálogo MVC recebeu apenas `categoriaId`, isolamento do cache, indicação do filtro e preservação do parâmetro na busca/paginação. Filtro inexistente retorna vazio.
- “Minha biblioteca” usa o endpoint de login já existente, token CSRF e cookie atual. Não foi construída uma área autenticada nova; o leitor segue para o catálogo e o administrador para seu painel.

## Arquivos principais

| Arquivo/grupo | Responsabilidade |
| --- | --- |
| `Views/Shared/_LayoutHome.cshtml`, `Views/Home/Index.cshtml` | Navbar, capítulos, semântica, alternativa HTML e entrada de acesso |
| `Frontend/home.js` | Carregamento, teclado, seleção e integração com autenticação existente |
| `Frontend/book.js` | Geometria reutilizável, articulação, páginas e materiais |
| `Frontend/scene.js` | Câmera, luzes, scroll, estante, interação e ciclo de vida GPU |
| `Frontend/art.js` | Paisagens, capas, lombadas e ilustração autorais |
| `wwwroot/css/home-*.css`, `wwwroot/fonts/`, `wwwroot/js/home/` | Assets locais, licenças e bundle publicado |
| `HomeController`, `HomeIndexViewModel`, `CatalogoController`, `CatalogoIndexViewModel`, `Views/Catalogo/Index.cshtml` | Dados reais e filtro integrado ao catálogo |
| `scripts/`, `tests/browser/`, `playwright.config.mjs`, `.github/workflows/ci.yml` | Build reproduzível, investigação e validação automatizada |

Dependências de desenvolvimento: esbuild **0.28.2**, Playwright **1.65.2** e pngjs **7.0.0**. O último decodifica capturas para comparação por pixel. Lockfile versionado. Three.js usa MIT; fontes e licenças OFL estão junto aos assets. Nenhuma dependência NuGet adicionada.

## Reprodução e evidências

```powershell
npm ci
npm run build
dotnet test Biblioteca.sln --configuration Release --collect:"XPlat Code Coverage" --settings coverlet.runsettings
npm test
```

`npm test` inicia um servidor Development local quando necessário e não redefine senhas existentes. Em Windows usa Chrome instalado; no CI usa Chromium do Playwright. O workflow publica as capturas como artefato `home-v4-browser`.

Evidências locais, deliberadamente fora do Git: `TestResults/home-v4/`. Capturas: `hero.png`, `sobre.png`, `fechamento.png`, `estante.png`, `estante-fantasia.png`, `hero-reversa.png`, `mobile-hero.png`, `mobile-sobre.png`, `mobile-estante.png`, `reduced-motion.png` e `fallback.png`. Referência e métricas observadas: `reference/`. Relatório automatizado: `browser-results.json`. Tempos e razão de pixels diferentes no retorno: `performance.json`.

Validação .NET final: **385 testes aprovados**, cobertura **89,36%** (4.851/5.428 linhas), acima do gate de 80%. Compilação final sem avisos. Auditorias npm e NuGet sem vulnerabilidades. Docker build e endpoints live/ready do contêiner aprovados. O scanner da árvore completa encontrou apenas arquivos locais ignorados de Visual Studio/DataProtection; o diff legítimo e os commits são verificados separadamente sem publicar esses arquivos.

Validação final de navegador: **8/8 aprovados em 48,2 s**. Inclui desktop, abertura/fechamento e retorno, seleção por teclado, toque mobile, movimento reduzido, ausência de WebGL, JavaScript desabilitado, login com CSRF e cabeçalhos de segurança. O retorno à Hero teve **0% de pixels diferentes**. Primeiro quadro 3D na última execução: **1,77 s** desde a navegação, medido localmente.

Nota de execução local: na primeira inicialização, o inicializador já existente evoluiu o esquema SQLite e executou a rotação administrativa habilitada na configuração local. Identificado esse comportamento, as execuções seguintes utilizaram `BootstrapAdmin__ResetExistingPassword=false` somente no processo de avaliação. Não houve alteração das regras de autenticação ou das configurações de produção.

## Divergências e limites reais

- Não há equivalência visual 1:1: as paisagens são ilustrações procedurais, a paleta principal é clara e as capas são próprias. Não foram reproduzidos o acabamento fotográfico, foil, shaders proprietários, lupa, paginação interna ou loja da referência.
- O banco Development deste checkout não contém categorias. As oito coleções aparecem como prévias, explicitamente indisponíveis; os links só são habilitados quando as categorias correspondentes existem no backend. Nenhum cadastro ou dado fictício foi inserido. A filtragem foi testada com entidades isoladas na suíte .NET.
- A área completa do leitor continua fora do escopo. A autenticação reutiliza os mecanismos existentes.
- Medições locais não representam desempenho de produção. O primeiro quadro 3D foi medido entre 1,77 s e 2,23 s em execuções Chrome locais; a comparação de retorno teve 0% de pixels diferentes.
- SQL Server e CodeQL dependem dos jobs existentes do GitHub Actions. A suíte local inclui a validação relacional SQLite; sem a variável de conexão SQL Server, o teste específico desse provedor retorna antecipadamente e não prova execução SQL Server.
- Nenhum merge, release ou deploy foi autorizado ou realizado. A aprovação visual do proprietário continua necessária.

URL de avaliação: **http://127.0.0.1:5026/**. Branch: `feat/v4-stripe-press-home`.
