using System.Globalization;
using System.Security.Cryptography;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using SecureAuthApi.Data;
using SecureAuthApi.Models;
using SecureAuthApi.Paystack;
using SecureAuthApi.Settings;

namespace SecureAuthApi.Services;

public class PaymentService(
    ApplicationDbContext db,
    PaystackClient paystack,
    IOptions<PaystackOptions> options,
    ILogger<PaymentService> logger)
{
    private readonly PaystackOptions _paystack = options.Value;

    // Creates a pending payment for lifetime access and gets a Paystack checkout link.
    // The amount comes from server config, never from the browser.
    public async Task<(Payment Payment, string AuthorizationUrl)> StartAsync(
        ApplicationUser user, CancellationToken ct)
    {
        var payment = new Payment
        {
            UserId = user.Id,
            Reference = NewReference(),
            CustomerEmail = user.Email ?? string.Empty,
            AmountKobo = _paystack.AmountKobo,
            Currency = "NGN",
            Status = PaymentStatus.Pending,
            CreatedAtUtc = DateTime.UtcNow
        };

        db.Payments.Add(payment);
        await db.SaveChangesAsync(ct);

        try
        {
            var init = await paystack.InitializeAsync(
                payment.CustomerEmail,
                payment.AmountKobo,
                payment.Reference,
                _paystack.CallbackUrl,
                metadata: new
                {
                    product = _paystack.ProductName,
                    user_id = user.Id,
                    customer_name = user.FullName
                },
                ct);

            return (payment, init.AuthorizationUrl);
        }
        catch
        {
            payment.Status = PaymentStatus.Failed;
            payment.GatewayResponse = "Could not start payment with Paystack";
            await db.SaveChangesAsync(CancellationToken.None);
            throw;
        }
    }

    // Checks the payment with Paystack, records the result, and unlocks the user's
    // videos if it succeeded. Safe to call many times and from several places at once
    // (the React callback page and the webhook).
    // Returns null if there's no payment with this reference.
    public async Task<Payment?> ConfirmAsync(string reference, CancellationToken ct)
    {
        var payment = await db.Payments
            .SingleOrDefaultAsync(p => p.Reference == reference, ct);

        if (payment is null)
        {
            logger.LogWarning("Confirm called for unknown reference {Reference}", reference);
            return null;
        }

        if (payment.Status != PaymentStatus.Pending)
        {
            // Already settled. If it was Paid, make sure access was granted
            // (harmless if it already was).
            if (payment.Status == PaymentStatus.Paid)
                await GrantFullAccessAsync(payment, ct);

            return payment;
        }

        var tx = await paystack.VerifyAsync(reference, ct);
        if (tx is null)
            return payment; // Paystack doesn't have it yet; stay pending

        PaymentStatus? newStatus = tx.Status switch
        {
            "success" when tx.Amount == payment.AmountKobo
                           && string.Equals(tx.Currency, payment.Currency,
                               StringComparison.OrdinalIgnoreCase)
                => PaymentStatus.Paid,
            "success" => PaymentStatus.NeedsReview,
            "failed" or "reversed" => PaymentStatus.Failed,
            _ => null // abandoned / ongoing / pending: customer may still finish
        };

        if (newStatus is null)
        {
            if (!string.IsNullOrEmpty(tx.GatewayResponse))
            {
                payment.GatewayResponse = Truncate(tx.GatewayResponse, 500);
                await db.SaveChangesAsync(ct);
            }

            return payment;
        }

        if (newStatus == PaymentStatus.NeedsReview)
        {
            logger.LogWarning(
                "Payment {Reference}: Paystack charged {Amount} {Currency} but we expected {Expected} {ExpectedCurrency}. Marked for review",
                reference, tx.Amount, tx.Currency, payment.AmountKobo, payment.Currency);
        }

        DateTime? paidAt = newStatus == PaymentStatus.Paid ? ParsePaidAt(tx.PaidAt) : null;
        string? gatewayResponse = newStatus == PaymentStatus.NeedsReview
            ? $"Amount/currency mismatch: received {tx.Amount} {tx.Currency}"
            : Truncate(tx.GatewayResponse, 500);

        PaymentStatus status = newStatus.Value;
        long? transactionId = tx.Id;
        string? channel = Truncate(tx.Channel, 100);
        long paymentId = payment.Id;

        // Only succeeds while the row is still Pending, so the callback page and the
        // webhook can't both move it out of Pending.
        int updated = await db.Payments
            .Where(p => p.Id == paymentId && p.Status == PaymentStatus.Pending)
            .ExecuteUpdateAsync(s => s
                .SetProperty(p => p.Status, status)
                .SetProperty(p => p.PaidAtUtc, paidAt)
                .SetProperty(p => p.PaystackTransactionId, transactionId)
                .SetProperty(p => p.Channel, channel)
                .SetProperty(p => p.GatewayResponse, gatewayResponse), ct);

        await db.Entry(payment).ReloadAsync(ct);

        if (payment.Status == PaymentStatus.Paid)
        {
            if (updated == 1)
            {
                logger.LogInformation(
                    "PAYMENT RECEIVED: {Reference} | N{Amount:N2} | {Email}",
                    payment.Reference, payment.AmountKobo / 100m, payment.CustomerEmail);
            }

            await GrantFullAccessAsync(payment, ct);
        }

        return payment;
    }

    // Unlocks every video for the user. Only writes if access isn't already set.
    private async Task GrantFullAccessAsync(Payment payment, CancellationToken ct)
    {
        string userId = payment.UserId;
        DateTime? grantedAt = payment.PaidAtUtc ?? DateTime.UtcNow;

        await db.Users
            .Where(u => u.Id == userId && u.FullAccessGrantedAtUtc == null)
            .ExecuteUpdateAsync(s => s
                .SetProperty(u => u.FullAccessGrantedAtUtc, grantedAt), ct);
    }

    private static string NewReference() =>
        $"AMS-{DateTime.UtcNow:yyyyMMddHHmmss}-{Convert.ToHexString(RandomNumberGenerator.GetBytes(5))}";

    private static DateTime ParsePaidAt(string? value) =>
        DateTimeOffset.TryParse(value, CultureInfo.InvariantCulture,
            DateTimeStyles.AssumeUniversal, out var parsed)
            ? parsed.UtcDateTime
            : DateTime.UtcNow;

    private static string? Truncate(string? value, int max) =>
        value is null || value.Length <= max ? value : value[..max];
}
