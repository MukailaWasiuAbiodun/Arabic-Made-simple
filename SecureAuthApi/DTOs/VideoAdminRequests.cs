using System.ComponentModel.DataAnnotations;

namespace SecureAuthApi.DTOs;

// Step 1 of an upload: the admin's browser says what it is about to upload.
public class VideoUploadLinksRequest
{
    // e.g. "video/mp4"
    [Required]
    public string VideoContentType { get; set; } = string.Empty;

    // e.g. "image/jpeg". Leave empty for no thumbnail.
    public string? ThumbnailContentType { get; set; }
}

// Step 3 of an upload (after the files are in S3): save the lesson details.
public class VideoCreateRequest
{
    [Required]
    [StringLength(150, MinimumLength = 2)]
    public string Title { get; set; } = string.Empty;

    [StringLength(1000)]
    public string? Description { get; set; }

    [Required]
    public string Section { get; set; } = string.Empty;

    [Required]
    public string VideoKey { get; set; } = string.Empty;

    public string? ThumbnailKey { get; set; }

    public bool IsSample { get; set; }

    public bool IsPublished { get; set; } = true;

    [Range(0, 10000)]
    public int SortOrder { get; set; }
}

// Editing a lesson's details (the files stay the same).
public class VideoUpdateRequest
{
    [Required]
    [StringLength(150, MinimumLength = 2)]
    public string Title { get; set; } = string.Empty;

    [StringLength(1000)]
    public string? Description { get; set; }

    [Required]
    public string Section { get; set; } = string.Empty;

    public bool IsSample { get; set; }

    public bool IsPublished { get; set; } = true;

    [Range(0, 10000)]
    public int SortOrder { get; set; }
}
