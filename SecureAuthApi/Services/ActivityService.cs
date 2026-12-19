using Microsoft.EntityFrameworkCore;
using SecureAuthApi.Data;
using SecureAuthApi.Models;

namespace SecureAuthApi.Services;

// Records what users do, for their profile page: sign-ins and lessons watched.
// Failures are logged and ignored, so tracking can never block a sign-in or a video.
public class ActivityService(ApplicationDbContext db, ILogger<ActivityService> logger)
{
    public async Task RecordLoginAsync(string userId, CancellationToken ct = default)
    {
        try
        {
            var now = DateTime.UtcNow;

            await db.Users
                .Where(u => u.Id == userId)
                .ExecuteUpdateAsync(s => s
                    .SetProperty(u => u.PreviousLoginAtUtc, u => u.LastLoginAtUtc)
                    .SetProperty(u => u.LastLoginAtUtc, now)
                    .SetProperty(u => u.LoginCount, u => u.LoginCount + 1), ct);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Could not record sign-in for {UserId}", userId);
        }
    }

    public async Task RecordViewAsync(string userId, Guid videoId, CancellationToken ct = default)
    {
        try
        {
            if (await BumpExistingAsync(userId, videoId, ct)) return;

            db.VideoViews.Add(new VideoView
            {
                UserId = userId,
                VideoId = videoId,
                FirstWatchedAtUtc = DateTime.UtcNow,
                LastWatchedAtUtc = DateTime.UtcNow,
                WatchCount = 1
            });

            try
            {
                await db.SaveChangesAsync(ct);
            }
            catch (DbUpdateException)
            {
                // The same lesson was opened twice at once: the other request
                // created the row, so just count this view on it.
                db.ChangeTracker.Clear();
                await BumpExistingAsync(userId, videoId, ct);
            }
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Could not record view of {VideoId} for {UserId}", videoId, userId);
        }
    }

    private async Task<bool> BumpExistingAsync(string userId, Guid videoId, CancellationToken ct)
    {
        var now = DateTime.UtcNow;

        int updated = await db.VideoViews
            .Where(v => v.UserId == userId && v.VideoId == videoId)
            .ExecuteUpdateAsync(s => s
                .SetProperty(v => v.LastWatchedAtUtc, now)
                .SetProperty(v => v.WatchCount, v => v.WatchCount + 1), ct);

        return updated > 0;
    }
}
