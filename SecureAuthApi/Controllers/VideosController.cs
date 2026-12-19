using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SecureAuthApi.Data;
using SecureAuthApi.Models;
using SecureAuthApi.Services;

namespace SecureAuthApi.Controllers;

// What signed-in learners see. Locked videos are listed (so the rows look full)
// but never get a playable link until the user has paid.
[ApiController]
[Route("api/videos")]
[Authorize]
public class VideosController : ControllerBase
{
    private const int NewVideosCount = 12;

    private readonly ApplicationDbContext _db;
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly VideoStorageService _storage;
    private readonly ActivityService _activity;

    public VideosController(
        ApplicationDbContext db,
        UserManager<ApplicationUser> userManager,
        VideoStorageService storage,
        ActivityService activity)
    {
        _db = db;
        _userManager = userManager;
        _storage = storage;
        _activity = activity;
    }

    // ==========================================
    // 1. HOME PAGE CATALOG
    // GET: /api/videos
    // ==========================================

    [HttpGet]
    public async Task<IActionResult> GetCatalog(CancellationToken ct)
    {
        var user = await _userManager.GetUserAsync(User);
        if (user == null) return Unauthorized();

        bool hasFullAccess = user.FullAccessGrantedAtUtc != null;

        var videos = await _db.Videos
            .AsNoTracking()
            .Where(v => v.IsPublished)
            .OrderBy(v => v.SortOrder)
            .ThenByDescending(v => v.CreatedAtUtc)
            .ToListAsync(ct);

        object ToCard(Video v) => new
        {
            id = v.Id,
            title = v.Title,
            description = v.Description,
            section = v.Section,
            thumbnailUrl = _storage.GetThumbnailUrl(v.ThumbnailKey),
            isSample = v.IsSample,
            locked = !v.IsSample && !hasFullAccess,
            createdAtUtc = v.CreatedAtUtc
        };

        var sample = videos.FirstOrDefault(v => v.IsSample);

        var sections = VideoSections.All
            .Select(name => new
            {
                name,
                videos = videos.Where(v => v.Section == name).Select(ToCard).ToList()
            })
            .ToList<object>();

        // "New videos": the latest additions from every section.
        sections.Add(new
        {
            name = "New videos",
            videos = videos
                .OrderByDescending(v => v.CreatedAtUtc)
                .Take(NewVideosCount)
                .Select(ToCard)
                .ToList()
        });

        return Ok(new
        {
            hasFullAccess,
            sample = sample == null ? null : ToCard(sample),
            sections
        });
    }

    // ==========================================
    // 2. PLAY ONE VIDEO (SIGNED LINK)
    // GET: /api/videos/{id}/play
    // ==========================================

    [HttpGet("{id:guid}/play")]
    public async Task<IActionResult> Play(Guid id, CancellationToken ct)
    {
        var user = await _userManager.GetUserAsync(User);
        if (user == null) return Unauthorized();

        var video = await _db.Videos
            .AsNoTracking()
            .SingleOrDefaultAsync(v => v.Id == id && v.IsPublished, ct);

        if (video == null)
        {
            return NotFound(new { title = "Video not found." });
        }

        bool hasFullAccess = user.FullAccessGrantedAtUtc != null;

        // The server decides, not the browser: no payment, no link.
        if (!video.IsSample && !hasFullAccess)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new
            {
                title = "Unlock all videos to watch this lesson."
            });
        }

        // Watch history for the profile page.
        await _activity.RecordViewAsync(user.Id, video.Id, ct);

        return Ok(new
        {
            id = video.Id,
            title = video.Title,
            description = video.Description,
            section = video.Section,
            createdAtUtc = video.CreatedAtUtc,
            url = _storage.GetPlayUrl(video.VideoKey)
        });
    }
}
