# Stage 1: Build & Publish
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY global.json ./
COPY Biblioteca.sln ./
COPY Biblioteca/Biblioteca.csproj Biblioteca/
COPY Biblioteca.Web/Biblioteca.Web.csproj Biblioteca.Web/

RUN dotnet restore Biblioteca.Web/Biblioteca.Web.csproj

COPY Biblioteca/ Biblioteca/
COPY Biblioteca.Web/ Biblioteca.Web/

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
