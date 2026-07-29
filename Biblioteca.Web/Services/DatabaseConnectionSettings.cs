namespace Biblioteca.Web.Services
{
    public sealed class DatabaseConnectionSettings
    {
        public DatabaseConnectionSettings(string connectionString, bool useSqlite)
        {
            ConnectionString = connectionString;
            UseSqlite = useSqlite;
        }

        public string ConnectionString { get; }

        public bool UseSqlite { get; }
    }
}
