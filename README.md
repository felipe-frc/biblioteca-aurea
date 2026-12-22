# Biblioteca Áurea

[CI e verificações](https://github.com/felipe-frc/biblioteca-aurea/actions) · [PR #12](https://github.com/felipe-frc/biblioteca-aurea/pull/12)

Sistema acadêmico de gestão de biblioteca física com catálogo público, área administrativa e API REST versionada. A apresentação literária combina Silver articulado, sete Universos Literários e exposição de 35 obras. A exposição não oferece leitura digital dos livros.

## Funcionalidades

- Catálogo com busca, categorias, disponibilidade e paginação.
- Autenticação por cookie e autorização por perfil (administrador e leitor).
- Livros, usuários, empréstimos, devoluções, reservas e renovações.
- Dashboard e histórico de movimentações.
- API /api/v1, DTOs, ProblemDetails e documentação OpenAPI/Swagger.
- Teclado, toque, responsividade, movimento reduzido e conteúdo HTML de fallback.

## Arquitetura e stack

Biblioteca concentra entidades e regras de domínio; Biblioteca.Web contém ASP.NET Core MVC/Razor, controllers REST, serviços e EF Core; Biblioteca.Tests reúne xUnit e integração. O frontend usa JavaScript ESM, Three.js 0.187.0, CSS 3D, Canvas e esbuild. SQL Server atende à persistência; SQLite permite desenvolvimento local.

A [arquitetura gráfica](docs/landing-architecture.md) descreve responsabilidades e ciclo de vida. Fontes e receitas ficam fora da distribuição pública; bundles, versões de conteúdo e hashes são conferidos pelo build.

## Experiência visual

O motor reconstruído mantém Silver em WebGL com materiais PBR, iluminação, articulação e páginas flexíveis. Os Universos usam livros CSS 3D com **capas impressas estáticas**: animações internas, holografia, partículas, distorção térmica e seus recursos exclusivos foram eliminados. Projeção, rotação, sombras, títulos, diamante e transições dos ambientes permanecem. O acervo mantém 35 obras.

O proprietário aprovou visualmente a página pública e as capas estáticas. **Pausas residuais na primeira interação permanecem**; não há garantia de 60 FPS ou de frames inferiores a 100 ms. A [homologação](docs/intervencao1-homologacao.md) distingue evidência local, CI e limites.

## Execução reproduzível

Requisitos: .NET SDK 10, Node.js 24, Python 3.12/Pillow e Chrome ou Chromium.

    git clone https://github.com/felipe-frc/biblioteca-aurea.git
    cd biblioteca-aurea
    npm ci
    python -m pip install -r requirements-build.txt
    npx playwright install chromium
    npm run build
    dotnet restore Biblioteca.sln

Consulte Biblioteca.Web/appsettings.example.json; não use placeholders como credenciais. Configure BootstrapAdmin:Username e BootstrapAdmin:Password com valores próprios em User Secrets (dotnet user-secrets set --project Biblioteca.Web CHAVE VALOR) ou variáveis de ambiente. Escolha uma senha forte não versionada.

    dotnet run --project Biblioteca.Web --no-launch-profile -- --environment Development --urls http://localhost:5026

Acesse http://localhost:5026. Sem connection string em Development, a aplicação usa SQLite local. SQL Server exige ConnectionStrings:DefaultConnection. Configure DataProtection:KeysDirectory fora da árvore pública e PublicSiteUrl com origem HTTPS confiável. Migrações em produção são controladas; não habilite alterações automáticas de banco sem planejamento.

## Segurança e testes

Senhas com hash, autorização, antifalsificação, cabeçalhos de segurança, limites de entrada e logs estruturados permanecem ativos. Credenciais são externas ao código. O .gitignore exclui bancos, logs, chaves, caches e configuração pessoal.

    npm run verify:assets
    npm run test:assets
    npm run test:motion
    npm test
    dotnet build Biblioteca.sln --configuration Release
    dotnet test Biblioteca.sln --configuration Release
    npm audit --audit-level=low
    dotnet list Biblioteca.sln package --vulnerable --include-transitive

Playwright aceita BASE_URL para instância de QA isolada. Não utilize banco pessoal ou produção para testes. A suíte de referência tem 407 testes .NET e 30 testes de navegador. O CI aplica gate de cobertura de 80%, CodeQL, Gitleaks, auditorias npm/NuGet e validações de assets. Consulte os resultados do SHA atual no PR: resultados antigos não equivalem à execução da candidata atual.

## Estado e limitações

Desenvolvimento gráfico encerrado e visual aprovado; candidata v4.0.0-alpha.3 em consolidação, ainda sem release.

- Persistem pausas iniciais e diferenças dependentes de navegador/GPU.
- Emulação não substitui dispositivos e tecnologias assistivas reais.
- Não existe autorização expressa comprovada para redistribuição das artes de terceiros.
- O workflow main_biblioteca-aurea.yml dispara migração/deploy Azure em push para main. Merge e publicação ficam bloqueados enquanto isso implicar deploy não autorizado.
- Próximas interfaces e funcionalidades futuras não integram esta entrega.

## Finalidade acadêmica e recursos gráficos

A Biblioteca Áurea é um projeto acadêmico e demonstrativo, desenvolvido exclusivamente para fins educacionais, de estudo e apresentação de competências técnicas, sem finalidade comercial. As capas e demais elementos gráficos de obras literárias são utilizados para identificação bibliográfica e ilustração do catálogo. Os respectivos direitos pertencem aos seus titulares. A licença do código-fonte não se estende aos recursos gráficos de terceiros.

## Licença e autoria

Código sob [MIT](LICENSE.txt). Marcos Felipe França — [GitHub](https://github.com/felipe-frc).


## Acervo definitivo e release preparada

A área pública usa exclusivamente o acervo aprovado de 35 obras e 105 texturas (23.469.680 bytes), preservando o motor gráfico homologado. Consulte [procedência e ressalvas](docs/acervo-licensing.md), [consolidação final](docs/public-area-closure.md) e [plano histórico](docs/history-regularization/README.md). A versão preparada é **v4.0.0-alpha.3 — A Nova Experiência Áurea**, sem tag ou publicação.

Para execução local, use `dotnet run --project Biblioteca.Web --configuration Release --no-launch-profile -- --urls http://127.0.0.1:5291 --environment Development`, com conexão SQLite sintética e credenciais de desenvolvimento definidas por variáveis de ambiente. Abra `http://127.0.0.1:5291/#acervo`. O deploy Azure permanece exclusivamente manual por `workflow_dispatch`.
