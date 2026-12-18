using Amazon.S3;
using Amazon.S3.Model;
using Microsoft.Extensions.Options;
using SecureAuthApi.Settings;

namespace SecureAuthApi.Services;

// Talks to the private S3 bucket. The browser never gets AWS keys:
// it only gets short-lived signed links made here.
public class VideoStorageService(
    IAmazonS3 s3,
    IOptions<VideoStorageOptions> options,
    ILogger<VideoStorageService> logger)
{
    private readonly VideoStorageOptions _options = options.Value;

    public static readonly IReadOnlyDictionary<string, string> VideoTypes =
        new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            ["video/mp4"] = ".mp4",
            ["video/webm"] = ".webm"
        };

    public static readonly IReadOnlyDictionary<string, string> ImageTypes =
        new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            ["image/jpeg"] = ".jpg",
            ["image/png"] = ".png",
            ["image/webp"] = ".webp"
        };

    // A link the <video> player can stream from. Expires after PlayUrlMinutes.
    public string GetPlayUrl(string key) =>
        Presign(key, HttpVerb.GET, _options.PlayUrlMinutes, contentType: null);

    // Thumbnail link (same expiry as videos; the page re-asks on every load).
    public string? GetThumbnailUrl(string? key) =>
        string.IsNullOrEmpty(key)
            ? null
            : Presign(key, HttpVerb.GET, _options.PlayUrlMinutes, contentType: null);

    // A link the admin's browser uploads one file to with HTTP PUT.
    // The browser must send exactly this Content-Type.
    public string GetUploadUrl(string key, string contentType) =>
        Presign(key, HttpVerb.PUT, _options.UploadUrlMinutes, contentType);

    public async Task<bool> ExistsAsync(string key, CancellationToken ct)
    {
        try
        {
            await s3.GetObjectMetadataAsync(_options.BucketName, key, ct);
            return true;
        }
        catch (AmazonS3Exception ex) when (ex.StatusCode == System.Net.HttpStatusCode.NotFound)
        {
            return false;
        }
    }

    public async Task DeleteAsync(string? key, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(key)) return;

        try
        {
            await s3.DeleteObjectAsync(_options.BucketName, key, ct);
        }
        catch (AmazonS3Exception ex)
        {
            // The database row is already gone; a leftover file only costs storage.
            logger.LogWarning(ex, "Could not delete S3 object {Key}", key);
        }
    }

    private string Presign(string key, HttpVerb verb, int minutes, string? contentType)
    {
        var request = new GetPreSignedUrlRequest
        {
            BucketName = _options.BucketName,
            Key = key,
            Verb = verb,
            Expires = DateTime.UtcNow.AddMinutes(minutes)
        };

        if (contentType != null)
        {
            request.ContentType = contentType;
        }

        return s3.GetPreSignedURL(request);
    }
}
