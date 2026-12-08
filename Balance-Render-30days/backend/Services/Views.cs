using System.Security.Claims;
using Balance.Models;

namespace Balance.Services;

public static class Views
{
    public static int UserId(this ClaimsPrincipal user) => int.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);
    public static object User(User u) => new { u.Id, u.FullName, u.Email, u.Role, u.Blocked, u.IsDemo, u.CreatedAt };
    public static object Diary(DiaryItem x) => new { x.Id, x.Date, x.MealType, x.ProductId, x.Name, x.QuantityGrams, totals = new Nutrients(x.Calories,x.Protein,x.Fat,x.Carbohydrates), x.Fiber };
    public static object Recipe(Recipe r, double portion = 1)
    {
        var totals = RecipeTotals(r,portion);
        return new {
            r.Id, r.Name, r.Description, r.Instructions, r.CookingTime, r.ImageUrl, r.MealType,
            totals.Calories, totals.Protein, totals.Fat, totals.Carbohydrates,
            price = Math.Ceiling(RecipePrice(r,portion)),
            ingredients = r.Ingredients.Select(i => new { i.ProductId, i.Product.Name, grams = Math.Round(i.Grams * portion,1), price = i.Product.Price * i.Grams * portion / 100 })
        };
    }
    public static Nutrients RecipeTotals(Recipe recipe, double portion = 1) => Nutrients.Sum(recipe.Ingredients.Select(i => Nutrients.From(i.Product,i.Grams * portion)));
    public static double RecipePrice(Recipe recipe, double portion = 1) => recipe.Ingredients.Sum(i => i.Product.Price * i.Grams * portion / 100);
    public static object Plan(MealPlan plan) => new { plan.Id, plan.StartDate, plan.Days, items = plan.Items.OrderBy(i => i.Date).ThenBy(i => i.MealType).Select(i => new {i.Id,i.Date,i.MealType,recipe = Recipe(i.Recipe,i.Portion)}) };
    public static DiaryItem Entry(int uid, DateOnly date, int meal, Product p, double grams)
    {
        var totals = Nutrients.From(p,grams);
        return new() { UserId=uid, Date=date, MealType=meal, ProductId=p.Id, Name=p.Name, QuantityGrams=grams,
            Calories=totals.Calories, Protein=totals.Protein, Fat=totals.Fat, Carbohydrates=totals.Carbohydrates, Fiber=p.Fiber*grams/100 };
    }
    public static IResult Invalid(string message) => Results.Problem(detail:message,statusCode:400);
}

