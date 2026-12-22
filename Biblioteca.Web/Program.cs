using Biblioteca.Web.Configuration;
using Biblioteca.Web.Data;
using Biblioteca.Web.Data.Repositories;
using Biblioteca.Web.Data.UnitOfWork;
using Biblioteca.Web.Services;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.ResponseCompression;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.Hosting;
using Microsoft.OpenApi;
using Serilog;
using Serilog.Events;

Log.Logger = new LoggerConfiguration()
    .WriteTo.Console(new Serilog.Formatting.Compact.CompactJsonFormatter())
    .CreateLogger();

try
{
    Log.Information("Iniciando aplicação Biblioteca Áurea");

    var builder = WebApplication.CreateBuilder(args);

    builder.WebHost.ConfigureKestrel(options =>
    {
        options.AddServerHeader = false;
    });

    builder.Host.UseSerilog((context, services, loggerConfiguration) => loggerConfiguration
        .Enrich.WithProperty("EnvironmentName", context.HostingEnvironment.EnvironmentName)
        .ReadFrom.Configuration(context.Configuration)
        .ReadFrom.Services(services)
        .Enrich.FromLogContext());

    builder.Services.AddControllersWithViews(options =>
    {
        options.Filters.Add(new AutoValidateAntiforgeryTokenAttribute());
    });
    // Compression is applied only to public static paths below.
    builder.Services.AddResponseCompression(options =>
    {
        options.EnableForHttps = true;
        options.Providers.Add<BrotliCompressionProvider>();
        options.Providers.Add<GzipCompressionProvider>();
        options.MimeTypes = ["text/css", "text/javascript", "application/javascript",
            "application/json", "image/svg+xml", "font/ttf", "application/x-font-ttf"];
    });

    builder.Services.AddSingleton(new PublicSiteUrls(builder.Configuration["PublicSiteUrl"]));
    builder.Services.AddHttpContextAccessor();
    builder.Services.AddProblemDetails();

    builder.Services.Configure<BibliotecaPoliciesOptions>(
        builder.Configuration.GetSection(BibliotecaPoliciesOptions.SectionName));

    builder.Services.Configure<ForwardedHeadersOptions>(options =>
    {
        options.ForwardedHeaders =
            ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    });

    builder.Services.AddAntiforgery(options =>
    {
        options.HeaderName = "X-CSRF-TOKEN";
        options.Cookie.Name = builder.Environment.IsDevelopment()
            ? "BibliotecaAurea.Antiforgery"
            : "__Host-BibliotecaAurea.Antiforgery";
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Strict;
        options.Cookie.SecurePolicy = builder.Environment.IsDevelopment()
            ? CookieSecurePolicy.SameAsRequest
            : CookieSecurePolicy.Always;
        options.Cookie.IsEssential = true;
    });

    builder.Services.AddHsts(options =>
    {
        options.MaxAge = TimeSpan.FromDays(365);
        options.IncludeSubDomains = true;
    });

    var dataProtectionBuilder = builder.Services
        .AddDataProtection()
        .SetApplicationName("BibliotecaAurea");

    var dataProtectionKeysDirectory = builder.Configuration["DataProtection:KeysDirectory"];
    if (!string.IsNullOrWhiteSpace(dataProtectionKeysDirectory))
    {
        var keysDirectory = new DirectoryInfo(dataProtectionKeysDirectory);
        keysDirectory.Create();
        dataProtectionBuilder.PersistKeysToFileSystem(keysDirectory);
    }

    builder.Services.AddEndpointsApiExplorer();

    builder.Services.AddSwaggerGen(options =>
    {
        options.SwaggerDoc(
            "v1",
            new OpenApiInfo
            {
                Title = "Biblioteca Áurea API",
                Version = "v1",
                Description =
                    "API REST para consulta e gerenciamento do catálogo de livros da Biblioteca Áurea."
            });

        options.DocInclusionPredicate(
            (documentName, apiDescription) =>
                apiDescription.RelativePath?.StartsWith(
                    "api/",
                    StringComparison.OrdinalIgnoreCase) == true);
    });

    builder.Services.AddMemoryCache();

    builder.Services
        .AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
        .AddCookie(options =>
        {
            options.LoginPath = "/admin/login";
            options.LogoutPath = "/admin/logout";
            options.AccessDeniedPath = "/admin/login";

            options.Cookie.Name = builder.Environment.IsDevelopment()
                ? "BibliotecaAurea.Auth"
                : "__Host-BibliotecaAurea.Auth";

            options.Cookie.HttpOnly = true;
            options.Cookie.SameSite = SameSiteMode.Lax;

            options.Cookie.SecurePolicy = builder.Environment.IsDevelopment()
                ? CookieSecurePolicy.SameAsRequest
                : CookieSecurePolicy.Always;

            options.Cookie.IsEssential = true;
            options.ExpireTimeSpan = TimeSpan.FromHours(8);
            options.SlidingExpiration = true;

            options.Events.OnRedirectToLogin = async context =>
            {
                if (context.Request.Path.StartsWithSegments("/api"))
                {
                    context.Response.StatusCode =
                        StatusCodes.Status401Unauthorized;

                    context.Response.ContentType =
                        "application/problem+json";

                    await context.Response.WriteAsJsonAsync(
                        new ProblemDetails
                        {
                            Title = "Não autenticado.",
                            Detail =
                                "É necessário autenticar-se para acessar este recurso.",
                            Status =
                                StatusCodes.Status401Unauthorized
                        },
                        options: null,
                        contentType: "application/problem+json");

                    return;
                }

                context.Response.Redirect(context.RedirectUri);
            };

            options.Events.OnRedirectToAccessDenied = async context =>
            {
                if (context.Request.Path.StartsWithSegments("/api"))
                {
                    context.Response.StatusCode =
                        StatusCodes.Status403Forbidden;

                    context.Response.ContentType =
                        "application/problem+json";

                    await context.Response.WriteAsJsonAsync(
                        new ProblemDetails
                        {
                            Title = "Acesso negado.",
                            Detail =
                                "Você não possui permissão para acessar este recurso.",
                            Status =
                                StatusCodes.Status403Forbidden
                        },
                        options: null,
                        contentType: "application/problem+json");

                    return;
                }

                context.Response.Redirect(context.RedirectUri);
            };
        });

    builder.Services.AddAuthorization();

    builder.Services.AddHealthChecks()
        .AddCheck("self", () => HealthCheckResult.Healthy(), tags: new[] { "live" })
        .AddCheck<DatabaseHealthCheck>("database", tags: new[] { "ready" });

    var databaseConnection = DatabaseConnectionResolver.Resolve(
        builder.Configuration,
        builder.Environment);

    var connectionString = databaseConnection.ConnectionString;
    var usarSqlite = databaseConnection.UseSqlite;

    if (builder.Environment.IsDevelopment() && usarSqlite)
    {
        Log.Warning(
            "Connection string real não configurada. Usando SQLite local em {DatabasePath} apenas para desenvolvimento.",
            connectionString.Replace(
                "Data Source=",
                string.Empty,
                StringComparison.OrdinalIgnoreCase));
    }

    builder.Services.AddDbContext<BibliotecaDbContext>(options =>
    {
        if (usarSqlite)
        {
            options.UseSqlite(connectionString);
        }
        else
        {
            options.UseSqlServer(
                connectionString,
                sqlOptions =>
                {
                    sqlOptions.EnableRetryOnFailure(
                        maxRetryCount: 5,
                        maxRetryDelay: TimeSpan.FromSeconds(10),
                        errorNumbersToAdd: null);

                    sqlOptions.CommandTimeout(60);
                });
        }
    });

    builder.Services.AddScoped(
        typeof(IRepository<>),
        typeof(Repository<>));

    builder.Services.AddScoped<IUnitOfWork, UnitOfWork>();

    builder.Services.AddScoped<
        IPasswordHasher<Biblioteca.Domain.Entities.AdminAccount>,
        PasswordHasher<Biblioteca.Domain.Entities.AdminAccount>>();

    builder.Services.AddScoped<
        IPasswordHasher<Biblioteca.Domain.Entities.LeitorAccount>,
        PasswordHasher<Biblioteca.Domain.Entities.LeitorAccount>>();

    builder.Services.AddSingleton<
        IAdminLoginProtectionService,
        AdminLoginProtectionService>();

    builder.Services.AddSingleton<
        ICatalogoCacheVersionService,
        CatalogoCacheVersionService>();

    builder.Services.AddScoped<IAuditService, AuditService>();

    builder.Services.AddScoped<
        IAdminAuthService,
        AdminAuthService>();

    builder.Services.AddScoped<
        ILeitorAuthService,
        LeitorAuthService>();

    builder.Services.AddScoped<
        IAdminBootstrapService,
        AdminBootstrapService>();

    builder.Services.AddScoped<
        ILivroAppService,
        LivroAppService>();

    builder.Services.AddScoped<
        IExemplarAppService,
        ExemplarAppService>();

    builder.Services.AddScoped<
        ICategoriaAppService,
        CategoriaAppService>();

    builder.Services.AddScoped<
        IEmprestimoAppService,
        EmprestimoAppService>();

    builder.Services.AddScoped<
        IReservaAppService,
        ReservaAppService>();

    var app = builder.Build();

    // Read-only deployment gate: validate the same configuration/provider as startup,
    // then authenticate and execute SQL before any schema-changing operation.
    if (args.Contains("--validate-deployment", StringComparer.OrdinalIgnoreCase))
    {
        if (builder.Configuration.GetValue<bool>("Deployment:RequireSqlServer") && usarSqlite)
            throw new InvalidOperationException("Deployment requires SQL Server.");
        var expectedConnection = builder.Configuration["Deployment:ExpectedConnection"];
        if (!string.IsNullOrWhiteSpace(expectedConnection))
        {
            var expected = new Microsoft.Data.SqlClient.SqlConnectionStringBuilder(expectedConnection);
            var actual = new Microsoft.Data.SqlClient.SqlConnectionStringBuilder(connectionString);
            if (!string.Equals(expected.DataSource, actual.DataSource, StringComparison.OrdinalIgnoreCase) ||
                !string.Equals(expected.InitialCatalog, actual.InitialCatalog, StringComparison.OrdinalIgnoreCase))
                throw new InvalidOperationException("Migration and production connections must target the same SQL database.");
        }
        using var validationScope = app.Services.CreateScope();
        var database = validationScope.ServiceProvider.GetRequiredService<BibliotecaDbContext>();
        await database.Database.OpenConnectionAsync();
        await using var command = database.Database.GetDbConnection().CreateCommand();
        command.CommandText = "SELECT 1";
        command.CommandTimeout = 30;
        if (Convert.ToInt32(await command.ExecuteScalarAsync()) != 1)
            throw new InvalidOperationException("Deployment SQL connectivity validation failed.");
        Log.Information("Deployment configuration and SQL connectivity validated without migrations.");
        return;
    }

    var migrateOnly = args.Any(arg =>
        string.Equals(arg, "--migrate-only", StringComparison.OrdinalIgnoreCase));

    using (var scope = app.Services.CreateScope())
    {
        var context = scope.ServiceProvider
            .GetRequiredService<BibliotecaDbContext>();

        var startupLogger = scope.ServiceProvider
            .GetRequiredService<ILoggerFactory>()
            .CreateLogger("DatabaseStartup");

        var applyMigrationsOnStartup = migrateOnly ||
            DatabaseInitializer.ShouldApplyMigrationsOnStartup(
                builder.Configuration,
                builder.Environment);

        DatabaseInitializer.Initialize(
            context,
            usarSqlite,
            applyMigrationsOnStartup,
            startupLogger);

        if (!migrateOnly)
        {
            var adminBootstrapService = scope.ServiceProvider
                .GetRequiredService<IAdminBootstrapService>();

            adminBootstrapService.EnsureSeeded();
        }
    }

    if (migrateOnly)
    {
        Log.Information("Execucao de migrations concluida com sucesso (--migrate-only).");
        return;
    }

    app.UseForwardedHeaders();
    app.UseMiddleware<RequestCorrelationMiddleware>();

    if (!app.Environment.IsDevelopment())
    {
        app.UseExceptionHandler(errorApp =>
        {
            errorApp.Run(GlobalExceptionHandler.HandleAsync);
        });
        app.UseHsts();
        app.UseHttpsRedirection();
    }
    else
    {
        app.UseWhen(
            context => context.Request.Path.StartsWithSegments("/api", StringComparison.OrdinalIgnoreCase),
            apiBranch =>
            {
                apiBranch.UseExceptionHandler(errorApp =>
                {
                    errorApp.Run(GlobalExceptionHandler.HandleAsync);
                });
            });
    }

    app.UseSwagger();

    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint(
            "/swagger/v1/swagger.json",
            "Biblioteca Áurea API v1");

        options.RoutePrefix = "swagger";
        options.DocumentTitle = "Biblioteca Áurea API";
    });

    app.UseSerilogRequestLogging(options =>
    {
        options.MessageTemplate =
            "HTTP {RequestMethod} {RequestPath} respondeu {StatusCode} em {Elapsed:0.0000} ms";

        options.EnrichDiagnosticContext = (diagnosticContext, httpContext) =>
        {
            diagnosticContext.Set("CorrelationId", httpContext.TraceIdentifier);
            diagnosticContext.Set("RequestScheme", httpContext.Request.Scheme);
            diagnosticContext.Set("RequestHost", httpContext.Request.Host.Value ?? string.Empty);
        };

        options.GetLevel = (httpContext, elapsed, ex) =>
        {
            if (ex is not null || httpContext.Response.StatusCode >= 500)
                return LogEventLevel.Error;

            if (httpContext.Request.Path.StartsWithSegments("/health", StringComparison.OrdinalIgnoreCase) &&
                httpContext.Response.StatusCode < 400)
            {
                return LogEventLevel.Verbose;
            }

            return httpContext.Response.StatusCode >= 400
                ? LogEventLevel.Warning
                : LogEventLevel.Information;
        };
    });

    app.UseMiddleware<SecurityHeadersMiddleware>();

    // Keep token-bearing HTML and authenticated API responses outside compression.
    app.UseWhen(
        context => context.Request.Path.StartsWithSegments("/css", StringComparison.OrdinalIgnoreCase) ||
                   context.Request.Path.StartsWithSegments("/js", StringComparison.OrdinalIgnoreCase) ||
                   context.Request.Path.StartsWithSegments("/assets", StringComparison.OrdinalIgnoreCase) ||
                   context.Request.Path.StartsWithSegments("/fonts", StringComparison.OrdinalIgnoreCase) ||
                   context.Request.Path.StartsWithSegments("/lib", StringComparison.OrdinalIgnoreCase),
        staticAssets => staticAssets.UseResponseCompression());

    app.UseStaticFiles(new StaticFileOptions
    {
        OnPrepareResponse = ctx =>
        {
            if (ctx.Context.Response.Headers.ContainsKey("Cache-Control"))
                return;

            var path = ctx.Context.Request.Path.Value ?? string.Empty;
            var hasVersion = ctx.Context.Request.Query.ContainsKey("v") ||
                             path.StartsWith("/js/home/chunk-", StringComparison.OrdinalIgnoreCase) ||
                             path.StartsWith("/js/home/scene-", StringComparison.OrdinalIgnoreCase) ||
                             path.StartsWith("/js/home/categories-", StringComparison.OrdinalIgnoreCase) ||
                             path.StartsWith("/js/home/collection-", StringComparison.OrdinalIgnoreCase);

            ctx.Context.Response.Headers["Cache-Control"] = hasVersion
                ? "public, max-age=31536000, immutable"
                : "public, max-age=604800, stale-while-revalidate=86400";
        }
    });

    app.UseRouting();

    app.UseAuthentication();
    app.UseMiddleware<ApiCsrfProtectionMiddleware>();
    app.UseAuthorization();

    app.MapHealthChecks("/health/live", new HealthCheckOptions
    {
        Predicate = check => check.Tags.Contains("live"),
        ResponseWriter = HealthCheckResponseWriter.WriteResponse
    }).AllowAnonymous();

    app.MapHealthChecks("/health/ready", new HealthCheckOptions
    {
        Predicate = check => check.Tags.Contains("ready"),
        ResponseWriter = HealthCheckResponseWriter.WriteResponse
    }).AllowAnonymous();

    app.MapControllers();

    app.MapControllerRoute(
        name: "default",
        pattern: "{controller=Home}/{action=Index}/{id?}");

    app.Run();
}
catch (HostAbortedException)
{
}
catch (Exception ex)
{
    Log.Fatal(
        ex,
        "A aplicação Biblioteca Áurea foi encerrada inesperadamente");
    Environment.ExitCode = 1;
}
finally
{
    Log.CloseAndFlush();
}

public partial class Program
{
}