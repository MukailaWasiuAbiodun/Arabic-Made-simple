using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SecureAuthApi.Data;
using SecureAuthApi.DTOs;
using SecureAuthApi.Models;
using SecureAuthApi.Services;
using SecureAuthApi.Settings;

namespace SecureAuthApi.Controllers;

// Admin-only: upload, edit and delete lesson videos.
//
// Upload flow (big files never pass through this API):
//   1. POST /api/admin/videos/upload-links  -> signed S3 upload links
//   2. the browser PUTs the video (and thumbnail) straight to S3
//   3. POST /api/admin/videos               -> saves the lesson in the database
[ApiController]
[Route("api/admin/videos")]
[Authorize(Roles = AdminOptions.RoleName)]
public class AdminVideosController : ControllerBase
{
    private readonly ApplicationDbContext _db;
    private readonly VideoStorageService _storage;
    private readonly IAntiforgery _antiforgery;

    public AdminVideosController(
        ApplicationDbContext db,
        VideoStorageService storage,
        IAntiforgery antiforgery)
    {
        _db = db;
        _storage = storage;
        _antiforgery = antiforgery;
    }

    // ==========================================
    // 1. LIST ALL VIDEOS (INCLUDING UNPUBLISHED)
    // GET: /api/admin/videos
    // ==========================================

    [HttpGet]
    public async Task<IActionResult> List(CancellationToken ct)
    {
        var videos = await _db.Videos
            .AsNoTracking()
            .OrderBy(v => v.Section)
            .ThenBy(v => v.SortOrder)
            .ThenByDescending(v => v.CreatedAtUtc)
            .ToListAsync(ct);

        return Ok(videos.Select(v => new
        {
            id = v.Id,
            title = v.Title,
            description = v.Description,
            section = v.Section,
            isSample = v.IsSample,
            isPublished = v.IsPublished,
            sortOrder = v.SortOrder,
            createdAtUtc = v.CreatedAtUtc,
            thumbnailUrl = _storage.GetThumbnailUrl(v.ThumbnailKey)
        }));
    }

    // ==========================================
    // 2. GET SIGNED UPLOAD LINKS
    // POST: /api/admin/videos/upload-links
    // ==========================================

    [HttpPost("upload-links")]
    public async Task<IActionResult> GetUploadLinks([FromBody] VideoUploadLinksRequest request)
    {
        if (!await ValidateCsrfToken()) return InvalidCsrf();

        if (!VideoStorageService.VideoTypes.TryGetValue(request.VideoContentType, out var videoExt))
        {
            return BadRequest(new { title = "Video must be an MP4 or WebM file." });
        }

        string? thumbnailExt = null;
        if (!string.IsNullOrEmpty(request.ThumbnailContentType)
            && !VideoStorageService.ImageTypes.TryGetValue(request.ThumbnailContentType, out thumbnailExt))
        {
            return BadRequest(new { title = "Thumbnail must be a JPG, PNG or WebP image." });
        }

        // The server chooses the file names, so nothing can be overwritten.
        string id = Guid.NewGuid().ToString("N");
        string videoKey = $"videos/{id}{videoExt}";
        string? thumbnailKey = thumbnailExt == null ? null : $"thumbnails/{id}{thumbnailExt}";

        return Ok(new
        {
            videoKey,
            videoUploadUrl = _storage.GetUploadUrl(videoKey, request.VideoContentType),
            thumbnailKey,
            thumbnailUploadUrl = thumbnailKey == null
                ? null
                : _storage.GetUploadUrl(thumbnailKey, request.ThumbnailContentType!)
        });
    }

    // ==========================================
    // 3. SAVE A NEW LESSON (AFTER THE UPLOAD)
    // POST: /api/admin/videos
    // ==========================================

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] VideoCreateRequest request, CancellationToken ct)
    {
        if (!await ValidateCsrfToken()) return InvalidCsrf();

        if (!VideoSections.IsValid(request.Section))
        {
            return BadRequest(new { title = "Choose Grammar, Vocabulary or Semantics." });
        }

        // Only keys made by step 2 are accepted.
        if (!request.VideoKey.StartsWith("videos/", StringComparison.Ordinal)
            || (request.ThumbnailKey != null
                && !request.ThumbnailKey.StartsWith("thumbnails/", StringComparison.Ordinal)))
        {
            return BadRequest(new { title = "Invalid file reference." });
        }

        if (!await _storage.ExistsAsync(request.VideoKey, ct))
        {
            return BadRequest(new { title = "The video file was not found in storage. Upload it again." });
        }

        if (request.ThumbnailKey != null && !await _storage.ExistsAsync(request.ThumbnailKey, ct))
        {
            return BadRequest(new { title = "The thumbnail was not found in storage. Upload it again." });
        }

        if (request.IsSample)
        {
            await ClearSampleAsync(exceptId: null, ct);
        }

        var video = new Video
        {
            Title = request.Title.Trim(),
            Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim(),
            Section = request.Section,
            VideoKey = request.VideoKey,
            ThumbnailKey = request.ThumbnailKey,
            IsSample = request.IsSample,
            IsPublished = request.IsPublished,
            SortOrder = request.SortOrder,
            CreatedAtUtc = DateTime.UtcNow
        };

        _db.Videos.Add(video);
        await _db.SaveChangesAsync(ct);

        return Ok(new { id = video.Id, title = "Lesson saved." });
    }

    // ==========================================
    // 4. EDIT A LESSON'S DETAILS
    // PUT: /api/admin/videos/{id}
    // ==========================================

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] VideoUpdateRequest request, CancellationToken ct)
    {
        if (!await ValidateCsrfToken()) return InvalidCsrf();

        if (!VideoSections.IsValid(request.Section))
        {
            return BadRequest(new { title = "Choose Grammar, Vocabulary or Semantics." });
        }

        var video = await _db.Videos.SingleOrDefaultAsync(v => v.Id == id, ct);
        if (video == null) return NotFound(new { title = "Video not found." });

        if (request.IsSample && !video.IsSample)
        {
            await ClearSampleAsync(exceptId: video.Id, ct);
        }

        video.Title = request.Title.Trim();
        video.Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim();
        video.Section = request.Section;
        video.IsSample = request.IsSample;
        video.IsPublished = request.IsPublished;
        video.SortOrder = request.SortOrder;

        await _db.SaveChangesAsync(ct);

        return Ok(new { title = "Lesson updated." });
    }

    // ==========================================
    // 5. DELETE A LESSON (AND ITS FILES)
    // DELETE: /api/admin/videos/{id}
    // ==========================================

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        if (!await ValidateCsrfToken()) return InvalidCsrf();

        var video = await _db.Videos.SingleOrDefaultAsync(v => v.Id == id, ct);
        if (video == null) return NotFound(new { title = "Video not found." });

        _db.Videos.Remove(video);
        await _db.SaveChangesAsync(ct);

        await _storage.DeleteAsync(video.VideoKey, ct);
        await _storage.DeleteAsync(video.ThumbnailKey, ct);

        return NoContent();
    }

    // Only one free sample at a time.
    private async Task ClearSampleAsync(Guid? exceptId, CancellationToken ct)
    {
        await _db.Videos
            .Where(v => v.IsSample && (exceptId == null || v.Id != exceptId))
            .ExecuteUpdateAsync(s => s.SetProperty(v => v.IsSample, false), ct);
    }

    private BadRequestObjectResult InvalidCsrf() =>
        BadRequest(new { title = "Invalid security token. Refresh and try again." });

    private async Task<bool> ValidateCsrfToken()
    {
        try
        {
            await _antiforgery.ValidateRequestAsync(HttpContext);
            return true;
        }
        catch (AntiforgeryValidationException)
        {
            return false;
        }
    }
}
