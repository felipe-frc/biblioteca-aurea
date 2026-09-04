[![CI (.NET)](https://github.com/felipe-frc/biblioteca-aurea/actions/workflows/ci.yml/badge.svg)](https://github.com/felipe-frc/biblioteca-aurea/actions/workflows/ci.yml)
[![codecov](https://codecov.io/github/felipe-frc/biblioteca-aurea/graph/badge.svg?token=2L8U69ZZ33)](https://codecov.io/github/felipe-frc/biblioteca-aurea)
![Coverage Gate](https://img.shields.io/badge/coverage%20gate-80%25-brightgreen)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE.txt)

# 📚 Biblioteca Áurea

Sistema web de gerenciamento de biblioteca desenvolvido com **ASP.NET Core MVC**, **Entity Framework Core** e **Azure SQL Server**, com foco em arquitetura em camadas, regras de negócio, autenticação administrativa, ViewModels tipados, testes automatizados, cobertura de código com quality gate, CI/CD e deploy em nuvem.

O projeto simula um sistema real para controle de biblioteca, com **catálogo público para visitantes**, **área administrativa protegida por login**, **dashboard com indicadores**, cadastro de livros e usuários, controle de empréstimos, devoluções, atrasos e histórico de movimentações.

---

## 🔗 Links Rápidos

- 🌐 **Deploy:** [Biblioteca Áurea no Azure](https://biblioteca-aurea-gec0a3cnafddecgz.brazilsouth-01.azurewebsites.net/)
- 📂 **Repositório:** [github.com/felipe-frc/biblioteca-aurea](https://github.com/felipe-frc/biblioteca-aurea)
- 🧪 **Actions:** [GitHub Actions](https://github.com/felipe-frc/biblioteca-aurea/actions)
- 📊 **Cobertura:** [Codecov](https://codecov.io/github/felipe-frc/biblioteca-aurea)

> ⚠️ A aplicação está hospedada no plano gratuito do Azure App Service. O primeiro acesso pode levar alguns segundos enquanto o servidor inicializa.

---

## 📌 Objetivo do Projeto

A **Biblioteca Áurea** foi criada para demonstrar, em um projeto completo de portfólio, conhecimentos práticos em desenvolvimento web com .NET.

O projeto cobre desde regras de domínio até publicação em nuvem, incluindo:

- desenvolvimento web com **ASP.NET Core MVC**;
- persistência com **Entity Framework Core** e **Azure SQL Server**;
- autenticação por cookie para proteção da área administrativa;
- separação entre área pública e área administrativa;
- regras de negócio para livros, usuários, empréstimos e devoluções;
- uso de **ViewModels tipados** para reduzir acoplamento entre controllers e views;
- testes automatizados com **xUnit**;
- cobertura de testes com **Coverlet** e **Codecov**;
- medição de cobertura configurada por `coverlet.runsettings`, excluindo migrations e código gerado;
- **quality gate de 80% de cobertura de linhas** no CI;
- CI/CD com **GitHub Actions**;
- deploy no **Azure App Service**;
- configuração segura com **User Secrets**, variáveis de ambiente e arquivo de exemplo sem credenciais reais.

---

## ⭐ Destaques Técnicos

- Arquitetura organizada em projetos separados para domínio, aplicação web e testes.
- Catálogo público acessível sem login.
- Área administrativa protegida por autenticação.
- Dashboard com indicadores de acervo, usuários e empréstimos.
- Controllers usando ViewModels tipados para listagens, dashboards e telas de exclusão.
- Redução de dependência de `ViewBag` nas telas principais.
- Controle de empréstimos ativos, atrasados, devolvidos e devolvidos com atraso.
- Validações de regras de negócio no domínio.
- Entity Framework Core com migrations.
- Azure SQL Server como banco de dados em produção.
- Fallback seguro para SQLite em desenvolvimento local quando nenhuma conexão real é configurada.
- Autenticação administrativa com senha em hash, proteção contra tentativas abusivas e bootstrap inicial sem credenciais fixas no código.
- Headers de segurança e desabilitação de cache para rotas administrativas e respostas autenticadas.
- Arquivo `appsettings.example.json` como template de configuração local.
- **316 testes automatizados** cobrindo domínio, services, ViewModels, controllers, segurança e integração.
- **82,54% de cobertura de linhas** na medição atual com `coverlet.runsettings`.
- Quality gate no CI: o workflow falha se a cobertura de linhas ficar abaixo de **80%**.
- Relatório de cobertura publicado como artifact e enviado ao Codecov.
- Pipeline automatizado de build, testes, cobertura e deploy.
- README estruturado para apresentação técnica e avaliação de portfólio.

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

### 🔐 Área Administrativa

A área administrativa é protegida por login e concentra as operações de gerenciamento.

#### 📊 Dashboard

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

#### 📚 Livros

- Cadastro de livros;
- Edição de livros;
- Exclusão com regra de proteção quando houver empréstimos vinculados;
- Listagem administrativa paginada;
- Busca por título, autor ou editora;
- Filtro por disponibilidade;
- Controle de disponibilidade;
- Dados bibliográficos como título, autor, editora, edição, data de publicação e número de páginas.

#### 👥 Usuários

- Cadastro de usuários;
- Edição de usuários;
- Exclusão com bloqueios quando houver empréstimos ativos ou histórico de empréstimos;
- Listagem administrativa paginada;
- Indicador de usuários inadimplentes.

#### 🔄 Empréstimos

- Registro de novos empréstimos;
- Devolução de livros;
- Cálculo de prazo previsto de devolução;
- Identificação de empréstimos em atraso;
- Filtro por status do empréstimo;
- Diferenciação entre empréstimos ativos, atrasados e devolvidos;
- Histórico de movimentações.

---

## 🔐 Acesso Administrativo

A aplicação possui uma área administrativa protegida para demonstrar autenticação, autorização de acesso e separação entre operações públicas e operações internas.

Por segurança, as credenciais reais do ambiente publicado no Azure **não são armazenadas no repositório** e **não são expostas no README**.

Para avaliação técnica, o projeto pode ser executado localmente com credenciais configuradas por **User Secrets**, conforme a seção [Como Executar](#️-como-executar).

As chaves utilizadas para o bootstrap do primeiro administrador são:

```txt
BootstrapAdmin:Username
BootstrapAdmin:Password
```

No Azure App Service, as mesmas chaves devem ser configuradas como variáveis de ambiente:

```txt
BootstrapAdmin__Username
BootstrapAdmin__Password
```

Essas credenciais são usadas apenas para criar o primeiro administrador. Depois do provisionamento inicial, a conta passa a ficar persistida no banco com senha protegida por hash.

---

## 🛠️ Tecnologias

### Back-end

- C#
- .NET 8
- ASP.NET Core MVC
- Entity Framework Core
- Azure SQL Server
- SQLite
- Cookie Authentication
- Razor Views
- Bootstrap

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
- GitHub Actions
- User Secrets
- Variáveis de ambiente
- Git/GitHub

---

## 🏗️ Arquitetura

O projeto utiliza uma organização em camadas para separar responsabilidades, facilitar manutenção e permitir evolução gradual.

```txt
biblioteca-aurea/
│
├── Biblioteca/                    # Domínio e regras de negócio
│   ├── Domain/Entities/           # Livro, Usuario, Emprestimo, AdminAccount
│   ├── Domain/Enums/              # StatusEmprestimo
│   └── Services/                  # Serviços e validações de domínio
│
├── Biblioteca.Web/                # Aplicação web ASP.NET Core MVC
│   ├── Controllers/               # Controllers MVC
│   ├── Views/                     # Razor Views
│   ├── ViewModels/                # Modelos usados pelas telas
│   ├── Data/                      # DbContext, migrations, repositories, factory e Unit of Work
│   ├── Services/                  # Serviços de aplicação e segurança
│   ├── Constants/                 # Mensagens centralizadas
│   ├── Helpers/                   # Helpers da aplicação
│   ├── Models/                    # Modelos auxiliares da aplicação
│   ├── Properties/                # Perfis de execução local
│   ├── wwwroot/                   # Arquivos estáticos
│   ├── appsettings.json           # Configuração base
│   ├── appsettings.example.json   # Template sem credenciais reais
│   └── Program.cs                 # Configuração da aplicação e DI
│
├── Biblioteca.Tests/              # Testes automatizados
│   ├── Controllers/               # Testes de controllers MVC e ViewModels
│   ├── Services/                  # Testes de services e middlewares
│   ├── Integration/               # Testes de integração
│   ├── Helpers/                   # Testes de helpers da aplicação
│   ├── EmprestimoTests.cs
│   ├── LivroTests.cs
│   └── UsuarioTests.cs
│
├── docs/images/                   # Imagens utilizadas na documentação
│
├── .github/workflows/             # Pipelines de CI/CD
│   ├── ci.yml                     # Build, testes e cobertura
│   └── main_biblioteca-aurea.yml  # Build, testes, publish e deploy no Azure
│
├── Biblioteca.sln                 # Solution do projeto
├── coverlet.runsettings           # Regras de coleta e exclusões de cobertura
├── README.md
├── LICENSE.txt
└── .gitignore
```

> Observação: o projeto começou como uma versão console em memória nas primeiras releases. A estrutura atual foi evoluída para uma aplicação web ASP.NET Core MVC com domínio, aplicação web, ViewModels tipados, testes automatizados, CI/CD e deploy no Azure.

---

## 🧩 ViewModels e Organização das Telas

As telas principais utilizam **ViewModels tipados** para transportar dados da camada de controller para as Razor Views.

Essa decisão reduz dependência de dados dinâmicos, melhora a previsibilidade das views e facilita a criação de testes automatizados.

Principais ViewModels utilizados:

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

Com isso, as listagens, dashboards e telas de confirmação passam a ter contratos explícitos entre controller e view.

---

## 📸 Interface do Sistema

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

- [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)
- [Visual Studio 2022+](https://visualstudio.microsoft.com/) ou [VS Code](https://code.visualstudio.com/) com extensão C#
- [Git](https://git-scm.com/)
- Entity Framework Core CLI
- SQL Server/Azure SQL Server **ou** execução local com SQLite automático em `Development`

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

O projeto possui um arquivo de exemplo com os campos necessários para configuração local:

```txt
Biblioteca.Web/appsettings.example.json
```

Esse arquivo serve apenas como referência e **não contém credenciais reais**.

Ele indica quais chaves precisam existir para a aplicação funcionar localmente ou em produção:

```txt
ConnectionStrings__DefaultConnection
BootstrapAdmin__Username
BootstrapAdmin__Password
```

---

### 4. Configure a connection string com User Secrets

Por segurança, a connection string real não fica salva no `appsettings.json` nem no `appsettings.example.json`.

Se quiser usar SQL Server ou Azure SQL Server localmente:

```bash
cd Biblioteca.Web
dotnet user-secrets init
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "SUA_CONNECTION_STRING_DO_SQL_SERVER"
```

Se você **não** configurar `ConnectionStrings:DefaultConnection` em desenvolvimento, a aplicação usará automaticamente um banco SQLite local para facilitar a execução.

---

### 5. Configure o bootstrap do primeiro administrador com User Secrets

As credenciais do bootstrap também não ficam no repositório. O arquivo `appsettings.example.json` usa a seção `BootstrapAdmin` apenas como referência e a aplicação só a utiliza quando ainda não existe nenhuma conta administrativa no banco.

```bash
dotnet user-secrets set "BootstrapAdmin:Username" "admin"
dotnet user-secrets set "BootstrapAdmin:Password" "UmaSenhaForte@123"
```

Use uma senha forte com pelo menos 12 caracteres, letra maiúscula, letra minúscula, número e caractere especial.

Depois do primeiro login administrativo, recomenda-se remover essas chaves do ambiente para reduzir a superfície de exposição.

No Azure App Service, configure as chaves nas variáveis de ambiente usando:

```txt
BootstrapAdmin__Username
BootstrapAdmin__Password
```

---

### 6. Aplique as migrations

Se estiver usando SQL Server ou Azure SQL Server:

```bash
dotnet ef database update --project Biblioteca.Web --startup-project Biblioteca.Web
```

Se estiver usando o fallback SQLite local em `Development`, a aplicação cria o banco automaticamente no startup e esse passo pode ser ignorado.

---

### 7. Execute a aplicação

Volte para a raiz do projeto e execute:

```bash
cd ..
dotnet run --project Biblioteca.Web
```

Acesse no navegador:

```txt
http://localhost:5026
```

---

### 8. Execute os testes

```bash
dotnet test Biblioteca.sln
```

---

### 9. Execute os testes com cobertura

```bash
dotnet test Biblioteca.sln --collect:"XPlat Code Coverage" --settings coverlet.runsettings --results-directory ./TestResults
```

---

## ✅ Qualidade e Testes

O projeto possui uma suíte automatizada cobrindo regras de domínio, validações, services, ViewModels, controllers, middleware de segurança e fluxos de integração.

### Estado atual

| Métrica              |  Resultado |
| -------------------- | ---------: |
| Testes automatizados |    **316** |
| Testes com falha     |      **0** |
| Cobertura de linhas  | **82,54%** |
| Quality gate do CI   |    **80%** |

A cobertura é coletada com **Coverlet / XPlat Code Coverage** e configurada pelo arquivo `coverlet.runsettings`.

A medição exclui **migrations do Entity Framework e código gerado pelo compilador/framework**, evitando que arquivos automáticos distorçam a métrica. Código de aplicação como domínio, controllers, services, persistência e configuração continua sendo considerado na cobertura.

Entre os pontos cuja cobertura foi ampliada estão:

- construtores, validações e overloads da entidade `Livro`;
- fluxos de sucesso, validação e exceção do `LivrosController`;
- fluxos de sucesso, validação e exceção do `UsuariosController`;
- helper de limpeza de mensagens de exceção;
- cenários de erro de banco e falhas inesperadas em operações administrativas.

### Pipeline de CI

A pipeline de CI executa:

```txt
dotnet restore
dotnet build --configuration Release
dotnet test com XPlat Code Coverage
aplicação do coverlet.runsettings
upload do coverage.cobertura.xml como artifact
upload da cobertura para o Codecov
validação do quality gate de 80%
```

Se a cobertura de linhas ficar abaixo de **80%**, o workflow falha e impede que uma regressão de qualidade passe silenciosamente.

O relatório `coverage.cobertura.xml` também é publicado como artifact do GitHub Actions para permitir inspeção da execução.

A pipeline principal continua responsável por build, testes, publish e deploy para o **Azure App Service**.

---

## 🧠 Decisões de Desenvolvimento

### Arquitetura em camadas

A separação entre `Biblioteca` para domínio, `Biblioteca.Web` para aplicação MVC e `Biblioteca.Tests` para testes mantém o projeto mais organizado, testável e preparado para evolução.

### Uso de ViewModels tipados

As telas principais utilizam ViewModels específicos em vez de depender de dados dinâmicos em `ViewBag`.

Essa abordagem cria contratos mais claros entre controllers e views, facilita a manutenção e torna os testes de controller mais objetivos.

### Catálogo público separado da área administrativa

Visitantes podem consultar o acervo sem login, enquanto operações de gerenciamento exigem autenticação. Essa separação aproxima o projeto de um cenário real: consulta pública de dados e controle interno protegido.

### Autenticação por cookie

A autenticação por cookie foi escolhida por ser adequada para aplicações MVC tradicionais. A conta administrativa inicial é provisionada fora do repositório por User Secrets no ambiente local e por variáveis de ambiente no Azure. Depois disso, a senha passa a ser armazenada no banco apenas em formato de hash.

### Regras de empréstimo no domínio

A entidade `Emprestimo` concentra comportamentos importantes, como atualização de status, verificação de atraso e diferenciação entre empréstimos ativos, atrasados, devolvidos e devolvidos com atraso.

Essa modelagem evita que regras críticas fiquem espalhadas apenas em controllers ou views.

### Entity Framework Core com Azure SQL Server

O projeto utiliza EF Core com Azure SQL Server para aproximar a aplicação de um ambiente real de produção. As migrations permitem controlar a evolução do banco de dados de forma versionada.

### User Secrets, variáveis de ambiente e template de configuração

Nenhum dado sensível deve ser armazenado no repositório. O arquivo `Biblioteca.Web/appsettings.example.json` serve como template para orientar a configuração local sem expor valores reais.

### Cobertura orientada a código relevante

A cobertura é configurada por `coverlet.runsettings`. Migrations do Entity Framework e arquivos gerados automaticamente são excluídos da medição porque não representam regras de negócio ou código mantido diretamente pela aplicação.

Essa decisão mantém a métrica focada no código relevante sem remover controllers, services, entidades, persistência ou configuração da aplicação apenas para elevar artificialmente o percentual.

### Quality gate de 80%

O workflow de CI lê o relatório `coverage.cobertura.xml` e valida a cobertura de linhas após a execução dos testes.

A cobertura atual está em **82,54%**, e o pipeline falha automaticamente caso o valor fique abaixo de **80%**. Dessa forma, o percentual deixa de ser apenas informativo e passa a funcionar como uma regra automática contra regressões.

### CI/CD com GitHub Actions

O projeto possui pipeline automatizado para restore, build, testes, cobertura, validação do quality gate e deploy. Isso reduz risco de regressão e demonstra uma rotina mais próxima de desenvolvimento profissional.

### Bootstrap + Razor Views

O Bootstrap foi utilizado para acelerar a construção da interface e manter o foco principal do projeto em arquitetura, regras de negócio, persistência, autenticação, testes e deploy.

---

## 🧾 Releases

| Versão                                                                       | Destaque                                                                        |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| [v3.7.0](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v3.7.0) | ViewModels tipados, remoção de ViewBag e refinamento arquitetural das telas MVC |
| [v3.6.1](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v3.6.1) | Template de configuração e documentação de ambiente                             |
| [v3.6.0](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v3.6.0) | Cobertura de testes, Codecov e qualidade da suíte automatizada                  |
| [v3.5.0](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v3.5.0) | Paginação no catálogo, CI/CD refinado e padronização de mensagens               |
| [v3.4.0](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v3.4.0) | Testes ampliados e melhoria no domínio de empréstimos                           |
| [v3.3.0](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v3.3.0) | Expansão da cobertura de testes                                                 |
| [v3.2.0](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v3.2.0) | Prazo previsto e empréstimos em atraso                                          |
| [v3.1.0](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v3.1.0) | Dashboard administrativo                                                        |
| [v3.0.0](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v3.0.0) | Catálogo público e área administrativa com login                                |
| [v2.4.0](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v2.4.0) | Dados bibliográficos dos livros                                                 |
| [v2.3.0](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v2.3.0) | Deploy no Azure App Service                                                     |
| [v2.2.0](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v2.2.0) | Migração para Azure SQL Server                                                  |
| [v2.1.0](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v2.1.0) | Arquitetura em camadas e documentação técnica                                   |
| [v2.0.0](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v2.0.0) | CRUD MVC completo                                                               |
| [v1.0.1](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v1.0.1) | Testes automatizados                                                            |
| [v1.0.0](https://github.com/felipe-frc/biblioteca-aurea/releases/tag/v1.0.0) | Primeira versão console em memória                                              |

---

## 📈 Melhorias Futuras

- Criar API REST para consumo por aplicações externas;
- Adicionar Docker para facilitar execução local;
- Ampliar cobertura de branches e cenários de infraestrutura mantendo o quality gate mínimo de 80%;
- Criar testes E2E para os principais fluxos administrativos;
- Melhorar acessibilidade e responsividade;
- Adicionar cadastro de categorias de livros;
- Configurar domínio personalizado.

---

## 📄 Licença

Este projeto está sob a licença MIT. Veja o arquivo [LICENSE.txt](LICENSE.txt) para mais detalhes.

---

## 👨🏻‍💻 Autor

**Marcos Felipe França**

[LinkedIn](https://www.linkedin.com/in/marcosfelipefrc) · [GitHub](https://github.com/felipe-frc)
