namespace SecureAuthApi.Models;

// The home page rows. "New videos" is not stored: it is built automatically
// from the most recently added videos in every section.
public static class VideoSections
{
    public const string Grammar = "Grammar";
    public const string Vocabulary = "Vocabulary";
    public const string Semantics = "Semantics";

    public static readonly string[] All = [Grammar, Vocabulary, Semantics];

    public static bool IsValid(string? section) =>
        section != null && All.Contains(section);
}

// One lesson video stored in S3.
public class Video
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }

    // Grammar / Vocabulary / Semantics
    public string Section { get; set; } = VideoSections.Grammar;

    // S3 object keys, e.g. "videos/3f2a....mp4" and "thumbnails/3f2a....jpg"
    public string VideoKey { get; set; } = string.Empty;
    public string? ThumbnailKey { get; set; }

    // The one free sample played by the hero "Play Video" button.
    public bool IsSample { get; set; }

    // Unpublished videos are only visible on the Admin page.
    public bool IsPublished { get; set; } = true;

    // Lower numbers show first inside a row.
    public int SortOrder { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}
