using System.Security.Claims;
using Balance.Algorithms;
using Balance.Data;
using Balance.Models;
using Balance.Services;
using Microsoft.EntityFrameworkCore;

namespace Balance.Controllers;

public static class Tracking
{
    public record FoodInput(DateOnly Date, int MealType, int ProductId, double QuantityGrams);
    public record CopyInput(DateOnly From, DateOnly To, int MealType);
    public record Portion(double QuantityGrams);
    public record ActivityInput(DateOnly Date, string ActivityType, int Duration, string Intensity, int Steps);
    public record ReminderInput(string Kind, TimeOnly Time, bool Enabled);
    static readonly Dictionary<string,double> Met = new() { ["Ходьба"]=3.5,["Бег"]=8,["Велосипед"]=6.8,["Плавание"]=6,["Тренажерный зал"]=5,["Футбол"]=7,["Домашняя тренировка"]=4.5,["Йога"]=2.5,["Другое"]=3 };
    static readonly (string Kind,string Text,string Time)[] ReminderTypes = [
        ("breakfast","Время завтрака","08:30"),("lunch","Время обеда","13:00"),("dinner","Время ужина","19:00"),
        ("water","Пауза для воды","11:00"),("activity","Время для движения","17:00"),("weight","Хотите обновить вес?","09:00"),
        ("plan","План питания готов","00:00"),("goal","Цель достигнута","00:00")];

    public static void MapTracking(this RouteGroupBuilder api)
    {
        var track=api.MapGroup("").RequireAuthorization();
        track.MapGet("/diary", async (DateOnly date, ClaimsPrincipal user, BalanceDb db) =>
            (await db.Diary.Where(x => x.UserId==user.UserId() && x.Date==date).OrderBy(x=>x.Id).ToListAsync()).Select(Views.Diary));
        track.MapPost("/diary/items", async (FoodInput input, ClaimsPrincipal user, BalanceDb db) =>
        {
            if (!ValidDate(input.Date) || input.QuantityGrams is < 1 or > 3000 || input.MealType is < 0 or > 3) return Views.Invalid("Проверьте дату, приём пищи и порцию.");
            var uid=user.UserId();
            var product=await Catalog.Visible(db,uid).FirstOrDefaultAsync(x=>x.Id==input.ProductId);
            if (product is null) return Results.NotFound();
            var item=Views.Entry(uid,input.Date,input.MealType,product,input.QuantityGrams);
            db.Diary.Add(item);
            await db.SaveChangesAsync();
            return Results.Ok(Views.Diary(item));
        });
        track.MapPut("/diary/items/{id:int}", async (int id, Portion input, ClaimsPrincipal user, BalanceDb db) =>
        {
            if (input.QuantityGrams is < 1 or > 3000) return Views.Invalid("Укажите порцию от 1 до 3000 г.");
            var item=await db.Diary.FirstOrDefaultAsync(x=>x.Id==id && x.UserId==user.UserId());
            if (item is null) return Results.NotFound();
            var ratio=input.QuantityGrams/item.QuantityGrams;
            item.QuantityGrams=input.QuantityGrams;
            item.Calories*=ratio; item.Protein*=ratio; item.Fat*=ratio; item.Carbohydrates*=ratio; item.Fiber*=ratio;
            await db.SaveChangesAsync();
            return Results.Ok(Views.Diary(item));
        });
        track.MapDelete("/diary/items/{id:int}", (int id,ClaimsPrincipal user,BalanceDb db)=>Remove(db.Diary,id,user,db));
        track.MapPost("/diary/copy", async (CopyInput input, ClaimsPrincipal user, BalanceDb db) =>
        {
            if (!ValidDate(input.From) || !ValidDate(input.To) || input.From == input.To || input.MealType is < 0 or > 3) return Views.Invalid("Выберите другую дату.");
            var entries=await db.Diary.AsNoTracking().Where(x=>x.UserId==user.UserId() && x.Date==input.From && x.MealType==input.MealType).ToListAsync();
            if (entries.Count==0) return Results.NotFound(new {detail="На исходную дату записей нет."});
            foreach (var item in entries) { item.Id=0; item.Date=input.To; }
            db.Diary.AddRange(entries);
            await db.SaveChangesAsync();
            return Results.Ok(new { count=entries.Count });
        });

        track.MapGet("/water", async (ClaimsPrincipal user, BalanceDb db)=>await db.Water.Where(x=>x.UserId==user.UserId()).OrderByDescending(x=>x.Date).ThenByDescending(x=>x.Id).Take(300).ToListAsync());
        track.MapPost("/water", async (WaterLog input, ClaimsPrincipal user, BalanceDb db)=>
        {
            if (!ValidDate(input.Date) || input.AmountMl is < 1 or > 3000) return Views.Invalid("Укажите объём от 1 до 3000 мл.");
            var entry=new WaterLog {UserId=user.UserId(),Date=input.Date,AmountMl=input.AmountMl};
            db.Water.Add(entry);
            await db.SaveChangesAsync();
            return Results.Ok(entry);
        });
        track.MapDelete("/water/{id:int}", (int id,ClaimsPrincipal user,BalanceDb db)=>Remove(db.Water,id,user,db));

        track.MapGet("/weight", async (ClaimsPrincipal user, BalanceDb db)=>await db.Weights.Where(x=>x.UserId==user.UserId()).OrderByDescending(x=>x.Date).Take(366).ToListAsync());
        track.MapPost("/weight", async (WeightLog input, ClaimsPrincipal user, BalanceDb db)=>
        {
            if (!ValidDate(input.Date) || input.Weight is < 30 or > 350) return Views.Invalid("Проверьте дату и вес от 30 до 350 кг.");
            var uid=user.UserId();
            await db.Database.ExecuteSqlInterpolatedAsync($"""
                INSERT INTO "Weights" ("UserId", "Date", "Weight") VALUES ({uid},{input.Date},{input.Weight})
                ON CONFLICT ("UserId","Date") DO UPDATE SET "Weight" = EXCLUDED."Weight"
                """);
            var profile=await db.Profiles.FirstOrDefaultAsync(x=>x.UserId==uid);
            var latest=await db.Weights.Where(x=>x.UserId==uid).OrderByDescending(x=>x.Date).FirstAsync();
            if (profile is not null)
            {
                var before=profile.CurrentWeight;
                profile.CurrentWeight=latest.Weight;
                if (before != latest.Weight && (before-profile.TargetWeight)*(latest.Weight-profile.TargetWeight) <= 0)
                    await Event(db,uid,"goal",latest.Date,"Достигнута цель по весу.");
                await db.SaveChangesAsync();
            }
            return Results.Ok(latest);
        });

        track.MapGet("/activity/types", () => Met.Keys);
        track.MapGet("/activity", async (ClaimsPrincipal user, BalanceDb db)=>await db.Activity.Where(x=>x.UserId==user.UserId()).OrderByDescending(x=>x.Date).ThenByDescending(x=>x.Id).Take(300).ToListAsync());
        track.MapPost("/activity", async (ActivityInput input, ClaimsPrincipal user, BalanceDb db)=>
        {
            if (!ValidDate(input.Date) || input.ActivityType is null || !Met.TryGetValue(input.ActivityType,out var met) ||
                input.Duration is < 1 or > 600 || input.Steps is < 0 or > 100000 || input.Intensity is not ("low" or "normal" or "high"))
                return Views.Invalid("Проверьте тип, продолжительность, интенсивность и шаги.");
            var uid=user.UserId();
            var profile=await db.Profiles.FirstOrDefaultAsync(x=>x.UserId==uid);
            if (profile is null) return Views.Invalid("Заполните анкету для расчёта энергозатрат.");
            var intensity=input.Intensity switch { "low"=>.8, "high"=>1.2, _=>1 };
            var entry=new ActivityLog { UserId=uid, Date=input.Date, ActivityType=input.ActivityType, Duration=input.Duration, Intensity=input.Intensity,
                Steps=input.Steps, CaloriesBurned=(int)Math.Round(met*intensity*3.5*profile.CurrentWeight/200*input.Duration) };
            db.Activity.Add(entry);
            await db.SaveChangesAsync();
            return Results.Ok(entry);
        });
        track.MapDelete("/activity/{id:int}", (int id,ClaimsPrincipal user,BalanceDb db)=>Remove(db.Activity,id,user,db));
        track.MapGet("/statistics", Statistics);

        track.MapGet("/reminders", async (ClaimsPrincipal user,BalanceDb db) =>
        {
            var values=await db.Reminders.Where(x=>x.UserId==user.UserId()).ToDictionaryAsync(x=>x.Kind);
            return ReminderTypes.Select(x=>new {x.Kind,x.Text,time=values.TryGetValue(x.Kind,out var row) ? row.Time.ToString("HH:mm") : x.Time,enabled=row?.Enabled ?? false});
        });
        track.MapPut("/reminders", async (ReminderInput input, ClaimsPrincipal user, BalanceDb db) =>
        {
            if (!ReminderTypes.Any(x=>x.Kind==input.Kind)) return Views.Invalid("Неизвестный тип напоминания.");
            var uid=user.UserId();
            await db.Database.ExecuteSqlInterpolatedAsync($"""
                INSERT INTO "Reminders" ("UserId","Kind","Time","Enabled") VALUES ({uid},{input.Kind},{input.Time},{input.Enabled})
                ON CONFLICT ("UserId","Kind") DO UPDATE SET "Time"=EXCLUDED."Time", "Enabled"=EXCLUDED."Enabled"
                """);
            return Results.NoContent();
        });
        track.MapGet("/notifications", async (DateOnly date, TimeOnly time, ClaimsPrincipal user,BalanceDb db) =>
        {
            if (!ValidDate(date)) return Views.Invalid("Некорректная дата.");
            var uid=user.UserId();
            var due=await db.Reminders.Where(x=>x.UserId==uid && x.Enabled && x.Time<=time && x.Kind!="goal" && x.Kind!="plan").ToListAsync();
            foreach (var reminder in due) await InsertNotice(db,uid,reminder.Kind,date,"Напоминание Balance",ReminderTypes.First(x=>x.Kind==reminder.Kind).Text);
            return Results.Ok(await db.Notices.Where(x=>x.UserId==uid).OrderByDescending(x=>x.Date).ThenByDescending(x=>x.Id).Take(40).ToListAsync());
        });
        track.MapPut("/notifications/{id:int}", async (int id, ClaimsPrincipal user,BalanceDb db) =>
        {
            var count=await db.Notices.Where(x=>x.Id==id && x.UserId==user.UserId()).ExecuteUpdateAsync(x=>x.SetProperty(n=>n.IsRead,true));
            return count>0 ? Results.NoContent() : Results.NotFound();
        });
    }

    private static async Task<IResult> Statistics(DateOnly date, int? days, ClaimsPrincipal user, BalanceDb db)
    {
        if (!ValidDate(date) || days is < 0 or > 92) return Views.Invalid("Укажите период до 92 дней или 0 для всей истории.");
        var uid=user.UserId();
        var period=days ?? 7;
        var start=date.AddDays(1-period);
        if (period==0)
        {
            var dates=db.Weights.Where(x=>x.UserId==uid).Select(x=>x.Date)
                .Union(db.Diary.Where(x=>x.UserId==uid).Select(x=>x.Date))
                .Union(db.Water.Where(x=>x.UserId==uid).Select(x=>x.Date))
                .Union(db.Activity.Where(x=>x.UserId==uid).Select(x=>x.Date));
            start=await dates.Where(x=>x<=date).MinAsync(x=>(DateOnly?)x) ?? date;
            period=date.DayNumber-start.DayNumber+1;
        }
        var profile=await db.Profiles.AsNoTracking().FirstOrDefaultAsync(x=>x.UserId==uid);
        var allWeights=db.Weights.AsNoTracking().Where(x=>x.UserId==uid && x.Date<=date);
        var initial=await allWeights.OrderBy(x=>x.Date).Select(x=>(double?)x.Weight).FirstOrDefaultAsync();
        var weights=await allWeights.Where(x=>x.Date>=start).ToListAsync();
        var weekStart=date.AddDays(-13);
        var from=start<weekStart?start:weekStart;
        var meals=await db.Diary.AsNoTracking().Where(x=>x.UserId==uid && x.Date>=from && x.Date<=date).ToListAsync();
        var water=await db.Water.AsNoTracking().Where(x=>x.UserId==uid && x.Date>=from && x.Date<=date).ToListAsync();
        var activity=await db.Activity.AsNoTracking().Where(x=>x.UserId==uid && x.Date>=from && x.Date<=date).ToListAsync();
        var weightByDay=weights.ToDictionary(x=>x.Date,x=>x.Weight);
        var mealsByDay=meals.ToLookup(x=>x.Date);
        var waterByDay=water.ToLookup(x=>x.Date);
        var activityByDay=activity.ToLookup(x=>x.Date);
        var series=Enumerable.Range(0,period).Select(offset=>start.AddDays(offset)).Select(day=>new { date=day,
            weight=weightByDay.TryGetValue(day,out var weight) ? (double?)weight : null, water=waterByDay[day].Sum(x=>x.AmountMl),
            activity=activityByDay[day].Sum(x=>x.Duration), nutrients=Nutrients.Sum(mealsByDay[day].Select(x=>new Nutrients(x.Calories,x.Protein,x.Fat,x.Carbohydrates))) });
        var weeks=Enumerable.Range(0,2).Select(i =>
        {
            var first=weekStart.AddDays(i*7);
            var last=first.AddDays(6);
            return new {date=first,calories=meals.Where(x=>x.Date>=first && x.Date<=last).Sum(x=>x.Calories)/7,
                water=water.Where(x=>x.Date>=first && x.Date<=last).Sum(x=>x.AmountMl)/7d,
                activity=activity.Where(x=>x.Date>=first && x.Date<=last).Sum(x=>x.Duration),
                steps=activity.Where(x=>x.Date>=first && x.Date<=last).Sum(x=>x.Steps)};
        });
        return Results.Ok(new { profile, targets=profile is null ? null : Nutrition.Calculate(profile), initialWeight=initial,
            series, weeks, meals=mealsByDay[date].Select(Views.Diary), waterToday=waterByDay[date].Sum(x=>x.AmountMl) });
    }

    public static bool ValidDate(DateOnly date) => date >= new DateOnly(2000,1,1) && date <= DateOnly.FromDateTime(DateTime.UtcNow).AddDays(370);
    private static async Task<IResult> Remove<T>(DbSet<T> set, int id, ClaimsPrincipal user, BalanceDb db) where T : Owned
    {
        var entry=await set.FirstOrDefaultAsync(x=>x.Id==id && x.UserId==user.UserId());
        if (entry is null) return Results.NotFound();
        set.Remove(entry);
        await db.SaveChangesAsync();
        return Results.NoContent();
    }
    public static async Task Event(BalanceDb db,int uid,string kind,DateOnly date,string message)
    {
        if (await db.Reminders.AnyAsync(x=>x.UserId==uid && x.Kind==kind && x.Enabled)) await InsertNotice(db,uid,kind,date,"Balance",message);
    }
    private static Task<int> InsertNotice(BalanceDb db,int uid,string kind,DateOnly date,string title,string text) =>
        db.Database.ExecuteSqlInterpolatedAsync($"""
            INSERT INTO "Notices" ("UserId","Kind","Date","Title","Message","IsRead") VALUES ({uid},{kind},{date},{title},{text},FALSE)
            ON CONFLICT ("UserId","Kind","Date") DO NOTHING
            """);
}

