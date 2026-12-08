using Npgsql;

namespace Balance.Data;

public static class DatabaseConnection
{
    public static string Resolve(IConfiguration config, bool development)
    {
        var configured = config.GetConnectionString("Balance");
        if (!string.IsNullOrWhiteSpace(configured)) return configured;

        var url = config["DATABASE_URL"];
        if (!string.IsNullOrWhiteSpace(url))
        {
            if (!Uri.TryCreate(url, UriKind.Absolute, out var uri) ||
                uri.Scheme is not ("postgres" or "postgresql") || string.IsNullOrEmpty(uri.Host))
                throw new InvalidOperationException("DATABASE_URL must be a PostgreSQL connection URL.");

            var login = uri.UserInfo.Split(':', 2);
            var database = uri.AbsolutePath.TrimStart('/');
            if (login.Length != 2 || string.IsNullOrEmpty(login[0]) || string.IsNullOrEmpty(database))
                throw new InvalidOperationException("DATABASE_URL must include a user, password, and database.");

            var sslMode = config["Database:SslMode"] switch
            {
                null or "" or "VerifyFull" => SslMode.VerifyFull,
                "Require" => SslMode.Require,
                _ => throw new InvalidOperationException("Database__SslMode must be VerifyFull or Require.")
            };

            return new NpgsqlConnectionStringBuilder
            {
                Host = uri.Host,
                Port = uri.Port > 0 ? uri.Port : 5432,
                Database = Uri.UnescapeDataString(database),
                Username = Uri.UnescapeDataString(login[0]),
                Password = Uri.UnescapeDataString(login[1]),
                SslMode = sslMode,
                Timeout = 20,
                MaxPoolSize = 10
            }.ConnectionString;
        }

        if (development) return "Host=localhost;Database=balance;Username=balance;Password=balance_dev";
        throw new InvalidOperationException("Set DATABASE_URL or ConnectionStrings__Balance.");
    }
}

