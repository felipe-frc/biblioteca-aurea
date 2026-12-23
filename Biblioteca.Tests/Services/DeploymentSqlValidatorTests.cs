using Biblioteca.Web.Services;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Biblioteca.Tests.Services
{
    public class DeploymentSqlValidatorTests
    {
        [Theory]
        [InlineData(-2)]
        [InlineData(40613)]
        [InlineData(40501)]
        [InlineData(40197)]
        [InlineData(10928)]
        [InlineData(10054)]
        public void IsTransientSqlErrorNumber_DeveClassificarErrosTransitoriosEServerless(int errorNumber)
        {
            Assert.True(DeploymentSqlValidator.IsTransientSqlErrorNumber(errorNumber));
        }

        [Theory]
        [InlineData(18456)] // Login failed
        [InlineData(40615)] // Firewall blocked
        [InlineData(4060)]  // Cannot open database
        [InlineData(208)]   // Invalid object name
        public void IsTransientSqlErrorNumber_NaoDeveClassificarErrosPermanentes(int errorNumber)
        {
            Assert.False(DeploymentSqlValidator.IsTransientSqlErrorNumber(errorNumber));
        }

        [Fact]
        public async Task ExecuteWithTransientRetryAsync_DeveRepetirEDarSucessoEmFalhaTransitoria()
        {
            var attempts = 0;

            await DeploymentSqlValidator.ExecuteWithTransientRetryAsync(
                _ =>
                {
                    attempts++;
                    if (attempts == 1)
                        throw new TimeoutException("Simulated Azure SQL Serverless auto-resume timeout.");
                    return Task.CompletedTask;
                },
                NullLogger.Instance,
                maxAttempts: 3,
                maxTotalDuration: TimeSpan.FromSeconds(10),
                retryDelays: new[] { TimeSpan.FromMilliseconds(10) });

            Assert.Equal(2, attempts);
        }

        [Fact]
        public async Task ExecuteWithTransientRetryAsync_NaoDeveRepetirErroPermanente()
        {
            var attempts = 0;

            await Assert.ThrowsAsync<InvalidOperationException>(() =>
                DeploymentSqlValidator.ExecuteWithTransientRetryAsync(
                    _ =>
                    {
                        attempts++;
                        throw new InvalidOperationException("Permanent configuration failure.");
                    },
                    NullLogger.Instance,
                    maxAttempts: 4,
                    maxTotalDuration: TimeSpan.FromSeconds(10),
                    retryDelays: new[] { TimeSpan.FromMilliseconds(10) }));

            Assert.Equal(1, attempts);
        }

        [Fact]
        public async Task ExecuteWithTransientRetryAsync_DeveFalharAposEsgotarTentativas()
        {
            var attempts = 0;

            await Assert.ThrowsAsync<TimeoutException>(() =>
                DeploymentSqlValidator.ExecuteWithTransientRetryAsync(
                    _ =>
                    {
                        attempts++;
                        throw new TimeoutException("Persistent transient timeout.");
                    },
                    NullLogger.Instance,
                    maxAttempts: 3,
                    maxTotalDuration: TimeSpan.FromSeconds(10),
                    retryDelays: new[] { TimeSpan.FromMilliseconds(10) }));

            Assert.Equal(3, attempts);
        }
    }
}
