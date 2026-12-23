using System.Diagnostics;
using Biblioteca.Web.Data;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace Biblioteca.Web.Services
{
    public static class DeploymentSqlValidator
    {
        private static readonly HashSet<int> TransientSqlErrorNumbers = new()
        {
            -2,     // Client connection timeout (e.g., Azure SQL Serverless auto-resume during post-login)
            20,     // Instance does not support encryption / transient transport
            64,     // Error on server during login
            233,    // Connection initialization error
            10053,  // Transport-level error
            10054,  // Connection forcibly closed
            10060,  // Network/instance error
            10928,  // Resource ID limit
            10929,  // Resource ID limit (busy)
            40143,  // Connection could not be initialized
            40197,  // Service encountered error processing request
            40501,  // Service is currently busy
            40613   // Database on server is not currently available (Serverless resuming)
        };

        private static readonly TimeSpan[] DefaultRetryDelays =
        {
            TimeSpan.FromSeconds(5),
            TimeSpan.FromSeconds(10),
            TimeSpan.FromSeconds(15)
        };

        public static bool IsTransientSqlErrorNumber(int errorNumber)
            => TransientSqlErrorNumbers.Contains(errorNumber);

        public static bool IsTransientException(Exception exception)
        {
            if (exception is TimeoutException)
                return true;

            if (exception is SqlException sqlEx)
            {
                if (IsTransientSqlErrorNumber(sqlEx.Number))
                    return true;

                foreach (SqlError error in sqlEx.Errors)
                {
                    if (IsTransientSqlErrorNumber(error.Number))
                        return true;
                }
            }

            return exception.InnerException is not null && IsTransientException(exception.InnerException);
        }

        public static async Task ValidateAsync(
            BibliotecaDbContext database,
            ILogger logger,
            int maxAttempts = 4,
            TimeSpan? maxTotalDuration = null,
            CancellationToken cancellationToken = default)
        {
            var totalBudget = maxTotalDuration ?? TimeSpan.FromSeconds(150);

            await ExecuteWithTransientRetryAsync(
                async ct =>
                {
                    var dbConnection = database.Database.GetDbConnection();
                    try
                    {
                        await database.Database.OpenConnectionAsync(ct);
                        await using var command = dbConnection.CreateCommand();
                        command.CommandText = "SELECT 1";
                        command.CommandTimeout = 30;
                        if (Convert.ToInt32(await command.ExecuteScalarAsync(ct)) != 1)
                            throw new InvalidOperationException("Deployment SQL connectivity validation failed.");
                    }
                    catch (Exception ex) when (IsTransientException(ex))
                    {
                        if (dbConnection is SqlConnection sqlConnection)
                        {
                            SqlConnection.ClearPool(sqlConnection);
                        }

                        throw;
                    }
                    finally
                    {
                        await database.Database.CloseConnectionAsync();
                    }
                },
                logger,
                maxAttempts,
                totalBudget,
                DefaultRetryDelays,
                cancellationToken);
        }

        public static async Task ExecuteWithTransientRetryAsync(
            Func<CancellationToken, Task> operation,
            ILogger logger,
            int maxAttempts = 4,
            TimeSpan? maxTotalDuration = null,
            IReadOnlyList<TimeSpan>? retryDelays = null,
            CancellationToken cancellationToken = default)
        {
            ArgumentOutOfRangeException.ThrowIfLessThan(maxAttempts, 1);

            var budget = maxTotalDuration ?? TimeSpan.FromSeconds(150);
            var delays = retryDelays ?? DefaultRetryDelays;
            var totalWatch = Stopwatch.StartNew();

            for (var attempt = 1; attempt <= maxAttempts; attempt++)
            {
                var attemptWatch = Stopwatch.StartNew();
                try
                {
                    await operation(cancellationToken);
                    attemptWatch.Stop();
                    logger.LogInformation(
                        "SQL deployment validation succeeded on attempt {Attempt}/{MaxAttempts} in {ElapsedMs} ms (total {TotalElapsedMs} ms).",
                        attempt,
                        maxAttempts,
                        attemptWatch.ElapsedMilliseconds,
                        totalWatch.ElapsedMilliseconds);
                    return;
                }
                catch (Exception ex) when (IsTransientException(ex) && attempt < maxAttempts)
                {
                    attemptWatch.Stop();
                    var delay = delays[Math.Min(attempt - 1, delays.Count - 1)];
                    if (totalWatch.Elapsed + delay >= budget)
                    {
                        logger.LogError(
                            "SQL deployment validation exhausted total time budget ({TotalElapsedMs} ms / {BudgetMs} ms) on attempt {Attempt}/{MaxAttempts} (SqlError={SqlError}).",
                            totalWatch.ElapsedMilliseconds,
                            (long)budget.TotalMilliseconds,
                            attempt,
                            maxAttempts,
                            TryGetSqlErrorNumber(ex));
                        throw;
                    }

                    logger.LogWarning(
                        "Transient SQL connectivity failure on attempt {Attempt}/{MaxAttempts} after {ElapsedMs} ms (SqlError={SqlError}). Waiting {DelaySeconds}s before retry (e.g., Azure SQL Serverless resume).",
                        attempt,
                        maxAttempts,
                        attemptWatch.ElapsedMilliseconds,
                        TryGetSqlErrorNumber(ex),
                        delay.TotalSeconds);

                    await Task.Delay(delay, cancellationToken);
                }
            }
        }

        private static int? TryGetSqlErrorNumber(Exception ex)
        {
            for (var current = ex; current is not null; current = current.InnerException)
            {
                if (current is SqlException sqlEx)
                    return sqlEx.Number;
            }

            return null;
        }
    }
}
