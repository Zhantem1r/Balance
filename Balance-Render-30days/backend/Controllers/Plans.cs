using System.Security.Claims;
using Balance.Algorithms;
using Balance.Data;
using Balance.Models;
using Balance.Services;
using Microsoft.EntityFrameworkCore;

namespace Balance.Controllers;

public static class Plans
{
    public record PlanInput(DateOnly StartDate,int Days,int MaxMinutes,string? Available);
    public record ReplaceInput(int ItemId);
    public record ShoppingInput(string Name,double Quantity,double Price,bool IsPurchased);
    public static IQueryable<Recipe> Recipes(BalanceDb db) => db.Recipes.Include(x=>x.Ingredients).ThenInclude(x=>x.Product);
    private static IQueryable<MealPlan> OwnedPlans(BalanceDb db,int uid) => db.MealPlans.Where(x=>x.UserId==uid).Include(x=>x.Items).ThenInclude(x=>x.Recipe).ThenInclude(x=>x.Ingredients).ThenInclude(x=>x.Product).AsSplitQuery();

    public static void MapPlans(this RouteGroupBuilder api)
    {
        var plans=api.MapGroup("/mealplans").RequireAuthorization();
        plans.MapGet("", async (ClaimsPrincipal user,BalanceDb db)=>(await OwnedPlans(db,user.UserId()).OrderByDescending(x=>x.Id).Take(15).ToListAsync()).Select(Views.Plan));
        plans.MapPost("/generate", Generate);
        plans.MapPut("/{id:int}", Replace);
        plans.MapDelete("/{id:int}", async (int id,ClaimsPrincipal user,BalanceDb db) =>
            await db.MealPlans.Where(x=>x.Id==id && x.UserId==user.UserId()).ExecuteDeleteAsync()>0 ? Results.NoContent() : Results.NotFound());
        plans.MapPost("/{id:int}/items/{itemId:int}/diary", async (int id,int itemId,DateOnly? date,ClaimsPrincipal user,BalanceDb db) =>
        {
            var uid=user.UserId();
            var plan=await OwnedPlans(db,uid).FirstOrDefaultAsync(x=>x.Id==id);
            var entry=plan?.Items.FirstOrDefault(x=>x.Id==itemId);
            if (entry is null) return Results.NotFound();
            var day=date ?? entry.Date;
            if (!Tracking.ValidDate(day)) return Views.Invalid("Некорректная дата.");
            db.Diary.AddRange(entry.Recipe.Ingredients.Select(i=>Views.Entry(uid,day,entry.MealType,i.Product,i.Grams*entry.Portion)));
            await db.SaveChangesAsync();
            return Results.NoContent();
        });
        plans.MapPost("/{id:int}/shopping", async (int id,ClaimsPrincipal user,BalanceDb db)=>
        {
            var uid=user.UserId();
            var plan=await OwnedPlans(db,uid).FirstOrDefaultAsync(x=>x.Id==id);
            if (plan is null) return Results.NotFound();
            var groups=plan.Items.SelectMany(x=>x.Recipe.Ingredients.Select(i=>new { i.ProductId,i.Product,grams=i.Grams*x.Portion })).GroupBy(i=>i.ProductId);
            await using var transaction=await db.Database.BeginTransactionAsync();
            var productIds=groups.Select(g=>g.Key).ToArray();
            await db.Shopping.Where(x=>x.UserId==uid && x.SourcePlanId==id && !productIds.Contains(x.SourceProductId ?? 0)).ExecuteDeleteAsync();
            foreach (var group in groups)
            {
                var product=group.First().Product;
                var quantity=Math.Round(group.Sum(x=>x.grams),1);
                var cost=Math.Round(quantity*product.Price/100);
                await db.Database.ExecuteSqlInterpolatedAsync($"""
                    INSERT INTO "Shopping" ("UserId","SourcePlanId","SourceProductId","Name","Quantity","Price","IsPurchased")
                    VALUES ({uid},{id},{product.Id},{product.Name},{quantity},{cost},FALSE)
                    ON CONFLICT ("UserId","SourcePlanId","SourceProductId") DO UPDATE
                    SET "Name"=EXCLUDED."Name","Quantity"=EXCLUDED."Quantity","Price"=EXCLUDED."Price"
                    """);
            }
            await transaction.CommitAsync();
            return Results.NoContent();
        });
        var shopping=api.MapGroup("/shopping").RequireAuthorization();
        shopping.MapGet("", async (ClaimsPrincipal user,BalanceDb db)=>await db.Shopping.Where(x=>x.UserId==user.UserId()).OrderBy(x=>x.IsPurchased).ThenBy(x=>x.Name).ToListAsync());
        shopping.MapPost("", async (ShoppingInput input,ClaimsPrincipal user,BalanceDb db)=>
        {
            if (!ValidShopping(input)) return Views.Invalid("Проверьте название, количество и стоимость.");
            var row=new ShoppingItem {UserId=user.UserId()};
            Apply(row,input);
            db.Shopping.Add(row);
            await db.SaveChangesAsync();
            return Results.Ok(row);
        });
        shopping.MapPut("/{id:int}", async (int id,ShoppingInput input,ClaimsPrincipal user,BalanceDb db)=>
        {
            if (!ValidShopping(input)) return Views.Invalid("Проверьте название, количество и стоимость.");
            var row=await db.Shopping.FirstOrDefaultAsync(x=>x.Id==id && x.UserId==user.UserId());
            if (row is null) return Results.NotFound();
            Apply(row,input);
            await db.SaveChangesAsync();
            return Results.Ok(row);
        });
        shopping.MapDelete("/{id:int}", async (int id,ClaimsPrincipal user,BalanceDb db) =>
            await db.Shopping.Where(x=>x.Id==id && x.UserId==user.UserId()).ExecuteDeleteAsync()>0 ? Results.NoContent() : Results.NotFound());
    }

    private static bool ValidShopping(ShoppingInput input) => input.Name?.Trim() is {Length:>=2 and <=120} && input.Quantity is >=1 and <=500000 && input.Price is >=0 and <=1000000;
    private static void Apply(ShoppingItem row,ShoppingInput input) { row.Name=input.Name.Trim(); row.Quantity=input.Quantity; row.Price=input.Price; row.IsPurchased=input.IsPurchased; }
    private static async Task<IResult> Generate(PlanInput input,ClaimsPrincipal user,BalanceDb db)
    {
        if (input.Days is not (1 or 3 or 7 or 30) || !Tracking.ValidDate(input.StartDate) || input.MaxMinutes is < 5 or > 180 || input.Available?.Length>500)
            return Views.Invalid("Выберите период, дату и время приготовления.");
        var uid=user.UserId();
        var profile=await db.Profiles.FirstOrDefaultAsync(x=>x.UserId==uid);
        if (profile is null) return Views.Invalid("Сначала заполните анкету.");
        var targets=Nutrition.Calculate(profile);
        if (!targets.Personalized) return Views.Invalid("Автоматический план для указанных параметров недоступен.");
        var recipes=await Recipes(db).AsNoTracking().Where(x=>!x.Archived && x.CookingTime<=input.MaxMinutes && x.Ingredients.Count>0).ToListAsync();
        var pantry=Pantry(input.Available);
        var candidates=recipes.Where(r=>Eligible(r,profile,pantry)).ToList();
        int[] meals=profile.Meals switch {2=>[0,2],4=>[0,1,2,3],_=>[0,1,2]};
        var plan=new MealPlan { UserId=uid,StartDate=input.StartDate,Days=input.Days,MaxMinutes=input.MaxMinutes,Available=input.Available ?? "" };
        var uses=new Dictionary<int,int>();
        for (var day=0;day<input.Days;day++)
        {
            var remainingBudget=profile.Budget == 0 ? double.MaxValue : profile.Budget;
            for (var slot=0;slot<meals.Length;slot++)
            {
                var meal=meals[slot];
                var share=profile.Meals==4 ? (meal==3 ? .15 : .85/3) : 1d/profile.Meals;
                var goal=targets.Calories*share;
                var choice=candidates.Where(r=>r.MealType==meal || r.MealType is 1 or 2 && meal is 1 or 2).Select(recipe=>
                {
                    var baseCalories=Views.RecipeTotals(recipe).Calories;
                    var portion=baseCalories>0 ? Math.Round(goal/baseCalories,2) : 0;
                    var total=Views.RecipeTotals(recipe,portion);
                    var price=Views.RecipePrice(recipe,portion);
                    var score=Math.Abs(total.Protein-targets.Protein*share)*4 + Math.Abs(total.Fat-targets.Fat*share)*2 +
                        Math.Abs(total.Carbohydrates-targets.Carbohydrates*share) + uses.GetValueOrDefault(recipe.Id)*45;
                    return (recipe,portion,price,score);
                }).Where(x=>x.portion is >= .3 and <= 3 && x.price<=remainingBudget).OrderBy(x=>x.score).FirstOrDefault();
                if (choice.recipe is null) return Views.Invalid("Подходящий рацион не найден. Попробуйте увеличить бюджет, время приготовления или список доступных продуктов.");
                remainingBudget-=choice.price;
                uses[choice.recipe.Id]=uses.GetValueOrDefault(choice.recipe.Id)+1;
                plan.Items.Add(new MealPlanItem {RecipeId=choice.recipe.Id,Date=input.StartDate.AddDays(day),MealType=meal,Portion=choice.portion});
            }
        }
        db.MealPlans.Add(plan);
        await db.SaveChangesAsync();
        await Tracking.Event(db,uid,"plan",input.StartDate,"План питания сохранён.");
        return Results.Ok(Views.Plan((await OwnedPlans(db,uid).FirstAsync(x=>x.Id==plan.Id))));
    }

    private static async Task<IResult> Replace(int id,ReplaceInput input,ClaimsPrincipal user,BalanceDb db)
    {
        var uid=user.UserId();
        var profile=await db.Profiles.FirstOrDefaultAsync(x=>x.UserId==uid);
        var plan=await OwnedPlans(db,uid).FirstOrDefaultAsync(x=>x.Id==id);
        var item=plan?.Items.FirstOrDefault(x=>x.Id==input.ItemId);
        if (profile is null || plan is null || item is null) return Results.NotFound();
        if (!Nutrition.Calculate(profile).Personalized) return Views.Invalid("Автоматическая замена для указанных параметров недоступна.");
        var oldCalories=Views.RecipeTotals(item.Recipe,item.Portion).Calories;
        var otherCost=plan.Items.Where(x=>x.Id!=item.Id && x.Date==item.Date).Sum(x=>Views.RecipePrice(x.Recipe,x.Portion));
        var recipes=await Recipes(db).Where(x=>!x.Archived && x.Id!=item.RecipeId && x.MealType==item.Recipe.MealType && x.CookingTime<=plan.MaxMinutes).ToListAsync();
        var pantry=Pantry(plan.Available);
        var next=recipes.Where(r=>Eligible(r,profile,pantry))
            .Select(recipe=>(recipe, portion: Math.Round(oldCalories/Views.RecipeTotals(recipe).Calories,2)))
            .Where(x=>x.portion is >=.3 and <=3 && (profile.Budget==0 || otherCost+Views.RecipePrice(x.recipe,x.portion)<=profile.Budget))
            .OrderBy(x=>Math.Abs(Views.RecipeTotals(x.recipe,x.portion).Protein-Views.RecipeTotals(item.Recipe,item.Portion).Protein)).FirstOrDefault();
        if (next.recipe is null) return Views.Invalid("Подходящая замена не найдена.");
        item.Recipe=next.recipe; item.RecipeId=next.recipe.Id; item.Portion=next.portion;
        await db.SaveChangesAsync();
        return Results.Ok(Views.Plan(plan));
    }

    private static string[] Pantry(string? value) => (value ?? "").Split(',',StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
    private static bool Eligible(Recipe recipe,Profile profile,string[] pantry) =>
        recipe.Ingredients.Count>0 && recipe.Ingredients.All(i=>!i.Product.Archived && Nutrition.Suitable(i.Product,profile) &&
            (pantry.Length==0 || pantry.Any(p=>i.Product.Name.Contains(p,StringComparison.OrdinalIgnoreCase))));
}

