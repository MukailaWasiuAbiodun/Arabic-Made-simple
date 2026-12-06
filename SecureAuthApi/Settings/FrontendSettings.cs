using System.ComponentModel.DataAnnotations;

namespace SecureAuthApi.Settings;

public class FrontendSettings
{
    public const string SectionName = "Frontend";

    // The frontend page that shows the "choose a new password" form.
    // The link is built from this config value, never from the request's
    // Host header, so an attacker cannot make the email point elsewhere.
    [Required]
    [Url]
    public string ResetPasswordUrl { get; set; } = string.Empty;
}
