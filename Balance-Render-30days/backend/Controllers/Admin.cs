using System.Security.Claims;
using Balance.Data;
using Balance.Models;
using Balance.Services;
using Microsoft.EntityFrameworkCore;

namespace Balance.Controllers;

public static class Admin
{
    public record AccountInput(string Role,bool Blocked);
    public record IngredientInput(int ProductId,double Grams);
    public record RecipeInput(string Name,string Description,string Instructions,string ImageUrl,int CookingTime,int MealType,IngredientInput[] Ingredients);
    public record AiInput(bool AiEnabled);
    public static void MapAdmin(this RouteGroupBuilder api)
    {
        var admin=api.MapGroup("/admin").RequireAuthorization("Admin");
        admin.MapGet("/statistics", async (BalanceDb db,IConfiguration config)=>new {
            users=await db.Users.CountAsync(),products=await db.Products.CountAsync(x=>x.OwnerId==null&&!x.Archived),
            recipes=await db.Recipes.CountAsync(x=>!x.Archived),plans=await db.MealPlans.CountAsync(),aiRequests=await db.AiEvents.CountAsync(),
            aiErrors=await db.AiEvents.CountAsync(x=>x.Error),aiEnabled=!(await db.Settings.AnyAsync(x=>!x.AiEnabled)),
            aiConfigured=!string.IsNullOrWhiteSpace(config["Gemini:ApiKey"])
        });
        admin.MapGet("/users",async (BalanceDb db)=>(await db.Users.OrderByDescending(x=>x.Id).Take(500).ToListAsync()).Select(Views.User));
        admin.MapPut("/users/{id:int}",async (int id,AccountInput input,ClaimsPrincipal current,BalanceDb db)=>
        {
            if (input.Role is not ("Admin" or "User") || id==current.UserId()) return Views.Invalid("Нельзя изменить собственную роль или заблокировать свой аккаунт.");
            var user=await db.Users.FindAsync(id);
            if (user is null) return Results.NotFound();
            user.Role=input.Role; user.Blocked=input.Blocked;
            await db.SaveChangesAsync();
            return Results.Ok(Views.User(user));
        });
        admin.MapDelete("/users/{id:int}",async (int id,ClaimsPrincipal current,BalanceDb db)=>
        {
            if (id==current.UserId()) return Views.Invalid("Собственный аккаунт удаляется в настройках.");
            return await db.Users.Where(x=>x.Id==id).ExecuteDeleteAsync()>0 ? Results.NoContent() : Results.NotFound();
        });
        admin.MapPut("/ai", async (AiInput input,BalanceDb db)=>
        {
            await db.Database.ExecuteSqlInterpolatedAsync($"""
                INSERT INTO "Settings" ("Id","AiEnabled") VALUES (1,{input.AiEnabled})
                ON CONFLICT ("Id") DO UPDATE SET "AiEnabled"=EXCLUDED."AiEnabled"
                """);
            return Results.NoContent();
        });
        admin.MapGet("/recipes",async (BalanceDb db)=>(await Plans.Recipes(db).Where(x=>!x.Archived).OrderBy(x=>x.Name).ToListAsync()).Select(x=>Views.Recipe(x)));
        admin.MapPost("/recipes",(RecipeInput input,BalanceDb db)=>SaveRecipe(null,input,db));
        admin.MapPut("/recipes/{id:int}",(int id,RecipeInput input,BalanceDb db)=>SaveRecipe(id,input,db));
        admin.MapDelete("/recipes/{id:int}",async (int id,BalanceDb db)=>
            await db.Recipes.Where(x=>x.Id==id && !x.Archived).ExecuteUpdateAsync(x=>x.SetProperty(r=>r.Archived,true))>0 ? Results.NoContent() : Results.NotFound());
    }

    private static async Task<IResult> SaveRecipe(int? id,RecipeInput input,BalanceDb db)
    {
        if (input.Name?.Trim() is not { Length:>=2 and <=140 } || input.Description is not { Length:<=300 } || input.Instructions is not { Length:>=3 and <=3000 } ||
            input.ImageUrl is not { Length:<=1200 } || input.ImageUrl.Length>0 && (!Uri.TryCreate(input.ImageUrl,UriKind.Absolute,out var url) || url.Scheme!="https") ||
            input.CookingTime is <1 or >180 || input.MealType is <0 or >3 || input.Ingredients is not { Length:>=1 and <=30 } ||
            input.Ingredients.Any(x=>x.Grams is <1 or >1500) || input.Ingredients.Select(x=>x.ProductId).Distinct().Count()!=input.Ingredients.Length)
            return Views.Invalid("Проверьте название, инструкции, время и список уникальных ингредиентов.");
        var ids=input.Ingredients.Select(x=>x.ProductId).ToArray();
        var products=await Catalog.Visible(db,null).Where(x=>ids.Contains(x.Id)).ToDictionaryAsync(x=>x.Id);
        if (products.Count!=ids.Length) return Views.Invalid("Один из ингредиентов недоступен.");
        var recipe=id.HasValue ? await Plans.Recipes(db).FirstOrDefaultAsync(x=>x.Id==id && !x.Archived) : new Recipe();
        if (recipe is null) return Results.NotFound();
        recipe.Name=input.Name.Trim();recipe.Description=input.Description;recipe.Instructions=input.Instructions;
        recipe.ImageUrl=input.ImageUrl;recipe.CookingTime=input.CookingTime;recipe.MealType=input.MealType;
        recipe.Ingredients.Clear();
        recipe.Ingredients.AddRange(input.Ingredients.Select(x=>new RecipeIngredient {Product=products[x.ProductId],Grams=x.Grams}));
        if (!id.HasValue) db.Recipes.Add(recipe);
        await db.SaveChangesAsync();
        return Results.Ok(Views.Recipe(recipe));
    }
}

