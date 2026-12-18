using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;
using SecureAuthApi.Settings;

namespace SecureAuthApi.Services;

// What we learned from a verified Google/Apple ID token.
public record ExternalIdentity(
    string Provider,       // "Google" or "Apple"
    string ProviderUserId, // the token's "sub": stable per user and per app
    string? Email,
    bool EmailVerified,
    string? Name);

// Checks that an ID token really came from Google or Apple, was issued for
// THIS app (audience = our client ID), and hasn't expired. The signing keys are
// downloaded from Google/Apple and cached automatically.
public class ExternalTokenValidator
{
    private static readonly string[] GoogleIssuers =
        ["https://accounts.google.com", "accounts.google.com"];

    private static readonly string[] AppleIssuers = ["https://appleid.apple.com"];

    private readonly ExternalAuthOptions _options;
    private readonly JsonWebTokenHandler _handler = new();

    private readonly ConfigurationManager<OpenIdConnectConfiguration> _googleConfig =
        new("https://accounts.google.com/.well-known/openid-configuration",
            new OpenIdConnectConfigurationRetriever(),
            new HttpDocumentRetriever());

    private readonly ConfigurationManager<OpenIdConnectConfiguration> _appleConfig =
        new("https://appleid.apple.com/.well-known/openid-configuration",
            new OpenIdConnectConfigurationRetriever(),
            new HttpDocumentRetriever());

    public ExternalTokenValidator(IOptions<ExternalAuthOptions> options)
    {
        _options = options.Value;
    }

    public bool IsEnabled(string provider) => provider switch
    {
        "google" => !string.IsNullOrWhiteSpace(_options.GoogleClientId),
        "apple" => !string.IsNullOrWhiteSpace(_options.AppleClientId),
        _ => false
    };

    // Returns null when the token is not valid for this app.
    public async Task<ExternalIdentity?> ValidateAsync(
        string provider, string idToken, CancellationToken ct)
    {
        bool isGoogle = provider == "google";

        string? audience = isGoogle ? _options.GoogleClientId : _options.AppleClientId;
        if (string.IsNullOrWhiteSpace(audience)) return null;

        var configManager = isGoogle ? _googleConfig : _appleConfig;
        var config = await configManager.GetConfigurationAsync(ct);

        var parameters = new TokenValidationParameters
        {
            ValidIssuers = isGoogle ? GoogleIssuers : AppleIssuers,
            ValidAudience = audience,
            IssuerSigningKeys = config.SigningKeys,
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ClockSkew = TimeSpan.FromMinutes(2)
        };

        var result = await _handler.ValidateTokenAsync(idToken, parameters);

        if (!result.IsValid)
        {
            // Google/Apple may have rotated their keys: refresh once and retry.
            configManager.RequestRefresh();
            config = await configManager.GetConfigurationAsync(ct);
            parameters.IssuerSigningKeys = config.SigningKeys;
            result = await _handler.ValidateTokenAsync(idToken, parameters);

            if (!result.IsValid) return null;
        }

        string? Claim(string type) =>
            result.Claims.TryGetValue(type, out var value) ? value?.ToString() : null;

        string? sub = Claim("sub");
        if (string.IsNullOrEmpty(sub)) return null;

        // Google sends true/false; Apple sends "true"/"false" as text.
        bool emailVerified = string.Equals(Claim("email_verified"), "true",
            StringComparison.OrdinalIgnoreCase);

        return new ExternalIdentity(
            Provider: isGoogle ? "Google" : "Apple",
            ProviderUserId: sub,
            Email: Claim("email"),
            EmailVerified: emailVerified,
            Name: Claim("name"));
    }
}
