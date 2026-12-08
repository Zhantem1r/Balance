using System.Security.Claims;
using System.Text;
using System.Threading.RateLimiting;
using Balance.Controllers;
using Balance.Data;
using Balance.Models;
using Balance.Seed;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);
var connection = DatabaseConnection.Resolve(builder.Configuration, builder.Environment.IsDevelopment());
if (int.TryParse(builder.Configuration["PORT"], out var port) && port is > 0 and <= 65535)
    builder.WebHost.UseUrls($"http://0.0.0.0:{port}");
var secret = builder.Configuration["Jwt:Key"];
if (string.IsNullOrWhiteSpace(secret))
    secret = builder.Environment.IsDevelopment() ? Convert.ToHexString(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32)) :
        throw new InvalidOperationException("Set Jwt__Key.");
if (Encoding.UTF8.GetByteCount(secret) < 32) throw new InvalidOperationException("Jwt__Key must contain at least 32 bytes.");
builder.Services.AddSingleton(new SigningCredentials(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret)),SecurityAlgorithms.HmacSha256));
builder.Services.AddDbContext<BalanceDb>(options => options.UseNpgsql(connection));
builder.Services.AddScoped<IPasswordHasher<User>, PasswordHasher<User>>();
builder.Services.AddHttpClient("gemini",client => client.Timeout = TimeSpan.FromSeconds(18));
builder.Services.AddHttpClient("food",client => { client.Timeout = TimeSpan.FromSeconds(8); client.DefaultRequestHeaders.UserAgent.ParseAdd("Balance/1.0 (local nutrition tracker)"); });
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(options =>
{
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true, ValidIssuer = "Balance", ValidateAudience = true, ValidAudience = "Balance.Web",
        ValidateIssuerSigningKey = true, IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret)),
        ValidateLifetime = true, ClockSkew = TimeSpan.FromSeconds(30)
    };
    options.Events = new JwtBearerEvents
    {
        OnTokenValidated = async context =>
        {
            var database = context.HttpContext.RequestServices.GetRequiredService<BalanceDb>();
            var principal = context.Principal!;
            if (!int.TryParse(principal.FindFirstValue(ClaimTypes.NameIdentifier), out var uid) ||
                !await database.Users.AnyAsync(x => x.Id == uid && !x.Blocked && x.Role == principal.FindFirstValue(ClaimTypes.Role)))
                context.Fail("Account unavailable or role changed.");
        }
    };
});
builder.Services.AddAuthorization(options => options.AddPolicy("Admin", policy => policy.RequireRole("Admin")));
var origins = (builder.Configuration["Cors:Origins"] ?? "http://localhost:5173").Split(',',StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries);
builder.Services.AddCors(options => options.AddDefaultPolicy(policy => policy.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod()));
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = 429;
    options.AddPolicy("auth", context => RateLimitPartition.GetFixedWindowLimiter(context.Connection.RemoteIpAddress?.ToString() ?? "local",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 12, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));
    options.AddPolicy("ai", context => RateLimitPartition.GetSlidingWindowLimiter(context.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "anon",
        _ => new SlidingWindowRateLimiterOptions { PermitLimit = 12, Window = TimeSpan.FromMinutes(1), SegmentsPerWindow = 3, QueueLimit = 0 }));
});
builder.Services.AddProblemDetails();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.AddSecurityDefinition("Bearer", new Microsoft.OpenApi.Models.OpenApiSecurityScheme {
        Type=Microsoft.OpenApi.Models.SecuritySchemeType.Http, Scheme="bearer", BearerFormat="JWT"
    });
    options.AddSecurityRequirement(new Microsoft.OpenApi.Models.OpenApiSecurityRequirement {
        [new Microsoft.OpenApi.Models.OpenApiSecurityScheme { Reference=new Microsoft.OpenApi.Models.OpenApiReference { Type=Microsoft.OpenApi.Models.ReferenceType.SecurityScheme, Id="Bearer" } }]=Array.Empty<string>()
    });
});

var app = builder.Build();
app.UseExceptionHandler();
var servesFrontend = app.Environment.WebRootPath is { } webRoot && File.Exists(Path.Combine(webRoot, "index.html"));
if (servesFrontend)
{
    app.UseDefaultFiles();
    app.UseStaticFiles();
}
app.UseCors();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();
if (app.Environment.IsDevelopment()) { app.UseSwagger(); app.UseSwaggerUI(); }
var api = app.MapGroup("/api");
api.MapGet("/health", () => Results.Ok(new { status="ok" }));
api.MapAuth();
api.MapCatalog();
api.MapTracking();
api.MapPlans();
api.MapAssistant();
api.MapAdmin();
if (servesFrontend)
{
    app.MapFallback("/api/{**path}", context =>
    {
        context.Response.StatusCode = StatusCodes.Status404NotFound;
        return Task.CompletedTask;
    });
    app.MapFallbackToFile("index.html");
}
var initialization = app.Configuration.GetValue("Database:Initialize",true);
if (initialization)
{
    await using var scope = app.Services.CreateAsyncScope();
    var db = scope.ServiceProvider.GetRequiredService<BalanceDb>();
    await db.Database.MigrateAsync();
    await SeedData.Apply(db,scope.ServiceProvider.GetRequiredService<IPasswordHasher<User>>(),app.Configuration,app.Environment.IsDevelopment());
}
await app.RunAsync();

