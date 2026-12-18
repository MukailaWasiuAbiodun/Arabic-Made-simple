namespace SecureAuthApi.Models;

public enum PaymentStatus
{
    Pending,
    Paid,
    Failed,
    NeedsReview
}

// One Paystack checkout attempt for the lifetime-access product.
public class Payment
{
    public long Id { get; set; }

    // Identity user who is paying (taken from the login cookie, never from the browser).
    public string UserId { get; set; } = string.Empty;

    public string Reference { get; set; } = string.Empty;
    public PaymentStatus Status { get; set; } = PaymentStatus.Pending;

    public string CustomerEmail { get; set; } = string.Empty;

    // Amount in kobo (N1 = 100 kobo), the unit Paystack uses.
    public long AmountKobo { get; set; }
    public string Currency { get; set; } = "NGN";

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? PaidAtUtc { get; set; }

    // Copied from Paystack once the transaction is verified.
    public long? PaystackTransactionId { get; set; }
    public string? Channel { get; set; }
    public string? GatewayResponse { get; set; }
}
