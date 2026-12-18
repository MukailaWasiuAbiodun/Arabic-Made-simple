using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace SecureAuthApi.Paystack;

// Thin wrapper over the two Paystack endpoints a one-time payment needs.
public class PaystackClient(HttpClient http, ILogger<PaystackClient> logger)
{
    // Starts a transaction and returns the Paystack checkout page URL.
    // POST https://api.paystack.co/transaction/initialize
    public async Task<InitializeTransactionData> InitializeAsync(
        string email,
        long amountKobo,
        string reference,
        string callbackUrl,
        object? metadata,
        CancellationToken ct)
    {
        // Dictionary so the keys go out exactly as Paystack expects (callback_url).
        var body = new Dictionary<string, object?>
        {
            ["email"] = email,
            ["amount"] = amountKobo,
            ["currency"] = "NGN",
            ["reference"] = reference,
            ["callback_url"] = callbackUrl,
            ["metadata"] = metadata
        };

        using var response = await http.PostAsJsonAsync("transaction/initialize", body, ct);
        var result = await ReadAsync<InitializeTransactionData>(response, ct);

        if (!response.IsSuccessStatusCode
            || result is not { Status: true, Data: not null }
            || string.IsNullOrEmpty(result.Data.AuthorizationUrl))
        {
            logger.LogError(
                "Paystack initialize failed for {Reference}: {Status} {Message}",
                reference, (int)response.StatusCode, result?.Message);

            throw new PaystackException(
                result?.Message ?? $"Paystack returned HTTP {(int)response.StatusCode}");
        }

        return result.Data;
    }

    // Asks Paystack for the real state of a transaction. This is the only thing
    // trusted when deciding whether someone has paid.
    // GET https://api.paystack.co/transaction/verify/{reference}
    // Returns null when Paystack doesn't know the reference yet.
    public async Task<PaystackTransaction?> VerifyAsync(string reference, CancellationToken ct)
    {
        using var response = await http.GetAsync(
            $"transaction/verify/{Uri.EscapeDataString(reference)}", ct);

        if (response.StatusCode is HttpStatusCode.NotFound or HttpStatusCode.BadRequest)
        {
            logger.LogWarning(
                "Paystack has no transaction for {Reference} yet ({Status})",
                reference, (int)response.StatusCode);
            return null;
        }

        var result = await ReadAsync<PaystackTransaction>(response, ct);

        if (!response.IsSuccessStatusCode || result is not { Status: true })
        {
            throw new PaystackException(
                result?.Message ?? $"Paystack returned HTTP {(int)response.StatusCode}");
        }

        return result.Data;
    }

    private async Task<PaystackResponse<T>?> ReadAsync<T>(
        HttpResponseMessage response, CancellationToken ct)
    {
        try
        {
            return await response.Content.ReadFromJsonAsync<PaystackResponse<T>>(
                cancellationToken: ct);
        }
        catch (JsonException ex)
        {
            logger.LogError(ex,
                "Paystack sent a response that isn't valid JSON (HTTP {Status})",
                (int)response.StatusCode);
            return null;
        }
    }
}

public static class PaystackSignature
{
    // Paystack signs every webhook:
    // header x-paystack-signature = HMAC-SHA512(raw body, secret key), hex.
    public static bool IsValid(byte[] rawBody, string? signatureHeader, string secretKey)
    {
        if (string.IsNullOrWhiteSpace(signatureHeader) || string.IsNullOrEmpty(secretKey))
            return false;

        byte[] hash = HMACSHA512.HashData(Encoding.UTF8.GetBytes(secretKey), rawBody);
        byte[] expected = Encoding.ASCII.GetBytes(Convert.ToHexString(hash).ToLowerInvariant());
        byte[] received = Encoding.ASCII.GetBytes(signatureHeader.Trim().ToLowerInvariant());

        return CryptographicOperations.FixedTimeEquals(expected, received);
    }
}

public class PaystackException(string message) : Exception(message);

public class PaystackResponse<T>
{
    public bool Status { get; set; }
    public string Message { get; set; } = string.Empty;
    public T? Data { get; set; }
}

public class InitializeTransactionData
{
    [JsonPropertyName("authorization_url")]
    public string AuthorizationUrl { get; set; } = string.Empty;

    [JsonPropertyName("access_code")]
    public string AccessCode { get; set; } = string.Empty;

    public string Reference { get; set; } = string.Empty;
}

public class PaystackTransaction
{
    public long Id { get; set; }
    public string Status { get; set; } = string.Empty;
    public long Amount { get; set; }
    public string Currency { get; set; } = string.Empty;
    public string? Channel { get; set; }

    [JsonPropertyName("gateway_response")]
    public string? GatewayResponse { get; set; }

    [JsonPropertyName("paid_at")]
    public string? PaidAt { get; set; }
}
