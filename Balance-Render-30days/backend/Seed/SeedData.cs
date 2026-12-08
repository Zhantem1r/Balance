using System.Globalization;
using Balance.Data;
using Balance.Models;
using Balance.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Balance.Seed;

public static class SeedData
{
    public static async Task Apply(BalanceDb db,IPasswordHasher<User> passwords,IConfiguration config,bool development)
    {
        if (!await db.Products.AnyAsync(x=>x.OwnerId==null))
        {
            var lines=await File.ReadAllLinesAsync(Path.Combine(AppContext.BaseDirectory,"Seed","products.tsv"));
            foreach(var line in lines.Where(x=>!string.IsNullOrWhiteSpace(x)))
            {
                var c=line.Split('|');
                double Read(int i)=>double.Parse(c[i],CultureInfo.InvariantCulture);
                var source=c.ElementAtOrDefault(10);
                db.Products.Add(new Product {Name=c[0],Category=Controllers.Catalog.Categories[(int)Read(1)],Calories=Read(2),Protein=Read(3),
                    Fat=Read(4),Carbohydrates=Read(5),Fiber=Read(6),Price=Read(7),Diet=c.ElementAtOrDefault(8)??"vegan",
                    Allergens=c.ElementAtOrDefault(9)??"",Portion=(int)Read(1)==8?30:100,IsDemo=true,
                    DataSource=source is null ? "Демонстрационная приблизительная оценка" : "USDA FoodData Central · "+source});
            }
            await db.SaveChangesAsync();
        }
        if (!await db.Recipes.AnyAsync()) await AddRecipes(db);
        if (!development) return;
        await Account(db,passwords,config["Demo:AdminEmail"],config["Demo:AdminPassword"],"Демо администратор","Admin");
        var demo=await Account(db,passwords,config["Demo:UserEmail"],config["Demo:UserPassword"],"Алина Демо","User");
        if (demo is null || await db.Profiles.AnyAsync(x=>x.UserId==demo.Id)) return;
        var date=DateOnly.FromDateTime(DateTime.UtcNow);
        db.Profiles.Add(new Profile {UserId=demo.Id,CurrentWeight=75.8,TargetWeight=72,Goal="lose"});
        var product=await db.Products.FirstAsync(x=>x.Name=="Куриная грудка готовая");
        var breakfast=await db.Products.FirstAsync(x=>x.Name=="Овсяные хлопья сухие");
        var recipes=await db.Recipes.OrderBy(x=>x.Id).Take(3).ToListAsync();
        for (var i=0;i<7;i++)
        {
            var day=date.AddDays(i-6);
            db.Weights.Add(new WeightLog {UserId=demo.Id,Date=day,Weight=new[]{76.6,76.5,76.7,76.1,76.3,75.9,75.8}[i]});
            db.Water.Add(new WaterLog {UserId=demo.Id,Date=day,AmountMl=950+i*50});
            db.Diary.AddRange(Views.Entry(demo.Id,day,0,breakfast,65),Views.Entry(demo.Id,day,1,product,150));
            if (i%2==0) db.Activity.Add(new ActivityLog {UserId=demo.Id,Date=day,ActivityType="Ходьба",Duration=30,Intensity="normal",CaloriesBurned=125,Steps=3200});
        }
        foreach (var offset in new[]{0,-4,-9})
        {
            var day=date.AddDays(offset);
            db.MealPlans.Add(new MealPlan {UserId=demo.Id,StartDate=day,Days=1,Items=recipes.Select(r=>new MealPlanItem{RecipeId=r.Id,Date=day,MealType=r.MealType}).ToList()});
        }
        await db.SaveChangesAsync();
    }

    private static async Task<User?> Account(BalanceDb db,IPasswordHasher<User> passwords,string? email,string? password,string name,string role)
    {
        if (string.IsNullOrWhiteSpace(email) || password is not {Length:>=10 and <=128}) return null;
        email=email.Trim().ToLowerInvariant();
        var account=await db.Users.SingleOrDefaultAsync(x=>x.Email==email);
        if (account is not null) return account.IsDemo ? account : null;
        account=new User{Email=email,FullName=name,Role=role,IsDemo=true};
        account.PasswordHash=passwords.HashPassword(account,password);
        db.Users.Add(account);
        await db.SaveChangesAsync();
        return account;
    }

    private static async Task AddRecipes(BalanceDb db)
    {
        var products=await db.Products.Where(x=>x.OwnerId==null).ToDictionaryAsync(x=>x.Name);
        void Add(string name,int meal,int time,string steps,params (string Product,double Gram)[] ingredients)
        {
            db.Recipes.Add(new Recipe {Name=name,MealType=meal,CookingTime=time,
                Description="Порция рассчитана по ингредиентам. Пищевая ценность и стоимость ориентировочные.",
                Instructions=steps,ImageUrl=name=="Боул с лососем и киноа"?"/hero-bowl.png":"",
                Ingredients=ingredients.Select(i=>new RecipeIngredient {Product=products[i.Product],Grams=i.Gram}).ToList()});
        }
        foreach(var fruit in new[]{"Банан","Яблоко","Груша","Черника","Клубника","Персик"})
        {
            Add("Овсянка · "+fruit,0,12,"1. Отварите хлопья в воде до мягкости.\n2. Нарежьте фрукт и добавьте к каше.\n3. Посыпьте тыквенными семечками.",("Овсяные хлопья сухие",80),(fruit,110),("Тыквенные семечки",24));
            Add("Творог · "+fruit,3,5,"1. Вымойте фрукт и нарежьте.\n2. Смешайте с творогом и добавьте семечки.",("Творог 5%",180),(fruit,100),("Тыквенные семечки",15));
            Add("Фруктовая чашка · "+fruit,3,5,"1. Подготовьте свежий фрукт.\n2. Добавьте финики и тыквенные семечки.",(fruit,160),("Тыквенные семечки",25),("Финики",35));
        }
        Add("Яйца на тосте с авокадо",0,15,"1. Подсушите хлеб.\n2. Доведите яйца до готовности.\n3. Выложите на тосты с авокадо.",("Яйцо куриное",120),("Хлеб цельнозерновой",85),("Авокадо",95));
        Add("Киноа с бананом и семечками",0,13,"1. Прогрейте готовую киноа.\n2. Нарежьте банан.\n3. Добавьте финики и семечки.",("Киноа варёная",220),("Банан",140),("Финики",40),("Тыквенные семечки",30));
        Add("Боул с лососем и киноа",1,20,"1. Прогрейте киноа и готовый лосось.\n2. Вымойте и нарежьте овощи.\n3. Соберите боул с авокадо и добавьте кунжут.",("Киноа варёная",130),("Лосось готовый",100),("Авокадо",55),("Редис",30),("Руккола",20),("Томаты",65),("Огурцы",40),("Кунжут",6));
        foreach(var main in new[]{"Куриная грудка готовая","Индейка запечённая","Треска готовая","Тофу плотный","Нут варёный","Чечевица варёная","Фасоль красная варёная"})
        {
            Add(main+" · рис и овощи",1,18,"1. Прогрейте рис и основной ингредиент.\n2. Нарежьте овощи.\n3. Подавайте с оливковым маслом.",(main,150),("Рис варёный",190),("Огурцы",100),("Оливковое масло",12));
            Add(main+" · гречка и брокколи",2,22,"1. Прогрейте гречку.\n2. Отварите брокколи до готовности.\n3. Соедините с основным ингредиентом, добавьте масло.",(main,165),("Гречка варёная",200),("Брокколи",120),("Оливковое масло",14));
        }
        await db.SaveChangesAsync();
    }
}

