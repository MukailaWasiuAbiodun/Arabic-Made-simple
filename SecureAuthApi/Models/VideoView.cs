namespace SecureAuthApi.Models;

// One row per user per lesson they've opened, for the profile's watch history.
public class VideoView
{
    public long Id { get; set; }

    public string UserId { get; set; } = string.Empty;
    public Guid VideoId { get; set; }

    public DateTime FirstWatchedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime LastWatchedAtUtc { get; set; } = DateTime.UtcNow;

    // How many times the lesson was opened.
    public int WatchCount { get; set; } = 1;
}
