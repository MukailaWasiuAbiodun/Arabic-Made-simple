using System.ComponentModel.DataAnnotations;

namespace SecureAuthApi.DTOs;

// Sent by the React app after Google or Apple signs the user in.
public class ExternalLoginRequest
{
    // "google" or "apple"
    [Required]
    public string Provider { get; set; } = string.Empty;

    // The ID token (a signed JWT) Google/Apple gave the browser.
    [Required]
    [StringLength(8000)]
    public string IdToken { get; set; } = string.Empty;

    // Apple only shares the user's name with the browser, and only on the
    // very first sign-in, so the app passes it along here.
    [StringLength(100)]
    public string? FullName { get; set; }
}
