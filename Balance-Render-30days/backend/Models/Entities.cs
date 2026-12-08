using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace Balance.Models;

public abstract class Record { public int Id { get; set; } }
public abstract class Owned : Record { public int UserId { get; set; } [JsonIgnore] public User? User { get; set; } }

public sealed class User : Record
{
    [MaxLength(90)] public string FullName { get; set; } = "";
    [MaxLength(254)] public string Email { get; set; } = "";
    [JsonIgnore] public string PasswordHash { get; set; } = "";
    public string Role { get; set; } = "User";
    public bool Blocked { get; set; }
    public bool IsDemo { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public sealed class Profile : Owned
{
    public int Age { get; set; } = 25;
    public string Gender { get; set; } = "female";
    public double Height { get; set; } = 170;
    public double CurrentWeight { get; set; } = 65;
    public double TargetWeight { get; set; } = 65;
    public double ActivityLevel { get; set; } = 1.375;
    public string Goal { get; set; } = "maintain";
    public double Budget { get; set; } = 3000;
    public string FoodPreferences { get; set; } = "any";
    public string Allergies { get; set; } = "";
    public string Intolerances { get; set; } = "";
    public int Meals { get; set; } = 3;
    public int WaterGoal { get; set; }
    public int WeeklyActivityGoal { get; set; } = 150;
    public bool ProtectedContext { get; set; }
    public bool AiConsent { get; set; }
}

public sealed class Product : Record
{
    public int? OwnerId { get; set; }
    [JsonIgnore] public User? Owner { get; set; }
    public string Name { get; set; } = "";
    public string Category { get; set; } = "";
    public double Calories { get; set; }
    public double Protein { get; set; }
    public double Fat { get; set; }
    public double Carbohydrates { get; set; }
    public double Fiber { get; set; }
    public double Price { get; set; }
    public double Portion { get; set; } = 100;
    public string? Barcode { get; set; }
    public string? ImageUrl { get; set; }
    public string DataSource { get; set; } = "";
    public bool IsDemo { get; set; }
    public bool Archived { get; set; }
    public string Allergens { get; set; } = "";
    public string Diet { get; set; } = "vegan";
}

public sealed class DiaryItem : Owned
{
    public DateOnly Date { get; set; }
    public int MealType { get; set; }
    public int? ProductId { get; set; }
    [JsonIgnore] public Product? Product { get; set; }
    public string Name { get; set; } = "";
    public double QuantityGrams { get; set; }
    public double Calories { get; set; }
    public double Protein { get; set; }
    public double Fat { get; set; }
    public double Carbohydrates { get; set; }
    public double Fiber { get; set; }
}

public sealed class Recipe : Record
{
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    public string Instructions { get; set; } = "";
    public string ImageUrl { get; set; } = "";
    public int CookingTime { get; set; }
    public int MealType { get; set; }
    public bool Archived { get; set; }
    public List<RecipeIngredient> Ingredients { get; set; } = [];
}

public sealed class RecipeIngredient : Record
{
    public int RecipeId { get; set; }
    public int ProductId { get; set; }
    public Product Product { get; set; } = null!;
    public double Grams { get; set; }
}

public sealed class MealPlan : Owned
{
    public DateOnly StartDate { get; set; }
    public int Days { get; set; }
    public int MaxMinutes { get; set; } = 45;
    public string Available { get; set; } = "";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public List<MealPlanItem> Items { get; set; } = [];
}
public sealed class MealPlanItem : Record
{
    public int MealPlanId { get; set; }
    public int RecipeId { get; set; }
    public Recipe Recipe { get; set; } = null!;
    public DateOnly Date { get; set; }
    public int MealType { get; set; }
    public double Portion { get; set; } = 1;
}

public sealed class WaterLog : Owned { public DateOnly Date { get; set; } public int AmountMl { get; set; } }
public sealed class WeightLog : Owned { public DateOnly Date { get; set; } public double Weight { get; set; } }
public sealed class ActivityLog : Owned
{
    public DateOnly Date { get; set; }
    public string ActivityType { get; set; } = "";
    public int Duration { get; set; }
    public string Intensity { get; set; } = "";
    public int Steps { get; set; }
    public int CaloriesBurned { get; set; }
}
public sealed class Favorite : Owned { public int? ProductId { get; set; } public Product? Product { get; set; } public int? RecipeId { get; set; } public Recipe? Recipe { get; set; } }
public sealed class ShoppingItem : Owned
{
    public string Name { get; set; } = "";
    public double Quantity { get; set; }
    public double Price { get; set; }
    public bool IsPurchased { get; set; }
    public int? SourcePlanId { get; set; }
    public int? SourceProductId { get; set; }
}
public sealed class ChatSession : Owned { public string Title { get; set; } = ""; public DateTime CreatedAt { get; set; } = DateTime.UtcNow; public List<ChatMessage> Messages { get; set; } = []; }
public sealed class ChatMessage : Record { public int ChatSessionId { get; set; } public string Role { get; set; } = ""; public string Message { get; set; } = ""; public int[] Suggestions { get; set; } = []; public DateTime CreatedAt { get; set; } = DateTime.UtcNow; }
public sealed class Notice : Owned { public string Kind { get; set; } = ""; public string Title { get; set; } = ""; public string Message { get; set; } = ""; public DateOnly Date { get; set; } public bool IsRead { get; set; } }
public sealed class Reminder : Owned { public string Kind { get; set; } = ""; public TimeOnly Time { get; set; } public bool Enabled { get; set; } }
public sealed class AiEvent : Record { public DateTime CreatedAt { get; set; } = DateTime.UtcNow; public bool Error { get; set; } }
public sealed class AppSetting : Record { public bool AiEnabled { get; set; } = true; }

public record Nutrients(double Calories, double Protein, double Fat, double Carbohydrates)
{
    public static Nutrients From(Product p, double grams) => new(p.Calories * grams / 100, p.Protein * grams / 100, p.Fat * grams / 100, p.Carbohydrates * grams / 100);
    public static Nutrients Sum(IEnumerable<Nutrients> values) => values.Aggregate(new Nutrients(0,0,0,0),
        (sum, value) => new(sum.Calories + value.Calories, sum.Protein + value.Protein, sum.Fat + value.Fat, sum.Carbohydrates + value.Carbohydrates));
}

