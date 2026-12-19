using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SecureAuthApi.Data;
using SecureAuthApi.Models;
using SecureAuthApi.Services;
using SecureAuthApi.Settings;

namespace SecureAuthApi.Controllers;

// The signed-in user's own profile: account details, access, sign-ins,
// payments and watch history. Users can only ever see their own data.
[ApiController]
[Route("api/profile")]
[Authorize]
public class ProfileController : ControllerBase
{
    private readonly ApplicationDbContext _db;
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly VideoStorageService _storage;

    public ProfileController(
        ApplicationDbContext db,
        UserManager<ApplicationUser> userManager,
        VideoStorageService storage)
    {
        _db = db;
        _userManager = userManager;
        _storage = storage;
    }

    // ==========================================
    // MY PROFILE
    // GET: /api/profile
    // ==========================================

    [HttpGet]
    public async Task<IActionResult> Get(CancellationToken ct)
    {
        var user = await _userManager.GetUserAsync(User);
        if (user == null) return Unauthorized();

        // ----- How they sign in -----
        var logins = await _userManager.GetLoginsAsync(user);
        var signInMethods = new List<string>();
        if (!string.IsNullOrEmpty(user.PasswordHash)) signInMethods.Add("Email & password");
        signInMethods.AddRange(logins.Select(l => l.LoginProvider).Distinct());

        // ----- Payments (newest first) -----
        var paymentRows = await _db.Payments
            .AsNoTracking()
            .Where(p => p.UserId == user.Id)
            .OrderByDescending(p => p.CreatedAtUtc)
            .ToListAsync(ct);

        var payments = paymentRows.Select(p => new
        {
            reference = p.Reference,
            status = p.Status.ToString(),
            amountNaira = p.AmountKobo / 100m,
            currency = p.Currency,
            createdAtUtc = p.CreatedAtUtc,
            paidAtUtc = p.PaidAtUtc,
            channel = p.Channel
        });

        // ----- Watch history (most recent first) -----
        var watched = await (
            from view in _db.VideoViews.AsNoTracking()
            join video in _db.Videos.AsNoTracking() on view.VideoId equals video.Id
            where view.UserId == user.Id
            orderby view.LastWatchedAtUtc descending
            select new
            {
                video.Id,
                video.Title,
                video.Section,
                video.ThumbnailKey,
                video.IsPublished,
                view.FirstWatchedAtUtc,
                view.LastWatchedAtUtc,
                view.WatchCount
            })
            .ToListAsync(ct);

        int publishedLessons = await _db.Videos.CountAsync(v => v.IsPublished, ct);

        var bySection = VideoSections.All
            .Select(section => new
            {
                section,
                watched = watched.Count(w => w.Section == section && w.IsPublished)
            })
            .ToList();

        return Ok(new
        {
            account = new
            {
                id = user.Id,
                fullName = user.FullName,
                email = user.Email,
                emailConfirmed = user.EmailConfirmed,
                memberSinceUtc = user.CreatedAtUtc,
                isAdmin = await _userManager.IsInRoleAsync(user, AdminOptions.RoleName),
                signInMethods
            },
            access = new
            {
                hasFullAccess = user.FullAccessGrantedAtUtc != null,
                fullAccessSinceUtc = user.FullAccessGrantedAtUtc
            },
            activity = new
            {
                lastLoginAtUtc = user.LastLoginAtUtc,
                previousLoginAtUtc = user.PreviousLoginAtUtc,
                loginCount = user.LoginCount
            },
            payments,
            watching = new
            {
                lessonsWatched = watched.Count(w => w.IsPublished),
                totalViews = watched.Sum(w => w.WatchCount),
                publishedLessons,
                bySection,
                history = watched.Select(w => new
                {
                    videoId = w.Id,
                    title = w.Title,
                    section = w.Section,
                    thumbnailUrl = _storage.GetThumbnailUrl(w.ThumbnailKey),
                    isAvailable = w.IsPublished,
                    firstWatchedAtUtc = w.FirstWatchedAtUtc,
                    lastWatchedAtUtc = w.LastWatchedAtUtc,
                    watchCount = w.WatchCount
                })
            }
        });
    }
}
