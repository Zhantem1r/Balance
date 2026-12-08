using System.Security.Claims;
using System.Text.Json;
using Balance.Algorithms;
using Balance.Data;
using Balance.Models;
using Balance.Services;
using Microsoft.EntityFrameworkCore;

namespace Balance.Controllers;

public static class Catalog
{
    public static readonly string[] Categories = ["Овощи","Фрукты","Мясо","Рыба","Молочные продукты","Крупы","Хлеб и выпечка","Напитки","Орехи","Сладости","Готовые блюда","Кухня Казахстана"];
    public static IQueryable<Product> Visible(BalanceDb db, int? uid) =>
        db.Products.Where(x => !x.Archived && (x.OwnerId == null || x.OwnerId == uid));

    public static void MapCatalog(this RouteGroupBuilder api)
    {
        var products = api.MapGroup("/products");
        products.MapGet("", List);
        products.MapGet("/search", List);
        products.MapGet("/categories", () => Categories);
        products.MapGet("/{id:int}", async (int id, ClaimsPrincipal user, BalanceDb db) =>
            await Visible(db,Owner(user)).FirstOrDefaultAsync(x => x.Id==id) is { } product ? Results.Ok(product) : Results.NotFound());
        products.MapPost("", async (Product input, bool? privateProduct, ClaimsPrincipal user, BalanceDb db) =>
        {
            if (!Valid(input)) return Views.Invalid("Проверьте название, категорию и значения на 100 г.");
            input.Id=0; input.Owner=null; input.Archived=false;
            input.OwnerId=user.IsInRole("Admin") && privateProduct != true ? null : user.UserId();
            if (input.OwnerId.HasValue) { input.DataSource="Введено пользователем"; input.IsDemo=false; input.Diet="unknown"; input.Allergens="unknown"; }
            db.Products.Add(input);
            await db.SaveChangesAsync();
            return Results.Created("/api/products/" + input.Id,input);
        }).RequireAuthorization();
        products.MapPut("/{id:int}", async (int id, Product input, BalanceDb db) =>
        {
            var product = await db.Products.SingleOrDefaultAsync(x => x.Id == id && x.OwnerId == null && !x.Archived);
            if (product is null) return Results.NotFound();
            if (!Valid(input)) return Views.Invalid("Проверьте данные продукта.");
            input.Id=id; input.OwnerId=null; input.Owner=null; input.Archived=false;
            db.Entry(product).CurrentValues.SetValues(input);
            await db.SaveChangesAsync();
            return Results.Ok(product);
        }).RequireAuthorization("Admin");
        products.MapDelete("/{id:int}", async (int id, BalanceDb db) =>
        {
            var product = await db.Products.SingleOrDefaultAsync(x => x.Id==id && x.OwnerId==null && !x.Archived);
            if (product is null) return Results.NotFound();
            product.Archived=true;
            await db.SaveChangesAsync();
            return Results.NoContent();
        }).RequireAuthorization("Admin");
        products.MapGet("/barcode/{barcode}", Barcode).RequireRateLimiting("auth");

        var favorites = api.MapGroup("/favorites").RequireAuthorization();
        favorites.MapGet("", async (ClaimsPrincipal user, BalanceDb db) =>
        {
            var entries = await db.Favorites.Where(x => x.UserId == user.UserId()).Include(x => x.Product)
                .Include(x => x.Recipe).ThenInclude(x => x!.Ingredients).ThenInclude(x => x.Product).ToListAsync();
            return Results.Ok(new { products = entries.Where(x => x.Product is { Archived:false }).Select(x => x.Product),
                recipes = entries.Where(x => x.Recipe is { Archived:false } r && r.Ingredients.All(i => !i.Product.Archived)).Select(x => Views.Recipe(x.Recipe!)) });
        });
        favorites.MapPut("/{kind}/{id:int}", async (string kind, int id, bool enabled, ClaimsPrincipal user, BalanceDb db) =>
        {
            var uid=user.UserId();
            if (kind is not ("products" or "recipes")) return Results.NotFound();
            var favorite = await db.Favorites.FirstOrDefaultAsync(x => x.UserId == uid && (kind == "products" ? x.ProductId == id : x.RecipeId == id));
            if (enabled && favorite is null)
            {
                var exists = kind == "products" ? await Visible(db,uid).AnyAsync(x => x.Id==id) : await db.Recipes.AnyAsync(x => x.Id==id && !x.Archived);
                if (!exists) return Results.NotFound();
                db.Favorites.Add(new Favorite { UserId=uid, ProductId=kind=="products" ? id : null, RecipeId=kind=="recipes" ? id : null });
            }
            if (!enabled && favorite is not null) db.Favorites.Remove(favorite);
            await db.SaveChangesAsync();
            return Results.NoContent();
        });
    }

    private static int? Owner(ClaimsPrincipal user) => user.Identity?.IsAuthenticated == true ? user.UserId() : null;
    private static bool Valid(Product p) => p.Name?.Trim() is { Length: >= 2 and <= 120 } && Categories.Contains(p.Category) &&
        p.Calories is >= 0 and <= 1000 && p.Protein is >= 0 and <= 100 && p.Fat is >= 0 and <= 100 && p.Carbohydrates is >= 0 and <= 100 &&
        p.Fiber is >= 0 and <= 100 && p.Price is >= 0 and <= 100000 && p.Portion is >= 1 and <= 1500 &&
        p.DataSource is { Length: <= 200 } && p.Allergens is { Length: <= 200 } && p.Diet is "any" or "vegan" or "vegetarian" or "unknown" &&
        (string.IsNullOrEmpty(p.ImageUrl) || (p.ImageUrl.Length <= 1500 && Uri.TryCreate(p.ImageUrl,UriKind.Absolute,out var uri) && uri.Scheme == "https"));

    private static async Task<IResult> List(string? q, string? category, string? sort, ClaimsPrincipal user, BalanceDb db)
    {
        if (q?.Length > 100) return Views.Invalid("Поисковый запрос слишком длинный.");
        var source = Visible(db,Owner(user));
        if (!string.IsNullOrWhiteSpace(category)) source=source.Where(x => x.Category == category);
        var entries = (await source.AsNoTracking().ToListAsync()).Select(x => new {product=x, rank=string.IsNullOrWhiteSpace(q) ? 0 : Nutrition.SearchDistance(q,x.Name)})
            .Where(x => x.rank <= (q?.Length >= 6 ? 2 : 1));
        var ordered = sort switch { "calories"=>entries.OrderBy(x => x.product.Calories), "protein"=>entries.OrderByDescending(x => x.product.Protein), _=>entries.OrderBy(x => x.rank) };
        return Results.Ok(ordered.ThenBy(x => x.product.Name).Take(220).Select(x => x.product));
    }

    private static async Task<IResult> Barcode(string barcode, ClaimsPrincipal user, BalanceDb db, IHttpClientFactory clients, CancellationToken ct)
    {
        if (barcode.Length is < 8 or > 14 || barcode.Any(x => !char.IsAsciiDigit(x))) return Views.Invalid("Введите от 8 до 14 цифр.");
        var existing=await Visible(db,Owner(user)).FirstOrDefaultAsync(x => x.Barcode==barcode,ct);
        if (existing is not null) return Results.Ok(existing);
        try
        {
            var client=clients.CreateClient("food");
            using var response=await client.GetAsync("https://world.openfoodfacts.org/api/v2/product/" + barcode + ".json?fields=product_name,nutriments,image_front_small_url,allergens_tags",ct);
            if (response.StatusCode == System.Net.HttpStatusCode.NotFound) return Results.NotFound(new {detail="Продукт не найден. Его можно ввести вручную."});
            if (!response.IsSuccessStatusCode) return Results.Problem(detail:"Open Food Facts недоступен. Используйте ручной ввод.",statusCode:503);
            using var json=JsonDocument.Parse(await response.Content.ReadAsStringAsync(ct));
            if (!json.RootElement.TryGetProperty("product",out var p) || !p.TryGetProperty("nutriments",out var n) ||
                !n.TryGetProperty("energy-kcal_100g",out var energy) || !energy.TryGetDouble(out var calories))
                return Results.NotFound(new {detail="Пищевая ценность на 100 г отсутствует. Используйте ручной ввод."});
            double Read(string key) => n.TryGetProperty(key + "_100g",out var value) && value.ValueKind == JsonValueKind.Number ? value.GetDouble() : 0;
            string? Value(string key) => p.TryGetProperty(key,out var value) && value.ValueKind == JsonValueKind.String ? value.GetString() : null;
            var name=Value("product_name")?.Trim();
            return Results.Ok(new Product { Name=string.IsNullOrWhiteSpace(name) ? "Продукт " + barcode : name[..Math.Min(name.Length,120)],
                Category=Categories[10], Barcode=barcode, Calories=calories, Protein=Read("proteins"), Fat=Read("fat"), Carbohydrates=Read("carbohydrates"), Fiber=Read("fiber"),
                ImageUrl=Value("image_front_small_url"), DataSource="Open Food Facts", Diet="unknown", Allergens="unknown" });
        }
        catch (Exception e) when (e is HttpRequestException or JsonException || e is OperationCanceledException && !ct.IsCancellationRequested)
        { return Results.Problem(detail:"Open Food Facts недоступен. Используйте ручной ввод.",statusCode:503); }
    }
}

