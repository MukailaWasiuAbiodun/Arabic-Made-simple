using System.Net.Http.Headers;
using System.Security.Claims;
using Amazon;
using Amazon.Runtime;
using Amazon.S3;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using SecureAuthApi.Data;
using SecureAuthApi.Models;
using SecureAuthApi.Paystack;
using SecureAuthApi.Services;
using SecureAuthApi.Settings;

var builder = WebApplication.CreateBuilder(args);

// ==========================================
// 1. DATABASE CONNECTION
// ==========================================

var connectionString =
    builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException(
        "DefaultConnection is missing."
    );

builder.Services.AddDbContext<ApplicationDbContext>(options =>
    options.UseSqlServer(connectionString)
);

// ==========================================
// 2. ASP.NET CORE IDENTITY
// ==========================================

builder.Services
    .AddIdentity<ApplicationUser, IdentityRole>(options =>
    {
        options.User.RequireUniqueEmail = true;

        options.Password.RequiredLength = 12;
        options.Password.RequireDigit = true;
        options.Password.RequireUppercase = true;
        options.Password.RequireLowercase = true;
        options.Password.RequireNonAlphanumeric = true;

        options.Lockout.MaxFailedAccessAttempts = 5;
        options.Lockout.DefaultLockoutTimeSpan =
            TimeSpan.FromMinutes(15);
    })
    .AddEntityFrameworkStores<ApplicationDbContext>()
    .AddDefaultTokenProviders();

// Password reset links expire after 30 minutes.
// (Applies to all default Identity tokens, e.g. email confirmation.)
builder.Services.Configure<DataProtectionTokenProviderOptions>(options =>
{
    options.TokenLifespan = TimeSpan.FromMinutes(30);
});

// ==========================================
// 2b. EMAIL + FRONTEND SETTINGS (FORGOT PASSWORD)
// ==========================================

builder.Services
    .AddOptions<MailServerSettings>()
    .Bind(builder.Configuration.GetSection(MailServerSettings.SectionName))
    .ValidateDataAnnotations()
    .ValidateOnStart();

builder.Services
    .AddOptions<FrontendSettings>()
    .Bind(builder.Configuration.GetSection(FrontendSettings.SectionName))
    .ValidateDataAnnotations()
    .ValidateOnStart();

builder.Services.AddScoped<IMailSender, MailKitMailSender>();

// ==========================================
// 2d. PAYSTACK (ONE-TIME LIFETIME ACCESS)
// ==========================================
// Secret key comes from user secrets locally:
//   dotnet user-secrets set "Paystack:SecretKey" "sk_test_..."
// and from the environment variable Paystack__SecretKey on a server.

builder.Services
    .AddOptions<PaystackOptions>()
    .Bind(builder.Configuration.GetSection(PaystackOptions.SectionName))
    .ValidateDataAnnotations()
    .ValidateOnStart();

builder.Services.AddHttpClient<PaystackClient>((sp, http) =>
{
    var paystack = sp.GetRequiredService<IOptions<PaystackOptions>>().Value;

    http.BaseAddress = new Uri(paystack.BaseUrl.TrimEnd('/') + "/");
    http.DefaultRequestHeaders.Authorization =
        new AuthenticationHeaderValue("Bearer", paystack.SecretKey);
    http.Timeout = TimeSpan.FromSeconds(30);
});

builder.Services.AddScoped<PaymentService>();

// ==========================================
// 2e. LESSON VIDEOS (PRIVATE AMAZON S3 BUCKET)
// ==========================================
// Access keys come from user secrets locally:
//   dotnet user-secrets set "VideoStorage:AccessKeyId" "AKIA..."
//   dotnet user-secrets set "VideoStorage:SecretAccessKey" "..."
// and from VideoStorage__AccessKeyId / VideoStorage__SecretAccessKey on a server.

builder.Services
    .AddOptions<VideoStorageOptions>()
    .Bind(builder.Configuration.GetSection(VideoStorageOptions.SectionName))
    .ValidateDataAnnotations()
    .ValidateOnStart();

builder.Services
    .AddOptions<AdminOptions>()
    .Bind(builder.Configuration.GetSection(AdminOptions.SectionName));

builder.Services.AddSingleton<IAmazonS3>(sp =>
{
    var storage = sp.GetRequiredService<IOptions<VideoStorageOptions>>().Value;
    var credentials = new BasicAWSCredentials(storage.AccessKeyId, storage.SecretAccessKey);

    // Amazon S3 itself: just the region.
    if (string.IsNullOrWhiteSpace(storage.ServiceUrl))
    {
        return new AmazonS3Client(credentials, RegionEndpoint.GetBySystemName(storage.Region));
    }

    // Any other S3-compatible provider (Cloudflare R2, Backblaze B2, ...).
    // (AWSSDK v4 always signs with Signature Version 4, which R2 and B2 need.)
    return new AmazonS3Client(credentials, new AmazonS3Config
    {
        ServiceURL = storage.ServiceUrl,
        AuthenticationRegion = storage.Region,
        ForcePathStyle = true,
        // Newer SDKs add extra checksum headers by default that some providers reject.
        RequestChecksumCalculation = RequestChecksumCalculation.WHEN_REQUIRED,
        ResponseChecksumValidation = ResponseChecksumValidation.WHEN_REQUIRED
    });
});

builder.Services.AddScoped<VideoStorageService>();

// ==========================================
// 2f. SIGN IN WITH GOOGLE / APPLE
// ==========================================
// Client IDs (public, not secret) come from "ExternalAuth" in appsettings.json.

builder.Services
    .AddOptions<ExternalAuthOptions>()
    .Bind(builder.Configuration.GetSection(ExternalAuthOptions.SectionName));

builder.Services.AddSingleton<ExternalTokenValidator>();

// ==========================================
// 2g. ACTIVITY TRACKING (PROFILE PAGE)
// ==========================================

builder.Services.AddScoped<ActivityService>();

// ==========================================
// 2c. RATE LIMITING (FORGOT / RESET PASSWORD)
// ==========================================
// 5 requests per IP every 15 minutes, to stop email flooding
// and token guessing.

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

    options.AddPolicy("password-reset", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: httpContext.Connection.RemoteIpAddress?.ToString()
                ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 5,
                Window = TimeSpan.FromMinutes(15),
                QueueLimit = 0
            }));

    // Google / Apple sign-in: 20 per IP every 15 minutes.
    options.AddPolicy("external-login", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: httpContext.Connection.RemoteIpAddress?.ToString()
                ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 20,
                Window = TimeSpan.FromMinutes(15),
                QueueLimit = 0
            }));
});

// ==========================================
// 3. AUTHENTICATION COOKIE CONFIGURATION
// ==========================================

builder.Services.ConfigureApplicationCookie(options =>
{
    options.Cookie.Name = "__Host-SecureAuth";
    options.Cookie.HttpOnly = true;
    options.Cookie.SecurePolicy = CookieSecurePolicy.Always;
    options.Cookie.SameSite = SameSiteMode.None;
    options.Cookie.Path = "/";

    options.ExpireTimeSpan = TimeSpan.FromHours(1);
    options.SlidingExpiration = true;

    options.Events.OnRedirectToLogin = context =>
    {
        context.Response.StatusCode =
            StatusCodes.Status401Unauthorized;

        return Task.CompletedTask;
    };

    options.Events.OnRedirectToAccessDenied = context =>
    {
        context.Response.StatusCode =
            StatusCodes.Status403Forbidden;

        return Task.CompletedTask;
    };

    // Every successful sign-in (password, register, Google, Apple) passes here:
    // record it for the user's profile page.
    options.Events.OnSignedIn = async context =>
    {
        var userId = context.Principal?.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrEmpty(userId)) return;

        var activity = context.HttpContext.RequestServices.GetRequiredService<ActivityService>();
        await activity.RecordLoginAsync(userId);
    };
});

// ==========================================
// 4. ANTIFORGERY / CSRF CONFIGURATION
// ==========================================

builder.Services.AddAntiforgery(options =>
{
    options.HeaderName = "X-CSRF-TOKEN";

    options.Cookie.Name = "__Host-SecureAuth-Antiforgery";
    options.Cookie.HttpOnly = true;
    options.Cookie.SecurePolicy = CookieSecurePolicy.Always;
    options.Cookie.SameSite = SameSiteMode.None;
    options.Cookie.Path = "/";
});

// ==========================================
// 5. CORS CONFIGURATION
// ==========================================
// cross Site Resource sharing (CORS) is a security feature implemented by browsers to restrict web pages from making requests to a different domain than the one that served the web page. In this case, we are allowing requests from our React frontend running on http://localhost:5173.
builder.Services.AddCors(options =>
{
    options.AddPolicy("ReactFrontend", policy =>
    {
        policy
            .WithOrigins("http://localhost:5173")
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials();
    });
});

// ==========================================
// 6. AUTHORIZATION AND CONTROLLERS
// ==========================================

builder.Services.AddAuthorization();
builder.Services.AddControllers();

// ==========================================
// 7. BUILD APPLICATION
// ==========================================

var app = builder.Build();

// Give the "Admin" role to the emails listed under "Admin:Emails".
await AdminRoleSeeder.SeedAsync(app.Services);

// ==========================================
// 8. MIDDLEWARE PIPELINE
// ==========================================

app.UseHttpsRedirection();

app.UseCors("ReactFrontend");

app.UseRateLimiter();

app.UseAuthentication();

app.UseAuthorization();

// Map controller endpoints ONLY.
// Authentication endpoints are now handled
// exclusively by AuthController.cs.

app.MapControllers();

app.Run();
