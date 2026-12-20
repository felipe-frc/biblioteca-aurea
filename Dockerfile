# Verify the committed graphical build before packaging. This stage needs only Node.
FROM node:24-bookworm-slim AS graphics
WORKDIR /src
COPY package.json package-lock.json requirements-build.txt ./
COPY scripts/ scripts/
COPY docs/landing-build-graph.json docs/landing-bundle-manifest.json docs/
COPY artwork-sources/categories/ artwork-sources/categories/
COPY artwork-sources/acervo/editions.json artwork-sources/acervo/
COPY artwork-sources/silver/reader.webp artwork-sources/silver/
COPY Biblioteca.Web/ Biblioteca.Web/
RUN node scripts/audit-assets.mjs

# Build & Publish (verification already performed in the graphics stage).
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY global.json ./
COPY Biblioteca.sln ./
COPY Biblioteca/Biblioteca.csproj Biblioteca/
COPY Biblioteca.Web/Biblioteca.Web.csproj Biblioteca.Web/

RUN dotnet restore Biblioteca.Web/Biblioteca.Web.csproj

COPY Biblioteca/ Biblioteca/
COPY --from=graphics /src/Biblioteca.Web/ Biblioteca.Web/
COPY --from=graphics /usr/local/bin/node /usr/local/bin/node
COPY --from=graphics /src/package.json /src/package-lock.json /src/requirements-build.txt ./
COPY --from=graphics /src/scripts/ scripts/
COPY --from=graphics /src/docs/ docs/
COPY --from=graphics /src/artwork-sources/ artwork-sources/

RUN dotnet publish Biblioteca.Web/Biblioteca.Web.csproj \
    -c Release \
    -o /app/publish \
    --no-restore \
    /p:UseAppHost=false

# Stage 2: Runtime
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/* \
    && mkdir -p /app/Logs /var/lib/biblioteca/keys \
    && chown -R $APP_UID:$APP_UID /app /var/lib/biblioteca

COPY --from=build --chown=$APP_UID:$APP_UID /app/publish .

ENV ASPNETCORE_URLS=http://+:8080 \
    DOTNET_EnableDiagnostics=0 \
    DataProtection__KeysDirectory=/var/lib/biblioteca/keys

EXPOSE 8080

USER $APP_UID

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD curl --fail --silent http://localhost:8080/health/live || exit 1

ENTRYPOINT ["dotnet", "Biblioteca.Web.dll"]
