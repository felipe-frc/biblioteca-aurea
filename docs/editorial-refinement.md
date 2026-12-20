# Consolidação editorial e Gêneros Literários

> Registro histórico. Os caminhos, scripts e restrições descritos abaixo refletem aquela intervenção. A arquitetura vigente e o saneamento de 19/12/2026 estão em [landing-architecture.md](landing-architecture.md) e [graphics-sanitation.md](graphics-sanitation.md).

Implementação de 15 de dezembro de 2026, disponível em [localhost:5099](http://localhost:5099/).

## Alterações

Navbar com marca em duas linhas, espaçamento para o acento, índices romanos, marcador de página e ornamentos dourados. Os links mantêm IBM Plex Mono, peso 500 e estilo normal. Nos ambientes escuros, a navegação usa marfim para conservar a legibilidade.

A interface externa da Hero apresenta Capítulo I e a frase em três linhas, com itálico vinho. Sobre mantém o livro e o conteúdo interno. Os módulos de geometria, materiais, iluminação, partículas, câmera, articulação e diagramação interna foram comparados por SHA-256 e permaneceram idênticos ao início desta intervenção.

Categorias recebeu Capítulo II, cabeçalho editorial, indicador ornamental ativo e rodapé com contador, nome e link. O fundo cinza neutro permanece e retorna ao sair da interação. A escala anterior dos livros foi mantida nas resoluções desktop verificadas. A economia de espaço ocorreu no cabeçalho e na área vazia da estante.

## Resultado por gênero

| Gênero | Resultado |
| --- | --- |
| Romance | Fundo carmim `#641D2C`, título `#F5DDB5`, capa e efeito do coração preservados. |
| Fantasia | Atmosfera e fogo preservados. Contaminação branca nas bordas de frente, verso e lombada corrigida. |
| Ficção Científica | Fundo preservado, título bronze `#50372A`. Duração das animações térmicas multiplicada por 2,5, equivalente a 40% da velocidade anterior. |
| Aventura | Ondas cromáticas animadas sobre a máscara existente, com título verde `#314F3D` e fundo preservado. |
| Clássicos | Fundo `#D9CBB3`, título `#88601E`. Formação progressiva e reflexo nas fissuras da máscara original. |
| Infantojuvenil | Estrelas existentes com durações, fases e intensidades independentes e reflexos localizados. Fundo noturno e ilustração preservados. |
| Terror e Suspense | Névoa mais perceptível em duas camadas lentas, concentrada na região da mansão. Iluminação, tipografia e fundo preservados. |

As 21 superfícies principais dos sete livros foram examinadas. A correção de bordas alterou 16.999 pixels contaminados em dez texturas, sem recorte, redimensionamento ou modificação dos originais externos. O inventário está em [edges.json](../TestResults/editorial/edges.json).

## Arquivos desta intervenção

- `Biblioteca.Web/Views/Shared/_LayoutHome.cshtml` e `Views/Home/Index.cshtml`.
- `Biblioteca.Web/Frontend/home.js`, `categories.js` e `category-effects.js`.
- `Biblioteca.Web/wwwroot/css/identity.css` e `home-v4.css`.
- Dez PNGs de bordas relacionados em `edges.json`, em `wwwroot/assets/home/categories/books`.
- `scripts/repair-category-edges.mjs`, que documenta e permite reproduzir a correção específica das bordas.
- `playwright.config.mjs`, com porta local configurável para validar a versão recompilada sem reutilizar um servidor antigo.
- `tests/browser/editorial.spec.mjs`, expectativas cromáticas de `home.spec.mjs` e comparação opcional de baseline em `typography.spec.mjs`.
- Bundles gerados pelo build existente em `wwwroot/js/home`.

Alterações locais de intervenções anteriores foram preservadas e não integram esta lista.

## Validações

- Build frontend aprovado. Build Release da solução aprovado, sem erros ou avisos.
- Testes direcionados aprovados para composição, os sete efeitos e ausência de colisões, toque, teclado, redução de movimento, fontes oficiais, preservação do livro institucional, vinculação dos links e ausência de violações da política de conteúdo.
- Inspeção de desktop em 1440 × 900, 1366 × 768 e 1075 × 616, além de mobile em 390 × 844. No desktop, navbar, cabeçalho, títulos, estante e rodapé cabem na viewport sem reduzir a escala anterior dos livros. Mobile conserva a rolagem da página e a navegação horizontal da estante.
- Capturas de fases distintas dos efeitos, incluindo estrelas, iridescência, fissuras e névoa. Nenhum benchmark de desempenho foi realizado.
- `git diff --check` aprovado.

[Home final](../TestResults/editorial/hero.png), [Categorias no estado neutro](../TestResults/editorial/neutral.png), [Hero mobile](../TestResults/editorial/mobile-hero.png) e [enquadramento medido](../TestResults/editorial/framing.json).

## Limitação local

A API local `/api/v1/categorias` retorna uma lista vazia. Quando há um cadastro correspondente, o rodapé aponta para `/Catalogo?categoriaId=...`. Sem cadastro, apresenta “EXPLORAR O ACERVO” e aponta para `/Catalogo`. A associação dos sete gêneros aos IDs foi validada com resposta controlada no teste, sem inserir dados ou alterar o backend. O filtro real por gênero depende dos cadastros do ambiente.

A aprovação estética final permanece com o proprietário. Não houve commit, push, merge ou deploy.
