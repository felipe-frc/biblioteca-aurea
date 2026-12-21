[![CI (.NET)](https://github.com/felipe-frc/biblioteca-aurea/actions/workflows/ci.yml/badge.svg)](https://github.com/felipe-frc/biblioteca-aurea/actions/workflows/ci.yml)
[![codecov](https://codecov.io/github/felipe-frc/biblioteca-aurea/graph/badge.svg?token=2L8U69ZZ33)](https://codecov.io/github/felipe-frc/biblioteca-aurea)
![Coverage Gate](https://img.shields.io/badge/coverage%20gate-80%25-brightgreen)
![REST API](https://img.shields.io/badge/REST%20API-v1-0A66C2)
![OpenAPI](https://img.shields.io/badge/OpenAPI-3.0-6BA539?logo=openapiinitiative&logoColor=white)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE.txt)

# 📚 Biblioteca Áurea

Projeto acadêmico e institucional de gerenciamento e empréstimo de **livros físicos**, desenvolvido com **ASP.NET Core MVC**, **API REST versionada**, **Entity Framework Core** e **Azure SQL Server**, com foco em arquitetura em camadas, regras de negócio, autenticação administrativa, contratos HTTP com DTOs, testes automatizados, cobertura de código com quality gate, CI/CD e deploy em nuvem.

O projeto combina uma aplicação web MVC/Razor com uma **API REST `/api/v1` documentada por OpenAPI/Swagger**, permitindo demonstrar tanto desenvolvimento web tradicional com .NET quanto construção de back-end para consumo por aplicações externas.

A aplicação possui **catálogo público para visitantes**, **área administrativa protegida por login**, **dashboard com indicadores**, cadastro de livros e usuários, controle de empréstimos, devoluções, atrasos e histórico de movimentações.

---

## Estado da integração gráfica

PR #12 integra Silver, sete Universos Literários e exposição de 35 obras com o visual aprovado. O sistema gerencia biblioteca física, catálogo, empréstimos, reservas, devoluções e acesso por perfil; a exposição gráfica não fornece leitura digital dos livros.

Código `b0c51ea`: 407 testes .NET (400 preservados + sete regressões de logs), cobertura 89,59%; 30 testes locais de navegador anteriores preservados e 11 estados visuais/oito casos de rodapé revalidados. Suítes integrais do SHA definitivo são acompanhadas no PR. A [homologação consolidada](docs/intervencao1-homologacao.md) distingue testes locais, CI e limitações. **Sem aprovação para oficialização**: pausas iniciais e direitos de distribuição não comprovados. Sem merge/release/deploy nesta intervenção.

Frontend local: `npm ci`, navegadores compatíveis de `npx playwright install chromium`, `npm run build`, `npm run verify:assets`, `npm run test:motion`, `npm run test:assets` e `npm test`. Build gráfico exige Python/Pillow de requirements-build.txt. Benchmarks devem rodar separados de build/carga. Configure `PublicSiteUrl` com a origem HTTPS confiável ao mudar de hospedagem; nenhuma credencial pertence ao repositório.

## 🔗 Links Rápidos

- 🌐 **Deploy:** [Biblioteca Áurea no Azure](https://biblioteca-aurea-gec0a3cnafddecgz.brazilsouth-01.azurewebsites.net/)
- 📘 **Swagger / API:** [Biblioteca Áurea API](https://biblioteca-aurea-gec0a3cnafddecgz.brazilsouth-01.azurewebsites.net/swagger)
- 📂 **Repositório:** [github.com/felipe-frc/biblioteca-aurea](https://github.com/felipe-frc/biblioteca-aurea)
- 🧪 **Actions:** [GitHub Actions](https://github.com/felipe-frc/biblioteca-aurea/actions)
- 📊 **Cobertura:** [Codecov](https://codecov.io/github/felipe-frc/biblioteca-aurea)

> ⚠️ A aplicação está hospedada no plano gratuito do Azure App Service. O primeiro acesso pode levar alguns segundos enquanto o servidor inicializa.

---

## 📌 Objetivo do Projeto

A **Biblioteca Áurea** foi criada para demonstrar, em um projeto completo de portfólio, conhecimentos práticos em desenvolvimento back-end e web com .NET.

O projeto cobre desde regras de domínio até publicação em nuvem, incluindo:

- desenvolvimento web com **ASP.NET Core MVC e Razor Views**;
- construção de **API REST versionada**;
- endpoints HTTP seguindo semântica REST;
- contratos de entrada e saída utilizando **DTOs**;
- documentação da API com **OpenAPI 3.0 e Swagger UI**;
- respostas padronizadas de erro com **ProblemDetails**;
- persistência com **Entity Framework Core** e **Azure SQL Server**;
- autenticação por cookie para proteção da área administrativa;
- proteção dos endpoints de escrita da API;
- respostas `401 Unauthorized` e `403 Forbidden` apropriadas para `/api`;
- separação entre área pública e área administrativa;
- regras de negócio para livros, usuários, empréstimos e devoluções;
- uso de **ViewModels tipados** no MVC;
- testes automatizados com **xUnit**;
- cobertura de testes com **Coverlet** e **Codecov**;
- medição configurada por `coverlet.runsettings`;
- **quality gate de 80% de cobertura de linhas** no CI;
- CI/CD com **GitHub Actions**;
- deploy no **Azure App Service**;
- configuração segura com **User Secrets**, variáveis de ambiente e arquivo de exemplo sem credenciais reais.

---

## ⭐ Destaques Técnicos

- Arquitetura organizada em projetos separados para domínio, aplicação web e testes.
- Aplicação **MVC/Razor e REST API coexistindo no mesmo back-end ASP.NET Core**.
- API versionada em `/api/v1`.
- CRUD REST de livros com `GET`, `POST`, `PUT` e `DELETE`.
- DTOs independentes das entidades de domínio.
- Respostas HTTP utilizando `200`, `201`, `204`, `400`, `401`, `404` e `409`.
- Erros de API padronizados com `ProblemDetails`.
- Swagger/OpenAPI expondo somente endpoints `/api`.
- Catálogo público acessível sem login.
- Área administrativa protegida por autenticação.
- Endpoints `GET` da API públicos e operações de escrita protegidas.
- Dashboard com indicadores de acervo, usuários e empréstimos.
- Controllers MVC usando ViewModels tipados.
- Redução de dependência de `ViewBag` nas telas principais.
- Controle de empréstimos ativos, atrasados, devolvidos e devolvidos com atraso.
- Validações de regras de negócio no domínio.
- Services reutilizados pelo MVC e pela API para evitar duplicação de regras.
- Entity Framework Core com migrations.
- Azure SQL Server como banco de dados em produção.
- Fallback seguro para SQLite em desenvolvimento local.
- Autenticação administrativa com senha em hash e bootstrap sem credenciais fixas no código.
- Headers de segurança e desabilitação de cache para rotas administrativas.
- Arquivo `appsettings.example.json` como template de configuração.
- **407 testes automatizados**.
- **89,59% de cobertura de linhas**.
- Quality gate no CI: o workflow falha abaixo de **80%** (cobertura consolidada).
- Relatório de cobertura publicado como artifact e enviado ao Codecov.
- Health checks dedicados em `/health/live` e `/health/ready`.
- Ambiente reproduzível com **Docker** e **Docker Compose** (com SQL Server).
- Pipeline automatizado de build, testes, cobertura, testes de integração com SQL Server, segurança (CodeQL, Secret Scanning, Dependency Audit), build Docker e deploy.

---

## 🚀 Funcionalidades

### 🌐 Área Pública

A área pública permite que visitantes consultem o acervo sem autenticação.

- Página inicial institucional;
- Catálogo público de livros;
- Busca por título, autor ou editora;
- Filtro por disponibilidade;
- Paginação no catálogo;
- Exibição de informações bibliográficas;
- Layout responsivo.

### 🔌 API REST v1

A aplicação também expõe uma API REST para consulta e gerenciamento do catálogo de livros.

Base da API:

```txt
/api/v1
```

#### Endpoints

| Método   | Endpoint                  | Autenticação          | Descrição                                                    |
| -------- | ------------------------- | --------------------- | ------------------------------------------------------------ |
| `POST`   | `/api/v1/auth/login`      | Pública               | Autenticação segura por cookie (`Administrador` ou `Leitor`) |
| `POST`   | `/api/v1/auth/logout`     | Autenticada           | Encerra sessão                                               |
| `GET`    | `/api/v1/auth/session`    | Pública               | Consulta sessão autenticada                                  |
| `POST`   | `/api/v1/auth/change-password` | Autenticada      | Alteração segura de senha                                    |
| `GET`    | `/api/v1/auth/antiforgery-token` | Pública        | Obtém token CSRF (`X-CSRF-TOKEN`)                            |
| `GET`    | `/api/v1/livros`          | Pública               | Lista livros (contrato legado)                               |
| `GET`    | `/api/v1/livros/paginado` | Pública               | Busca paginada por título/autor/editora/ISBN e filtros       |
| `GET`    | `/api/v1/livros/{id}`     | Pública               | Consulta obra com metadados, categorias e exemplares         |
| `POST`   | `/api/v1/livros`          | Administrador         | Cadastra obra (com ISBN-10/13, sinopse, capa HTTPS, categorias) |
| `PUT`    | `/api/v1/livros/{id}`     | Administrador         | Atualiza obra e metadados                                    |
| `DELETE` | `/api/v1/livros/{id}`     | Administrador         | Remove obra sem empréstimos/reservas vinculados              |
| `GET/POST/PUT/PATCH` | `/api/v1/exemplares` | Administrador | Gestão de exemplares físicos e status operacional            |
| `GET/POST/PUT/DELETE` | `/api/v1/categorias` | Pública (`GET`) / Admin | Categorias literárias                                        |
| `GET/POST/PUT/DELETE` | `/api/v1/usuarios` | Administrador | Leitores e provisionamento seguro de acesso (`/{id}/acesso`) |
| `GET/POST` | `/api/v1/emprestimos`   | Administrador         | Empréstimos por exemplar, devoluções e renovações            |
| `GET/POST` | `/api/v1/reservas`      | Admin / Leitor        | Fila FIFO de reservas, cancelamento, atendimento e expiração |
| `GET/POST` | `/api/v1/me/*`          | Leitor                | Área pessoal isolada (perfil, empréstimos, histórico, reservas, renovação) |
| `GET`    | `/api/v1/dashboard`       | Administrador         | Indicadores consolidados, movimentações e vencimentos        |
| `GET`    | `/api/v1/relatorios/*`    | Administrador         | Empréstimos, devoluções, obras mais emprestadas, categorias, disponibilidade, reservas, atrasos e utilização |
| `GET`    | `/api/v1/auditoria`       | Administrador         | Histórico auditável de operações administrativas             |

#### Códigos HTTP utilizados

```txt
200 OK
201 Created
204 No Content
400 Bad Request
401 Unauthorized
403 Forbidden
404 Not Found
409 Conflict
```

A API utiliza `ProblemDetails` para padronizar respostas de erro.

Exemplo:

```json
{
  "title": "Livro não encontrado.",
  "status": 404,
  "detail": "Livro não encontrado."
}
```

#### Exemplo de criação

```json
{
  "titulo": "Clean Code",
  "autor": "Robert C. Martin",
  "editora": "Alta Books",
  "edicao": "1ª edição",
  "dataPublicacao": "2008-08-01",
  "numeroPaginas": 425
}
```

#### Contratos da API

A API não expõe diretamente as entidades de domínio.

São utilizados DTOs específicos:

```txt
LivroRequestDto
LivroResponseDto
```

O fluxo é:

```txt
JSON
  ↓
LivroRequestDto
  ↓
Controller REST
  ↓
LivroAppService
  ↓
Entidade Livro
  ↓
Regras de domínio
  ↓
Persistência
```

Na resposta:

```txt
Entidade Livro
  ↓
LivroResponseDto
  ↓
JSON
```

Isso reduz o acoplamento entre o modelo interno da aplicação e o contrato HTTP externo.

---

## 📘 OpenAPI / Swagger

A REST API possui documentação interativa gerada com **Swagger/OpenAPI**.

Durante a execução local:

```txt
http://localhost:5026/swagger
```

Documento OpenAPI:

```txt
http://localhost:5026/swagger/v1/swagger.json
```

No ambiente publicado:

```txt
https://biblioteca-aurea-gec0a3cnafddecgz.brazilsouth-01.azurewebsites.net/swagger
```

O Swagger foi configurado para documentar apenas endpoints que começam com:

```txt
/api/
```

Dessa forma, controllers MVC como login, dashboard e telas administrativas não aparecem na documentação da API.

A documentação apresenta:

- endpoints disponíveis;
- métodos HTTP;
- parâmetros;
- request body;
- schemas dos DTOs;
- possíveis códigos de resposta;
- `ProblemDetails`.

---

## 🔐 Área Administrativa

A área administrativa é protegida por login e concentra as operações de gerenciamento.

### 📊 Dashboard

- Total de livros;
- Livros disponíveis;
- Livros emprestados;
- Total de usuários;
- Total de empréstimos;
- Empréstimos ativos;
- Empréstimos atrasados;
- Empréstimos devolvidos;
- Últimos empréstimos realizados;
- Atalhos rápidos para cadastros e consultas.

### 📚 Livros

- Cadastro de livros;
- Edição de livros;
- Exclusão com proteção quando houver empréstimos vinculados;
- Listagem administrativa paginada;
- Busca por título, autor ou editora;
- Filtro por disponibilidade;
- Controle de disponibilidade;
- Dados bibliográficos completos.

### 👥 Usuários

- Cadastro de usuários;
- Edição de usuários;
- Exclusão com bloqueios quando houver empréstimos ativos ou histórico;
- Listagem administrativa paginada;
- Indicador de usuários inadimplentes.

### 🔄 Empréstimos

- Registro de novos empréstimos;
- Devolução de livros;
- Cálculo de prazo previsto de devolução;
- Identificação de empréstimos em atraso;
- Filtro por status;
- Diferenciação entre ativos, atrasados e devolvidos;
- Histórico de movimentações.

---

## 🔐 Autenticação e Segurança

A aplicação possui uma área administrativa protegida para demonstrar autenticação, autorização e separação entre operações públicas e internas.

Por segurança, as credenciais reais do ambiente publicado no Azure **não são armazenadas no repositório** e **não são expostas no README**.

As chaves utilizadas para o bootstrap do primeiro administrador são:

```txt
BootstrapAdmin:Username
BootstrapAdmin:Password
```

No Azure App Service:

```txt
BootstrapAdmin__Username
BootstrapAdmin__Password
```

Essas credenciais são utilizadas apenas para provisionar a primeira conta administrativa.

Depois disso, a conta fica persistida no banco com senha protegida por hash.

### Segurança da API

Os endpoints de consulta:

```txt
GET /api/v1/livros
GET /api/v1/livros/{id}
```

podem ser acessados anonimamente.

Operações que alteram estado:

```txt
POST
PUT
DELETE
```

exigem autenticação.

Como a aplicação MVC utiliza autenticação por cookie, o comportamento foi adaptado especificamente para rotas `/api`.

Uma requisição não autenticada para a API recebe:

```txt
401 Unauthorized
```

em vez de ser redirecionada para uma página HTML de login.

Quando o usuário está autenticado mas não possui autorização suficiente, a API pode responder:

```txt
403 Forbidden
```

O comportamento tradicional de redirecionamento continua preservado para o MVC.

---

## 🛠️ Tecnologias

### Back-end

- C#
- .NET 10 LTS
- ASP.NET Core MVC
- ASP.NET Core Web API
- REST
- Entity Framework Core 10
- Azure SQL Server
- SQLite
- Cookie Authentication (com proteção CSRF cross-site na API e Data Protection persistível)
- Health Checks (`/health/live` e `/health/ready`)
- Serilog com correlação de requisições (`X-Correlation-ID`)
- Razor Views
- Bootstrap

### API e Documentação

- REST API v1
- DTOs
- ProblemDetails
- OpenAPI 3.0
- Swagger UI
- Swashbuckle.AspNetCore

### Testes e Qualidade

- xUnit
- EF Core InMemory
- Coverlet / XPlat Code Coverage
- `coverlet.runsettings`
- Codecov
- GitHub Actions
- Quality gate de cobertura de linhas: **80%**

### Deploy e Infraestrutura

- Azure App Service
- Docker e Docker Compose
- GitHub Actions (CI, Integration Tests, Docker Build, CodeQL, Secret Scanning, Dependency Audit)
- User Secrets
- Variáveis de ambiente
- Git/GitHub

---

## 🏗️ Arquitetura

O projeto utiliza uma organização em camadas para separar responsabilidades e permitir que diferentes interfaces — MVC e REST — reutilizem as mesmas regras de negócio.

```txt
biblioteca-aurea/
│
├── Biblioteca/                         # Domínio e regras de negócio
│   ├── Domain/Entities/                # Livro, Usuario, Emprestimo, AdminAccount
│   ├── Domain/Enums/                   # StatusEmprestimo
│   └── Services/                       # Serviços e validações de domínio
│
├── Biblioteca.Web/                     # Aplicação ASP.NET Core
│   ├── Controllers/
│   │   ├── Api/
│   │   │   └── LivrosApiController.cs  # REST API v1
│   │   └── ...                         # Controllers MVC
│   │
│   ├── Dtos/
│   │   └── Livros/
│   │       ├── LivroRequestDto.cs       # Entrada da API
│   │       └── LivroResponseDto.cs      # Saída da API
│   │
│   ├── Views/                          # Razor Views
│   ├── ViewModels/                     # Contratos das telas MVC
│   ├── Data/                           # DbContext, migrations, repositories e Unit of Work
│   ├── Services/                       # Serviços de aplicação e segurança
│   ├── Constants/                      # Mensagens centralizadas
│   ├── Helpers/                        # Helpers
│   ├── Models/                         # Modelos auxiliares
│   ├── Properties/                     # Perfis de execução
│   ├── wwwroot/                        # Arquivos estáticos
│   ├── appsettings.json
│   ├── appsettings.example.json
│   └── Program.cs                      # DI, autenticação, MVC, API e Swagger
│
├── Biblioteca.Tests/
│   ├── Controllers/
│   │   ├── Api/
│   │   │   └── LivrosApiControllerTests.cs
│   │   └── ...                         # Testes dos controllers MVC
│   ├── Services/
│   ├── Integration/
│   ├── Helpers/
│   ├── EmprestimoTests.cs
│   ├── LivroTests.cs
│   └── UsuarioTests.cs
│
├── docs/images/
│
├── .github/workflows/
│   ├── ci.yml                          # Build, testes, cobertura e quality gate
│   └── main_biblioteca-aurea.yml       # Publish e deploy no Azure
│
├── Biblioteca.sln
├── coverlet.runsettings
├── README.md
├── LICENSE.txt
└── .gitignore
```

> O projeto começou como uma aplicação console em memória e evoluiu para uma aplicação ASP.NET Core completa com MVC/Razor, API REST, persistência, autenticação, testes, CI/CD e deploy em nuvem.

---

## 🧩 ViewModels e DTOs

### ViewModels

As telas MVC utilizam **ViewModels tipados** para transportar dados entre controllers e Razor Views.

Principais ViewModels:

```txt
LivrosIndexViewModel
LivroDeleteViewModel
UsuariosIndexViewModel
UsuarioDeleteViewModel
EmprestimosIndexViewModel
CatalogoIndexViewModel
DashboardViewModel
LivroFormViewModel
UsuarioFormViewModel
EmprestimoFormViewModel
LoginViewModel
```

### DTOs

A API utiliza contratos próprios para não expor diretamente as entidades de domínio:

```txt
LivroRequestDto
LivroResponseDto
```

Essa separação permite que MVC e REST possuam contratos diferentes enquanto reutilizam as mesmas regras de negócio.

---

## 📸 Interface do Sistema

As capturas abaixo são históricas e não representam a Home gráfica atual. As 11 capturas atuais estão nas evidências da [homologação técnica](docs/intervencao1-homologacao.md); publicação aguarda comprovação dos direitos das artes e capas.


### 🏠 Home

![Home](docs/images/home.png)

### 📖 Catálogo Público

![Catálogo Público](docs/images/catalogo.png)

### 🔐 Login Administrativo

![Login Administrativo](docs/images/login.png)

### 📊 Dashboard Administrativo

![Dashboard Administrativo](docs/images/dashboard.png)

### 📋 Listagem de Livros

![Listagem de Livros](docs/images/livros.png)

### ➕ Cadastro de Livro

![Cadastro de Livro](docs/images/cadastro-livros.png)

### ✏️ Edição de Livro

![Edição de Livro](docs/images/edicao-livros.png)

### 👥 Listagem de Usuários

![Listagem de Usuários](docs/images/usuarios.png)

### ➕ Cadastro de Usuário

![Cadastro de Usuário](docs/images/cadastro-usuario.png)

### ✏️ Edição de Usuário

![Edição de Usuário](docs/images/edicao-usuario.png)

### 🔄 Controle de Empréstimos

![Controle de Empréstimos](docs/images/emprestimos.png)

### ➕ Novo Empréstimo

![Novo Empréstimo](docs/images/novo-emprestimo.png)

---

## ⚙️ Como Executar

### Pré-requisitos

- [.NET 10 SDK (LTS)](https://dotnet.microsoft.com/download/dotnet/10.0)
- [Visual Studio 2022+](https://visualstudio.microsoft.com/) ou [VS Code](https://code.visualstudio.com/) com extensão C#
- [Git](https://git-scm.com/)
- Entity Framework Core CLI
- SQL Server/Azure SQL Server **ou** execução local com SQLite automático em `Development` **ou** [Docker / Docker Compose](https://www.docker.com/)

Caso ainda não tenha o EF CLI instalado:

```bash
dotnet tool install --global dotnet-ef
```

---

### 1. Clone o repositório

```bash
git clone https://github.com/felipe-frc/biblioteca-aurea.git
cd biblioteca-aurea
```

---

### 2. Restaure as dependências

```bash
dotnet restore Biblioteca.sln
```

---

### 3. Consulte o template de configuração

```txt
Biblioteca.Web/appsettings.example.json
```

O arquivo serve como referência e **não contém credenciais reais**.

Principais chaves:

```txt
ConnectionStrings__DefaultConnection
BootstrapAdmin__Username
BootstrapAdmin__Password
Database__ApplyMigrationsOnStartup
DataProtection__KeysDirectory
```

---

### 4. Configure a connection string

```bash
cd Biblioteca.Web
dotnet user-secrets init
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "SUA_CONNECTION_STRING_DO_SQL_SERVER"
```

Sem `ConnectionStrings:DefaultConnection` em desenvolvimento, a aplicação utiliza automaticamente SQLite local.

---

### 5. Configure o primeiro administrador

```bash
dotnet user-secrets set "BootstrapAdmin:Username" "admin"
dotnet user-secrets set "BootstrapAdmin:Password" "UmaSenhaForte@123"
```

No Azure:

```txt
BootstrapAdmin__Username
BootstrapAdmin__Password
```

---

### 6. Aplique as migrations

Para SQL Server/Azure SQL:

```bash
dotnet ef database update --project Biblioteca.Web --startup-project Biblioteca.Web
```

Ou via execução controlada pelo próprio binário da aplicação (ideal para pipelines e deploy):

```bash
dotnet run --project Biblioteca.Web -- --migrate-only
```

> Em ambientes não-`Development` (como `Production`), migrations **não** são executadas automaticamente na inicialização por padrão (`Database:ApplyMigrationsOnStartup=false`). Em `Development` com SQLite local, o banco é criado automaticamente.
>
> No pipeline de deploy Azure (`.github/workflows/main_biblioteca-aurea.yml`), o job dedicado `migrate` executa `dotnet ./Biblioteca.Web.dll --migrate-only` antes do job `deploy` (incluindo verificação prévia de conflitos para o índice único `UX_Emprestimos_LivroId_Ativo`, sem alterar ou excluir registros existentes). Caso a migration falhe, a publicação é abortada.
>
> **Requisito de runtime no Azure App Service (Windows):** antes do primeiro deploy da versão `v4.0.0-alpha.1` em `.NET 10 LTS`, atualize o stack do Web App `biblioteca-aurea` de `v8.0` para `v10.0` (`dotnet|10`):
>
> ```bash
> az webapp config set --resource-group biblioteca-central-rg --name biblioteca-aurea --net-framework-version v10.0
> ```

---

### 6.1. Execução via Docker Compose (SQL Server + Aplicação)

Crie um arquivo `.env` local (ignorado pelo Git) ou exporte as variáveis no shell:

```bash
MSSQL_SA_PASSWORD=SuaSenhaForteSqlServer!2026
BOOTSTRAP_ADMIN_USERNAME=admin
BOOTSTRAP_ADMIN_PASSWORD=SuaSenhaForteAdmin!2026
```

Inicie os containers:

```bash
docker compose up --build -d
```

Verifique os endpoints de saúde:

```bash
curl http://localhost:8080/health/live
curl http://localhost:8080/health/ready
```

---

### 7. Execute a aplicação

```bash
cd ..
dotnet run --project Biblioteca.Web
```

Aplicação MVC:

```txt
http://localhost:5026
```

Swagger:

```txt
http://localhost:5026/swagger
```

REST API:

```txt
http://localhost:5026/api/v1/livros
```

---

### 8. Teste a API

Listar livros:

```bash
curl http://localhost:5026/api/v1/livros
```

Consultar um livro:

```bash
curl http://localhost:5026/api/v1/livros/1
```

---

### 9. Execute os testes

```bash
dotnet test Biblioteca.sln
```

---

### 10. Execute os testes com cobertura

```bash
dotnet test Biblioteca.sln --collect:"XPlat Code Coverage" --settings coverlet.runsettings --results-directory ./TestResults
```

---

## ✅ Qualidade e Testes

O projeto possui uma suíte automatizada cobrindo regras de domínio, validações, services, ViewModels, controllers MVC, REST API, segurança e fluxos de integração.

### Estado atual

| Métrica                      |  Resultado |
| ---------------------------- | ---------: |
| Testes automatizados         |    **407** |
| Testes com falha             |      **0** |
| Cobertura de linhas          | **89,59%** |
| Quality gate do CI           |    **80%** |

A cobertura é coletada com **Coverlet / XPlat Code Coverage** e configurada pelo arquivo `coverlet.runsettings`.

A medição exclui migrations do Entity Framework e código gerado pelo compilador/framework, evitando que arquivos automáticos distorçam a métrica.

Código de aplicação como domínio, controllers, REST API, services, persistência e configuração continua sendo considerado.

Entre os pontos cuja cobertura foi ampliada estão:

- construtores, validações e overloads da entidade `Livro`;
- fluxos do `LivrosController`;
- fluxos do `UsuariosController`;
- helper de limpeza de mensagens de exceção;
- cenários de erro de banco;
- falhas inesperadas em operações administrativas;
- `GET` da REST API;
- criação via REST;
- atualização via REST;
- exclusão via REST;
- respostas `400`, `404` e `409`;
- mapeamento entre entidade e `LivroResponseDto`.

### Pipeline de CI

A pipeline executa:

```txt
dotnet restore
dotnet build --configuration Release
dotnet test com XPlat Code Coverage
aplicação do coverlet.runsettings
upload do coverage.cobertura.xml
upload para Codecov
validação do quality gate de 80%
```

Se a cobertura ficar abaixo de **80%**, o workflow falha.

---

## 🧠 Decisões de Desenvolvimento

### MVC e REST no mesmo back-end

A aplicação combina ASP.NET Core MVC e REST API no mesmo projeto web.

O MVC é responsável pelas telas Razor enquanto `/api/v1` fornece uma interface HTTP própria para clientes externos.

As duas interfaces reutilizam services e regras de domínio, evitando duplicação de lógica.

### API versionada

Os endpoints utilizam:

```txt
/api/v1
```

O versionamento explícito permite evolução futura do contrato sem obrigar clientes existentes a migrarem imediatamente para possíveis versões posteriores.

### DTOs como contratos HTTP

As entidades de domínio não são retornadas diretamente.

`LivroRequestDto` e `LivroResponseDto` representam contratos específicos da API e evitam acoplamento direto entre modelo interno e consumidores externos.

### Semântica HTTP

A API utiliza códigos adequados para cada resultado:

```txt
200 OK
201 Created
204 No Content
400 Bad Request
401 Unauthorized
403 Forbidden
404 Not Found
409 Conflict
```

### ProblemDetails

Erros HTTP são representados com `ProblemDetails`, criando respostas previsíveis para os consumidores da API.

### Autenticação diferente para MVC e API

O MVC continua utilizando redirecionamento para a página de login.

Rotas `/api`, por outro lado, retornam `401` ou `403` em vez de HTML quando a autenticação/autorização falha.

Isso permite que clientes HTTP interpretem corretamente o resultado da operação.

### OpenAPI e Swagger

A API possui documentação OpenAPI 3.0 utilizando Swagger UI.

O documento foi filtrado para incluir somente rotas iniciadas em `/api/`, mantendo a documentação REST separada dos controllers MVC.

### Arquitetura em camadas

A separação entre `Biblioteca`, `Biblioteca.Web` e `Biblioteca.Tests` mantém domínio, aplicação e testes organizados.

### Uso de ViewModels tipados

As telas MVC utilizam ViewModels específicos em vez de dados dinâmicos em `ViewBag`.

### Regras de empréstimo no domínio

A entidade `Emprestimo` concentra comportamentos como atualização de status e identificação de atrasos.

### Entity Framework Core com Azure SQL Server

EF Core e migrations controlam a evolução do banco de dados.

### User Secrets e variáveis de ambiente

Dados sensíveis não são armazenados no repositório.

### Cobertura orientada a código relevante

`coverlet.runsettings` remove migrations e código gerado da medição, mantendo o foco no código mantido pela aplicação.

### Quality gate de 80%

A cobertura atual é **83,58%**.

O CI falha automaticamente caso a cobertura de linhas fique abaixo de **80%**.

### CI/CD com GitHub Actions

O projeto possui pipeline para restore, build, testes, cobertura, quality gate, publish e deploy.

---

## 🧾 Releases

| Versão                                                                       | Destaque                                                                                               |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | --- |
| [v3.8.0](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v3.8.0) | Segurança administrativa reforçada, autenticação persistente, proteção de runtime e estabilidade local |
| [v3.7.0](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v3.7.0) | ViewModels tipados, remoção de ViewBag e refinamento arquitetural das telas MVC                        |
| [v3.6.1](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v3.6.1) | Template de configuração e documentação de ambiente                                                    |
| [v3.6.0](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v3.6.0) | Cobertura de testes, Codecov e qualidade da suíte automatizada                                         |
| [v3.5.0](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v3.5.0) | Paginação no catálogo, CI/CD refinado e padronização de mensagens                                      |
| [v3.4.0](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v3.4.0) | Testes ampliados e melhoria no domínio de empréstimos                                                  |
| [v3.3.0](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v3.3.0) | Expansão da cobertura de testes                                                                        |
| [v3.2.0](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v3.2.0) | Prazo previsto e empréstimos em atraso                                                                 |
| [v3.1.0](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v3.1.0) | Dashboard administrativo                                                                               |
| [v3.0.0](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v3.0.0) | Catálogo público e área administrativa com login                                                       |
| [v2.4.0](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v2.4.0) | Dados bibliográficos dos livros                                                                        |
| [v2.3.0](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v2.3.0) | Deploy no Azure App Service                                                                            |
| [v2.2.0](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v2.2.0) | Migração para Azure SQL Server                                                                         |
| [v2.1.0](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v2.1.0) | Arquitetura em camadas e documentação técnica                                                          |
| [v2.0.0](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v2.0.0) | CRUD MVC completo                                                                                      |
| [v1.0.1](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v1.0.1) | Testes automatizados                                                                                   |
| [v1.0.0](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v1.0.0) | Primeira versão console em memória                                                                     |     |

---

## 📈 Melhorias Futuras

- Expandir a REST API para usuários e empréstimos;
- Avaliar autenticação específica para clientes externos, como JWT/OAuth2;
- Adicionar Docker para facilitar execução local;
- Ampliar cobertura de branches e cenários de infraestrutura mantendo o quality gate de 80%;
- Criar testes E2E para os principais fluxos administrativos;
- Melhorar acessibilidade e responsividade;
- Adicionar cadastro de categorias de livros;
- Configurar domínio personalizado.

---

## Finalidade acadêmica e recursos gráficos

A Biblioteca Áurea é um projeto acadêmico e demonstrativo, desenvolvido exclusivamente para fins educacionais, de estudo e apresentação de competências técnicas, sem finalidade comercial. As capas e demais elementos gráficos de obras literárias são utilizados para identificação bibliográfica e ilustração do catálogo. Os respectivos direitos pertencem aos seus titulares. A licença do código-fonte não se estende aos recursos gráficos de terceiros.

## 📄 Licença

Este projeto está sob a licença MIT. Veja o arquivo [LICENSE.txt](LICENSE.txt) para mais detalhes.

---

## 👨🏻‍💻 Autor

**Marcos Felipe França**

[LinkedIn](https://www.linkedin.com/in/marcosfelipefrc) · [GitHub](https://github.com/felipe-frc)
