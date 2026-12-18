namespace SecureAuthApi.Settings;

// Client IDs for "Continue with Google" and "Sign in with Apple".
// These are public identifiers (they also appear in the browser), not secrets.
// Leave one empty to switch that provider off.
public class ExternalAuthOptions
{
    public const string SectionName = "ExternalAuth";

    // Google Cloud Console -> APIs & Services -> Credentials -> OAuth client ID (Web application)
    // e.g. "1234567890-abc123.apps.googleusercontent.com"
    public string? GoogleClientId { get; set; }

    // Apple Developer -> Identifiers -> Services ID, e.g. "com.pynastech.ams.web"
    public string? AppleClientId { get; set; }
}
