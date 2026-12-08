using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Balance.Data;

public sealed class DesignTimeDb : IDesignTimeDbContextFactory<BalanceDb>
{
    public BalanceDb CreateDbContext(string[] args)
    {
        var connection = Environment.GetEnvironmentVariable("ConnectionStrings__Balance") ??
            "Host=localhost;Database=balance;Username=balance;Password=balance_dev";
        return new BalanceDb(new DbContextOptionsBuilder<BalanceDb>().UseNpgsql(connection).Options);
    }
}
