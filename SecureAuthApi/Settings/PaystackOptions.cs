using System.ComponentModel.DataAnnotations;

namespace SecureAuthApi.Settings;

public class PaystackOptions
{
    public const string SectionName = "Paystack";

    // sk_test_... or sk_live_...
    // Never put this in appsettings.json. Locally:
    //   dotnet user-secrets set "Paystack:SecretKey" "sk_test_..."
    // On the server: environment variable Paystack__SecretKey
    [Required]
    public string SecretKey { get; set; } = string.Empty;

    [Required]
    [Url]
    public string BaseUrl { get; set; } = "https://api.paystack.co/";

    // The React page Paystack sends the customer back to after paying.
    [Required]
    [Url]
    public string CallbackUrl { get; set; } = "http://localhost:5173/payment/callback";

    // One-time price for lifetime access to every video.
    // The amount always comes from here, never from the browser.
    [Range(typeof(decimal), "100", "10000000")]
    public decimal PriceNaira { get; set; } = 5000m;

    [Required]
    public string ProductName { get; set; } = "Arabic Made Simple - Full Access";

    // Paystack works in kobo (N1 = 100 kobo).
    public long AmountKobo =>
        (long)Math.Round(PriceNaira * 100m, MidpointRounding.AwayFromZero);
}
