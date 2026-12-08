using System.IdentityModel.Tokens.Jwt;
using System.Net.Mail;
using System.Security.Claims;
using Balance.Algorithms;
using Balance.Data;
using Balance.Models;
using Balance.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Npgsql;

namespace Balance.Controllers;

public static class Accounts
{
    public record Registration(string FullName, string Email, string Password);
    public record Credentials(string Email, string Password);

    public static void MapAuth(this RouteGroupBuilder api)
    {
        var auth = api.MapGroup("/auth");
        auth.MapPost("/register", async (Registration input, BalanceDb db, IPasswordHasher<User> passwords, SigningCredentials signing) =>
        {
            var email = NormalizeEmail(input.Email);
            if (email is null || input.FullName?.Trim() is not { Length: >= 2 and <= 90 } name || input.Password is not { Length: >= 10 and <= 128 })
                return Views.Invalid("Укажите имя, e-mail и пароль длиной от 10 до 128 символов.");
            var user = new User { FullName=name, Email=email };
            user.PasswordHash = passwords.HashPassword(user,input.Password);
            db.Users.Add(user);
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateException error) when (error.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
            { return Results.Conflict(new { detail="Аккаунт с таким адресом уже существует." }); }
            return Results.Ok(Session(user,signing));
        }).RequireRateLimiting("auth");
        auth.MapPost("/login", async (Credentials input, BalanceDb db, IPasswordHasher<User> passwords, SigningCredentials signing) =>
        {
            if (NormalizeEmail(input.Email) is not { } email || input.Password is not { Length: >= 1 and <= 128 }) return Results.Unauthorized();
            var user = await db.Users.SingleOrDefaultAsync(x => x.Email == email);
            if (user is null || user.Blocked || passwords.VerifyHashedPassword(user,user.PasswordHash,input.Password) == PasswordVerificationResult.Failed)
                return Results.Unauthorized();
            return Results.Ok(Session(user,signing));
        }).RequireRateLimiting("auth");
        auth.MapGet("/me", async (ClaimsPrincipal user, BalanceDb db) => Results.Ok(Views.User((await db.Users.FindAsync(user.UserId()))!))).RequireAuthorization();
        auth.MapDelete("/me", async (ClaimsPrincipal user, [Microsoft.AspNetCore.Mvc.FromBody] Credentials input, BalanceDb db, IPasswordHasher<User> passwords) =>
        {
            var account = (await db.Users.FindAsync(user.UserId()))!;
            if (input.Password is not { Length: >= 1 and <= 128 } || passwords.VerifyHashedPassword(account,account.PasswordHash,input.Password) == PasswordVerificationResult.Failed)
                return Views.Invalid("Введите действующий пароль.");
            if (account.Role == "Admin" && await db.Users.CountAsync(x => x.Role=="Admin" && !x.Blocked) < 2)
                return Views.Invalid("Сначала назначьте другого активного администратора.");
            db.Users.Remove(account);
            await db.SaveChangesAsync();
            return Results.NoContent();
        }).RequireAuthorization();
        api.MapPost("/calculators", (Profile input) => Nutrition.Valid(input) ? Results.Ok(Nutrition.Calculate(input)) : Views.Invalid("Проверьте введённые параметры."));
        api.MapGet("/profile", async (ClaimsPrincipal user, BalanceDb db) =>
        {
            var profile = await db.Profiles.SingleOrDefaultAsync(x => x.UserId == user.UserId());
            return Results.Ok(new { profile, targets = profile is null ? null : Nutrition.Calculate(profile) });
        }).RequireAuthorization();
        api.MapPut("/profile", async (ClaimsPrincipal user, Profile input, BalanceDb db) =>
        {
            if (!Nutrition.Valid(input)) return Views.Invalid("Проверьте введённые параметры анкеты.");
            var existing = await db.Profiles.SingleOrDefaultAsync(x => x.UserId == user.UserId());
            input.User = null;
            input.UserId = user.UserId();
            input.Id = existing?.Id ?? 0;
            if (existing is null) db.Profiles.Add(input);
            else db.Entry(existing).CurrentValues.SetValues(input);
            await db.SaveChangesAsync();
            return Results.Ok(new { profile=input, targets=Nutrition.Calculate(input) });
        }).RequireAuthorization();
    }

    private static string? NormalizeEmail(string? input) =>
        input?.Trim() is { Length: <= 254 } email && MailAddress.TryCreate(email,out var address) && address.Address == email ? email.ToLowerInvariant() : null;

    private static object Session(User user, SigningCredentials signing)
    {
        var claims = new[] { new Claim(ClaimTypes.NameIdentifier,user.Id.ToString()), new Claim(ClaimTypes.Role,user.Role) };
        var jwt = new JwtSecurityToken("Balance","Balance.Web",claims,expires:DateTime.UtcNow.AddHours(8),signingCredentials:signing);
        return new { token=new JwtSecurityTokenHandler().WriteToken(jwt), user=Views.User(user) };
    }
}

