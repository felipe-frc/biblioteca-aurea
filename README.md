<div align="center">

<img src="Biblioteca.Web/wwwroot/images/quill.webp" alt="Emblema Biblioteca Áurea" width="84" />

# Biblioteca Áurea

**Engenharia de software e experiência editorial tridimensional para gestão bibliotecária**

[![Versão](https://img.shields.io/badge/versão-v4.0.0--alpha.3-800E1B?style=flat-square&labelColor=17293D)](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v4.0.0-alpha.3)
[![.NET](https://img.shields.io/badge/.NET-10.0-17293D?style=flat-square&logo=dotnet&logoColor=F2EEE5)](https://dotnet.microsoft.com/)
[![Three.js](https://img.shields.io/badge/Three.js-0.187.0-C49A45?style=flat-square&labelColor=17293D)](https://threejs.org/)
[![Testes .NET](https://img.shields.io/badge/testes_.NET-407_aprovados-17293D?style=flat-square&labelColor=800E1B)](https://github.com/felipe-frc/biblioteca-aurea/actions)
[![Cobertura](https://img.shields.io/badge/cobertura-89,59%25-C49A45?style=flat-square&labelColor=17293D)](https://github.com/felipe-frc/biblioteca-aurea/actions)
[![Playwright](https://img.shields.io/badge/Playwright-30_cenários-17293D?style=flat-square&labelColor=800E1B)](docs/public-area-closure.md)
[![Licença](https://img.shields.io/badge/licença-MIT-C49A45?style=flat-square&labelColor=17293D)](LICENSE.txt)

[Release `v4.0.0-alpha.3`](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v4.0.0-alpha.3) · [Arquitetura Gráfica](docs/landing-architecture.md) · [Homologação](docs/intervencao1-homologacao.md) · [CI / Actions](https://github.com/felipe-frc/biblioteca-aurea/actions)

</div>

---

## Apresentação e propósito

A **Biblioteca Áurea** é um sistema acadêmico de gestão de biblioteca física com catálogo público, área administrativa e API REST versionada, concebido sob uma identidade editorial contemporânea em **bordô** (`#800E1B`), **dourado** (`#C49A45`), **azul editorial** (`#17293D`) e **marfim** (`#F2EEE5`).

Na versão **`v4.0.0-alpha.3`**, o projeto combina uma fundação sólida em ASP.NET Core 10, Entity Framework Core e domínio desacoplado com uma nova área pública de leitura e descoberta construída em **Three.js / WebGL** e **CSS 3D** — unindo computação gráfica interativa, acessibilidade, otimização de assets e engenharia de software orientada a qualidade.

> **Nota editorial:** A exposição de obras na página inicial tem caráter bibliográfico e visual. A plataforma gerencia o ciclo de vida de empréstimos físicos e não realiza leitura digital integral dos livros.

---

## Vitrine visual

<p align="center">
  <img src="docs/images/showcase/hero-silver.webp" alt="Hero da Biblioteca Áurea com o livro institucional Silver em WebGL" width="100%" />
</p>
<p align="center"><sub><strong>Capítulo I — Hero:</strong> livro institucional Silver renderizado em WebGL com materiais PBR, iluminação dedicada e encadernação articulada.</sub></p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/images/showcase/sobre-livro-aberto.webp" alt="Capítulo II — Sobre a Biblioteca Áurea com o livro aberto" width="100%" /><br />
      <sub><strong>Capítulo II — Sobre:</strong> abertura contínua com deformação analítica das folhas.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/images/showcase/universos-literarios.webp" alt="Capítulo III — Universos literários em estante CSS 3D" width="100%" /><br />
      <sub><strong>Capítulo III — Universos literários:</strong> sete gêneros com projeção, gema e atmosfera própria.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/images/showcase/acervo-literario.webp" alt="Capítulo IV — Acervo literário com 35 obras" width="100%" /><br />
      <sub><strong>Capítulo IV — Acervo:</strong> exposição de 35 obras distribuídas em sete gêneros.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/images/showcase/epilogo.webp" alt="Epílogo da Biblioteca Áurea com assinatura manuscrita" width="100%" /><br />
      <sub><strong>Epílogo:</strong> assinatura editorial, navegação de serviços e aviso institucional.</sub>
    </td>
  </tr>
</table>

<p align="center">
  <img src="docs/images/showcase/mobile-hero.webp" alt="Responsividade mobile da Biblioteca Áurea (390×844)" width="260" /><br />
  <sub><strong>Responsividade mobile:</strong> adaptação de câmera, tipografia e enquadramento em 390 × 844 (DPR 2).</sub>
</p>

---

## Estado atual do desenvolvimento

A Biblioteca Áurea encontra-se em **desenvolvimento ativo** na série **`v4.0.0-alpha.3`**, integrada à branch `main` via [PR #12](https://github.com/felipe-frc/biblioteca-aurea/pull/12).

| Frente | Estado | Resumo |
| :--- | :---: | :--- |
| **Fundação de backend e domínio** | Implementada | Entidades, regras de negócio, serviços, autenticação por cookie, autorização por perfil, persistência EF Core e API `/api/v1`. |
| **Nova área pública (Home 4.0)** | Concluída | Identidade editorial, livro institucional Silver, quatro capítulos e epílogo, sete Universos Literários e acervo de 35 obras. |
| **Interfaces internas e de conta** | Em reconstrução | Catálogo, autenticação, área do leitor e painel administrativo passam por integração progressiva à nova identidade visual. |
| **Deploy em produção (Azure)** | Manual | Separado da integração contínua; acionado exclusivamente via `workflow_dispatch`. |

---

## Funcionalidades implementadas

- **Experiência pública editorial:** navegação em quatro capítulos e epílogo com rolagem reversível, tipografia *Cormorant Garamond* e *IBM Plex Mono*, e conteúdo HTML semântico de fallback.
- **Catálogo público:** busca textual, filtragem por categoria, status de disponibilidade e paginação com isolamento de cache por chave tipada.
- **Gestão bibliotecária completa:** cadastro e manutenção de livros, usuários, empréstimos, devoluções, reservas e renovações.
- **Autenticação e autorização:** cookies seguros, senhas com hash e controle de acesso por perfil (`Administrador` e `Leitor`).
- **Painel administrativo:** dashboard e histórico de movimentações.
- **API REST versionada (`/api/v1`):** DTOs dedicados, respostas padronizadas com `ProblemDetails` e documentação OpenAPI / Swagger.
- **Acessibilidade e adaptação:** suporte a teclado, toque, responsividade, preferência de movimento reduzido (`prefers-reduced-motion`) e alternativa sem WebGL/JS.

---

## Diferenciais técnicos

- **Rig 3D compacto e leitura analítica de páginas:** o livro institucional **Silver** utiliza um formato binário gzipado dedicado (gerado por `scripts/build-silver.mjs`) com tábuas articuladas, lombada guiada pela bissetriz e 48 segmentos analíticos de curvatura das folhas.
- **Estante CSS 3D com projeção invertida:** os sete Universos Literários preservam silhuetas, rotação, sombras e posicionamento dinâmico da gema usando capas impressas estáticas, eliminando overlays holográficos e reduzindo custo gráfico.
- **Acervo curado e otimizado:** 35 obras (cinco por gênero) com 105 texturas WebP totalizando **23.469.680 bytes** (~10,2% menor que a coleção anterior).
- **Pipeline de integridade e compressão:** build em Node/esbuild com verificação de hashes, grafo de build (`docs/landing-build-graph.json`), auditoria de empacotamento e compressão **Brotli/Gzip** restrita a assets estáticos públicos.
- **Fronteira de observabilidade endurecida:** logs estruturados com Serilog em JSON compacto e sanitização de caracteres de controle (`LogText.SingleLine`) contra falsificação de logs.

---

## Arquitetura

```mermaid
flowchart LR
    subgraph Client["Navegador (Experiência Pública & MVC)"]
        HTML["Razor Views + HTML Fallback"]
        THREE["Three.js 0.187.0 / WebGL\n(Silver & Acervo)"]
        CSS3D["CSS 3D\n(Universos Literários)"]
    end

    subgraph Web["Biblioteca.Web (ASP.NET Core 10)"]
        MVC["Controllers MVC"]
        API["API REST /api/v1\n(OpenAPI / Swagger)"]
        SVC["Serviços, Cache &\nSegurança (Cookie/CSRF)"]
    end

    subgraph Core["Biblioteca (Domínio)"]
        DOM["Entidades & Regras\nde Negócio"]
    end

    subgraph Data["Persistência"]
        EF["EF Core 10.0.15"]
        SQL["SQL Server (prod)\nSQLite (dev local)"]
    end

    subgraph Pipeline["Build & Validação"]
        ESB["esbuild + Python Pillow\n(Assets, WebP, Hashes)"]
        QA["xUnit + Playwright\n(407 testes · 30 cenários)"]
    end

    HTML --> MVC
    THREE --> HTML
    CSS3D --> HTML
    MVC --> SVC
    API --> SVC
    SVC --> DOM
    SVC --> EF
    EF --> SQL
    ESB -.->|"gera & valida"| THREE
    ESB -.->|"gera & valida"| CSS3D
    QA -.->|"verifica"| Web
```

| Camada | Responsabilidade |
| :--- | :--- |
| `Biblioteca` | Entidades e regras de domínio independentes de infraestrutura. |
| `Biblioteca.Web` | ASP.NET Core MVC/Razor, API REST `/api/v1`, serviços, EF Core, segurança e assets públicos. |
| `Biblioteca.Tests` | Testes unitários e de integração com xUnit e coleta de cobertura Coverlet. |
| `Biblioteca.Web/Frontend` | Módulos ESM do motor gráfico (renderização, materiais, cinematografia, carregamento e ciclo de vida). |
| `scripts/` e `tests/browser/` | Pipeline de construção/auditoria de assets e suíte Playwright ponta a ponta. |

---

## Stack tecnológica

| Categoria | Tecnologias |
| :--- | :--- |
| **Backend** | C# / .NET 10, ASP.NET Core MVC/Razor, Entity Framework Core `10.0.15` |
| **Dados** | SQL Server (produção) · SQLite (desenvolvimento local) |
| **API & Observabilidade** | Swashbuckle / OpenAPI `10.3.1`, ProblemDetails, Serilog `10.0.0` (JSON compacto) |
| **Frontend 3D & Editorial** | JavaScript ESM, Three.js `0.187.0`, WebGL 2, CSS 3D, Canvas, *Cormorant Garamond* & *IBM Plex Mono* |
| **Build & Assets** | Node.js 24, esbuild `0.28.2`, Python 3.12 / Pillow, WebP, Brotli & Gzip |
| **Testes & Automação** | xUnit, Coverlet, Playwright `1.65.2`, `pngjs` |
| **Qualidade & DevOps** | Docker, GitHub Actions, CodeQL, Gitleaks, `npm audit`, NuGet Audit |

---

## Segurança, testes e qualidade

### Métricas de referência (`v4.0.0-alpha.3`)

| Indicador | Anterior (`v4.0.0-alpha.2`) | Atual (`v4.0.0-alpha.3`) | Gate |
| :--- | ---: | ---: | :---: |
| Testes automatizados .NET | 381 | **407** | — |
| Cobertura de linhas registrada | 89,37% | **89,59%** | ≥ 80% |
| Cenários de navegador (Playwright) | — | **30** | — |
| Volume das texturas do acervo | — | **23.469.680 bytes** (~10,2% menor) | — |

### Oito verificações aprovadas antes do merge (`PR #12`)

- **Build & Test (.NET)**
- **Integration Tests**
- **Home 3D — Browser & assets**
- **Docker Build**
- **CodeQL**
- **CodeQL — C#**
- **Dependency Audit** (`npm` / `NuGet`)
- **Secret Scanning** (com exceções do Gitleaks escopadas exclusivamente a metadados públicos de integridade)

### Práticas de segurança

- Hashing de senhas, autorização por perfil e proteção antiforgery em formulários.
- Compressão Brotli/Gzip restrita a arquivos estáticos públicos com MIME types explícitos (excluindo HTML/API com tokens).
- Sanitização de caracteres de controle em logs (`LogText.SingleLine`).
- Credenciais externas ao repositório (User Secrets ou variáveis de ambiente).
- Deploy em produção desacoplado da integração contínua.

> **Limitações conhecidas:** pausas residuais podem ocorrer na primeira seleção de alguns gêneros conforme GPU/navegador; testes emulados não substituem dispositivos físicos e tecnologias assistivas reais. Detalhes em [`docs/intervencao1-homologacao.md`](docs/intervencao1-homologacao.md).

---

## Roadmap

- [x] Fundação de domínio, backend, API `/api/v1`, segurança e persistência relacional.
- [x] Reconstrução da área pública editorial com livro institucional Silver, Universos Literários e acervo de 35 obras (`v4.0.0-alpha.3`).
- [ ] Reconstrução e integração progressiva da experiência de autenticação e conta do leitor.
- [ ] Alinhamento visual do catálogo público completo e dos fluxos de empréstimo/reserva à nova identidade editorial.
- [ ] Evolução visual do painel administrativo mantendo as garantias de autorização e observabilidade.
- [ ] Ampliação de validações em dispositivos físicos e tecnologias assistivas reais.

---

## Execução local

### Pré-requisitos

- **.NET SDK 10**
- **Node.js 24**
- **Python 3.12** com Pillow (`requirements-build.txt`)
- **Chrome** ou **Chromium**

### Passo a passo

```bash
git clone https://github.com/felipe-frc/biblioteca-aurea.git
cd biblioteca-aurea

npm ci
python -m pip install -r requirements-build.txt
npx playwright install chromium

npm run build
dotnet restore Biblioteca.sln
```

Configure as credenciais iniciais fora do código (User Secrets ou variáveis de ambiente — consulte `Biblioteca.Web/appsettings.example.json`):

```bash
dotnet user-secrets set --project Biblioteca.Web "BootstrapAdmin:Username" "seu-usuario"
dotnet user-secrets set --project Biblioteca.Web "BootstrapAdmin:Password" "uma-senha-forte"
```

Execute a aplicação em modo `Development` (usa SQLite local automaticamente quando não há connection string SQL Server configurada):

```bash
dotnet run --project Biblioteca.Web --no-launch-profile -- --environment Development --urls http://localhost:5026
```

Acesse **`http://localhost:5026`** (ou `http://localhost:5026/#acervo` para ir diretamente ao acervo).

### Verificações locais

```bash
npm run verify:assets
npm run test:assets
npm run test:motion
npm test
dotnet test Biblioteca.sln --configuration Release
```

---

## Documentação técnica, licença e autoria

- [`docs/releases/v4.0.0-alpha.3.md`](docs/releases/v4.0.0-alpha.3.md) — notas sincronizadas da release `v4.0.0-alpha.3`.
- [`docs/landing-architecture.md`](docs/landing-architecture.md) — arquitetura gráfica, ciclo de vida e pipeline de build.
- [`docs/intervencao1-homologacao.md`](docs/intervencao1-homologacao.md) — medições, diagnóstico e limites conhecidos.
- [`docs/public-area-closure.md`](docs/public-area-closure.md) — registro histórico do encerramento técnico da área pública.
- [`docs/acervo-licensing.md`](docs/acervo-licensing.md) — procedência e ressalvas de licenciamento do acervo vigente.
- [`docs/history-regularization/README.md`](docs/history-regularization/README.md) — plano seletivo de regularização histórica.

### Finalidade acadêmica e recursos gráficos

A Biblioteca Áurea é um projeto acadêmico e demonstrativo, desenvolvido exclusivamente para fins educacionais, de estudo e apresentação de competências técnicas, sem finalidade comercial. As capas e elementos gráficos de obras literárias são utilizados para identificação bibliográfica e ilustração do catálogo; os respectivos direitos pertencem aos seus titulares. A licença do código-fonte não se estende a recursos gráficos de terceiros.

### Licença e autoria

Código-fonte licenciado sob **[MIT](LICENSE.txt)**.
Desenvolvido por **Marcos Felipe França** — [GitHub @felipe-frc](https://github.com/felipe-frc).
