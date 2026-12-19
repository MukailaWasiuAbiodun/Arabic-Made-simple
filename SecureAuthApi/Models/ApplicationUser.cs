using Microsoft.AspNetCore.Identity;

namespace SecureAuthApi.Models;

public class ApplicationUser : IdentityUser
{
    public string FullName { get; set; } = string.Empty;

    public DateTime CreatedAtUtc { get; set; } =
        DateTime.UtcNow;

    // Set once a Paystack payment is confirmed. Null = sample video only.
    public DateTime? FullAccessGrantedAtUtc { get; set; }

    // Updated on every sign-in (password, Google or Apple).
    public DateTime? LastLoginAtUtc { get; set; }

    // The sign-in before the current one, so the profile can show
    // "last signed in" without just showing "now".
    public DateTime? PreviousLoginAtUtc { get; set; }

    public int LoginCount { get; set; }
}
