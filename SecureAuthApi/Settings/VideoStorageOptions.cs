using System.ComponentModel.DataAnnotations;

namespace SecureAuthApi.Settings;

// Where the lesson videos and thumbnails live: a PRIVATE bucket on any
// S3-compatible storage (Cloudflare R2, Backblaze B2, Amazon S3, ...).
// Nothing in the bucket is public: the API hands out short-lived signed links,
// and only to users who are allowed to watch.
public class VideoStorageOptions
{
    public const string SectionName = "VideoStorage";

    // e.g. "ams-lesson-videos"
    [Required]
    public string BucketName { get; set; } = string.Empty;

    // The storage provider's S3 endpoint. Leave empty for Amazon S3.
    //   Cloudflare R2: https://<ACCOUNT_ID>.r2.cloudflarestorage.com
    //   Backblaze B2:  https://s3.<region>.backblazeb2.com  (e.g. s3.eu-central-003.backblazeb2.com)
    public string? ServiceUrl { get; set; }

    // Cloudflare R2: "auto".  Backblaze B2: the region in its endpoint (e.g. "eu-central-003").
    // Amazon S3: the bucket's region (e.g. "eu-west-2").
    [Required]
    public string Region { get; set; } = "auto";

    // The provider's access key pair (R2 "API token", B2 "application key",
    // or an AWS IAM user). Never put these in appsettings.json:
    //   dotnet user-secrets set "VideoStorage:AccessKeyId" "AKIA..."
    //   dotnet user-secrets set "VideoStorage:SecretAccessKey" "..."
    [Required]
    public string AccessKeyId { get; set; } = string.Empty;

    [Required]
    public string SecretAccessKey { get; set; } = string.Empty;

    // How long a "watch" link works. Long enough for one lesson.
    [Range(5, 720)]
    public int PlayUrlMinutes { get; set; } = 180;

    // How long the admin has to upload a file after asking for an upload link.
    [Range(5, 720)]
    public int UploadUrlMinutes { get; set; } = 60;
}

// Who can open the Admin page. Their accounts get the "Admin" role at startup.
public class AdminOptions
{
    public const string SectionName = "Admin";
    public const string RoleName = "Admin";

    public string[] Emails { get; set; } = [];
}
