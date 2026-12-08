using Balance.Models;
using Microsoft.EntityFrameworkCore;

namespace Balance.Data;

public sealed class BalanceDb(DbContextOptions<BalanceDb> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Profile> Profiles => Set<Profile>();
    public DbSet<Product> Products => Set<Product>();
    public DbSet<DiaryItem> Diary => Set<DiaryItem>();
    public DbSet<Recipe> Recipes => Set<Recipe>();
    public DbSet<MealPlan> MealPlans => Set<MealPlan>();
    public DbSet<WaterLog> Water => Set<WaterLog>();
    public DbSet<WeightLog> Weights => Set<WeightLog>();
    public DbSet<ActivityLog> Activity => Set<ActivityLog>();
    public DbSet<Favorite> Favorites => Set<Favorite>();
    public DbSet<ShoppingItem> Shopping => Set<ShoppingItem>();
    public DbSet<ChatSession> Chats => Set<ChatSession>();
    public DbSet<ChatMessage> ChatMessages => Set<ChatMessage>();
    public DbSet<Notice> Notices => Set<Notice>();
    public DbSet<Reminder> Reminders => Set<Reminder>();
    public DbSet<AiEvent> AiEvents => Set<AiEvent>();
    public DbSet<AppSetting> Settings => Set<AppSetting>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Entity<User>().HasIndex(x => x.Email).IsUnique();
        model.Entity<Profile>().HasIndex(x => x.UserId).IsUnique();
        model.Entity<DiaryItem>().HasIndex(x => new { x.UserId, x.Date });
        model.Entity<WaterLog>().HasIndex(x => new { x.UserId, x.Date });
        model.Entity<WeightLog>().HasIndex(x => new { x.UserId, x.Date }).IsUnique();
        model.Entity<ActivityLog>().HasIndex(x => new { x.UserId, x.Date });
        model.Entity<Reminder>().HasIndex(x => new { x.UserId, x.Kind }).IsUnique();
        model.Entity<Notice>().HasIndex(x => new { x.UserId, x.Kind, x.Date }).IsUnique();
        model.Entity<Favorite>().HasIndex(x => new { x.UserId, x.ProductId }).IsUnique();
        model.Entity<Favorite>().HasIndex(x => new { x.UserId, x.RecipeId }).IsUnique();
        model.Entity<Favorite>().ToTable(table => table.HasCheckConstraint("CK_Favorite_Target", "(\"ProductId\" IS NULL) <> (\"RecipeId\" IS NULL)"));
        model.Entity<Product>().HasIndex(x => x.Barcode);
        model.Entity<ShoppingItem>().HasIndex(x => new { x.UserId, x.SourcePlanId, x.SourceProductId }).IsUnique();
        model.Entity<Product>().HasOne(x => x.Owner).WithMany().HasForeignKey(x => x.OwnerId).OnDelete(DeleteBehavior.Cascade);
        model.Entity<DiaryItem>().HasOne(x => x.Product).WithMany().HasForeignKey(x => x.ProductId).OnDelete(DeleteBehavior.SetNull);
        model.Entity<RecipeIngredient>().HasOne(x => x.Product).WithMany().OnDelete(DeleteBehavior.Restrict);
    }
}

