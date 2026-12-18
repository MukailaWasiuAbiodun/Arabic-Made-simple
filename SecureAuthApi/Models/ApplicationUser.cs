using Microsoft.AspNetCore.Identity;

namespace SecureAuthApi.Models;

public class ApplicationUser : IdentityUser
{
    public string FullName { get; set; } = string.Empty;

    public DateTime CreatedAtUtc { get; set; } =
        DateTime.UtcNow;

    // Set once a Paystack payment is confirmed. Null = sample video only.
    public DateTime? FullAccessGrantedAtUtc { get; set; }
}
