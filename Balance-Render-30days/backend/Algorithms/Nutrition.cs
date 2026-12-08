using Balance.Models;

namespace Balance.Algorithms;

public record Targets(double Bmr, double Tdee, double Bmi, double Calories, double Protein, double Fat, double Carbohydrates, int Water, bool Personalized);
public static class Nutrition
{
    public static readonly double[] ActivityLevels = [1.2, 1.375, 1.55, 1.725, 1.9];
    public static readonly string[] Goals = ["lose","maintain","gain","muscle","habits","balanced"];
    public static readonly string[] Preferences = ["any","vegetarian","vegan"];
    public static bool Valid(Profile p) =>
        p.Age is >= 13 and <= 110 && p.Gender is "male" or "female" && p.Height is >= 100 and <= 250 &&
        p.CurrentWeight is >= 30 and <= 350 && p.TargetWeight is >= 30 and <= 350 &&
        ActivityLevels.Contains(p.ActivityLevel) && Goals.Contains(p.Goal) && Preferences.Contains(p.FoodPreferences) &&
        p.Budget is >= 0 and <= 100000 && p.Meals is >= 2 and <= 4 && (p.WaterGoal == 0 || p.WaterGoal is >= 500 and <= 5000) &&
        p.WeeklyActivityGoal is >= 0 and <= 4200 &&
        p.Allergies is { Length: <= 400 } && p.Intolerances is { Length: <= 400 };

    public static Targets Calculate(Profile p)
    {
        if (p.Age < 18 || p.ProtectedContext) return new(0,0,0,0,0,0,0,p.WaterGoal,false);
        var bmr = 10 * p.CurrentWeight + 6.25 * p.Height - 5 * p.Age + (p.Gender == "male" ? 5 : -161);
        var tdee = bmr * p.ActivityLevel;
        var bmi = p.CurrentWeight / Math.Pow(p.Height / 100, 2);
        var adjustment = p.Goal switch { "lose" when bmi >= 18.5 => -Math.Min(tdee * .10,350), "gain" or "muscle" => 250, _ => 0 };
        var calories = Math.Round(Math.Max(Math.Max(bmr,p.Gender == "male" ? 1500 : 1200), tdee + adjustment));
        var proteinShare = p.Goal is "muscle" or "lose" ? .25 : .20;
        return new(Math.Round(bmr), Math.Round(tdee), Math.Round(bmi,1), calories,
            Math.Round(calories * proteinShare / 4), Math.Round(calories * .30 / 9),
            Math.Round(calories * (.70 - proteinShare) / 4), p.WaterGoal > 0 ? p.WaterGoal : (int)Math.Clamp(Math.Round(p.CurrentWeight * 30 / 50) * 50, 1000, 3500), true);
    }

    public static bool Suitable(Product product, Profile profile)
    {
        var restrictions = (profile.Allergies + "," + profile.Intolerances).Split([',',';','\n'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        var allergens = product.Allergens.ToLowerInvariant();
        var name = product.Name.ToLowerInvariant();
        if (restrictions.Length > 0 && allergens.Split(',').Contains("unknown")) return false;
        return (profile.FoodPreferences == "any" || product.Diet == "vegan" || profile.FoodPreferences == "vegetarian" && product.Diet == "vegetarian") &&
            !restrictions.Any(value => MatchesRestriction(value.ToLowerInvariant().Replace('ё','е'),allergens,name.Replace('ё','е')));
    }

    private static bool MatchesRestriction(string value, string allergens, string name)
    {
        if (name.Contains(value) || allergens.Contains(value)) return true;
        var tag = value switch
        {
            var s when s.Contains("молоч") || s.Contains("молоко") || s.Contains("лактоз") || s.Contains("dairy") || s.Contains("milk") => "milk",
            var s when s.Contains("яй") || s.Contains("egg") => "egg",
            var s when s.Contains("орех") || s.Contains("миндал") || s.Contains("арахис") || s.Contains("nut") => "nuts",
            var s when s.Contains("рыб") || s.Contains("лосос") || s.Contains("fish") => "fish",
            var s when s.Contains("глютен") || s.Contains("пшениц") || s.Contains("gluten") || s.Contains("wheat") => "gluten",
            var s when s.Contains("соев") || s.Contains("соя") || s.Contains("soy") => "soy",
            var s when s.Contains("кунжут") || s.Contains("sesame") => "sesame",
            _ => value
        };
        return allergens.Split(',').Any(entry => entry.Trim() == tag);
    }

    public static int SearchDistance(string query, string name)
    {
        query = query.Trim().ToLowerInvariant().Replace('ё','е');
        name = name.ToLowerInvariant().Replace('ё','е');
        if (name.Contains(query)) return 0;
        if (query.Length < 3) return int.MaxValue;
        return name.Split(' ', '-').Select(word => Distance(query,word)).DefaultIfEmpty(int.MaxValue).Min();
    }

    private static int Distance(string query, string word)
    {
        var previous = Enumerable.Range(0, word.Length + 1).ToArray();
        for (var i = 1; i <= query.Length; i++)
        {
            var next = new int[word.Length + 1];
            next[0] = i;
            for (var j = 1; j <= word.Length; j++)
                next[j] = Math.Min(Math.Min(next[j-1]+1,previous[j]+1),previous[j-1]+(query[i-1] == word[j-1] ? 0 : 1));
            previous = next;
        }
        return previous[^1];
    }
}

