using System.Text.Json;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using SecureAuthApi.Data;
using SecureAuthApi.Models;
using SecureAuthApi.Paystack;
using SecureAuthApi.Services;
using SecureAuthApi.Settings;

namespace SecureAuthApi.Controllers;

[ApiController]
[Route("api/payments")]
[Authorize]
public class PaymentsController : ControllerBase
{
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly PaymentService _payments;
    private readonly ApplicationDbContext _db;
    private readonly IAntiforgery _antiforgery;
    private readonly PaystackOptions _paystack;
    private readonly ILogger<PaymentsController> _logger;

    public PaymentsController(
        UserManager<ApplicationUser> userManager,
        PaymentService payments,
        ApplicationDbContext db,
        IAntiforgery antiforgery,
        IOptions<PaystackOptions> paystackOptions,
        ILogger<PaymentsController> logger)
    {
        _userManager = userManager;
        _payments = payments;
        _db = db;
        _antiforgery = antiforgery;
        _paystack = paystackOptions.Value;
        _logger = logger;
    }

    // ==========================================
    // 1. ACCESS + PRICE FOR THE LOGGED-IN USER
    // GET: /api/payments/info
    // ==========================================

    [HttpGet("info")]
    public async Task<IActionResult> GetInfo()
    {
        var user = await _userManager.GetUserAsync(User);
        if (user == null) return Unauthorized();

        return Ok(new
        {
            hasFullAccess = user.FullAccessGrantedAtUtc != null,
            priceNaira = _paystack.PriceNaira,
            productName = _paystack.ProductName
        });
    }

    // ==========================================
    // 2. START PAYMENT (GET PAYSTACK CHECKOUT URL)
    // POST: /api/payments/initialize
    // ==========================================

    [HttpPost("initialize")]
    public async Task<IActionResult> Initialize(CancellationToken ct)
    {
        if (!await ValidateCsrfToken())
        {
            return BadRequest(new
            {
                title = "Invalid security token. Refresh and try again."
            });
        }

        var user = await _userManager.GetUserAsync(User);
        if (user == null) return Unauthorized();

        if (string.IsNullOrEmpty(user.Email))
        {
            return BadRequest(new { title = "Your account has no email address." });
        }

        // Don't let someone pay twice for something they already own.
        if (user.FullAccessGrantedAtUtc != null)
        {
            return Conflict(new { title = "You already have full access." });
        }

        try
        {
            var (payment, authorizationUrl) = await _payments.StartAsync(user, ct);

            return Ok(new
            {
                reference = payment.Reference,
                authorizationUrl
            });
        }
        catch (Exception ex) when (ex is PaystackException or HttpRequestException or TaskCanceledException)
        {
            _logger.LogError(ex, "Could not start a Paystack payment for {UserId}", user.Id);

            return StatusCode(StatusCodes.Status502BadGateway, new
            {
                title = "We couldn't reach the payment provider. Please try again."
            });
        }
    }

    // ==========================================
    // 3. CONFIRM PAYMENT (CALLED BY THE REACT CALLBACK PAGE)
    // POST: /api/payments/{reference}/confirm
    // ==========================================

    [HttpPost("{reference}/confirm")]
    public async Task<IActionResult> Confirm(string reference, CancellationToken ct)
    {
        if (!await ValidateCsrfToken())
        {
            return BadRequest(new
            {
                title = "Invalid security token. Refresh and try again."
            });
        }

        var userId = _userManager.GetUserId(User);
        if (userId == null) return Unauthorized();

        // Only the owner may confirm their own payment.
        bool owns = await _db.Payments.AnyAsync(
            p => p.Reference == reference && p.UserId == userId, ct);

        if (!owns)
        {
            return NotFound(new { title = "Payment not found." });
        }

        try
        {
            var payment = await _payments.ConfirmAsync(reference, ct);
            if (payment == null)
            {
                return NotFound(new { title = "Payment not found." });
            }

            bool hasFullAccess = await _db.Users
                .Where(u => u.Id == userId)
                .Select(u => u.FullAccessGrantedAtUtc != null)
                .SingleAsync(ct);

            return Ok(new
            {
                reference = payment.Reference,
                status = payment.Status.ToString(),
                amountNaira = payment.AmountKobo / 100m,
                paidAtUtc = payment.PaidAtUtc,
                hasFullAccess
            });
        }
        catch (Exception ex) when (ex is PaystackException or HttpRequestException or TaskCanceledException)
        {
            _logger.LogError(ex, "Could not confirm payment {Reference}", reference);

            return StatusCode(StatusCodes.Status502BadGateway, new
            {
                title = "Could not reach the payment provider. Please try again."
            });
        }
    }

    // ==========================================
    // 4. PAYSTACK WEBHOOK (SERVER TO SERVER)
    // POST: /api/paystack/webhook
    // Set this URL in Paystack Dashboard -> Settings -> API Keys & Webhooks.
    // No login cookie or CSRF token: it is checked with Paystack's signature.
    // ==========================================

    [HttpPost("/api/paystack/webhook")]
    [AllowAnonymous]
    public async Task<IActionResult> Webhook(CancellationToken ct)
    {
        using var buffer = new MemoryStream();
        await Request.Body.CopyToAsync(buffer, ct);
        byte[] body = buffer.ToArray();

        string? signature = Request.Headers["x-paystack-signature"].FirstOrDefault();

        if (!PaystackSignature.IsValid(body, signature, _paystack.SecretKey))
        {
            _logger.LogWarning(
                "Rejected webhook with missing/invalid signature from {Ip}",
                HttpContext.Connection.RemoteIpAddress);
            return Unauthorized();
        }

        JsonDocument doc;
        try
        {
            doc = JsonDocument.Parse(body);
        }
        catch (JsonException)
        {
            return BadRequest();
        }

        using (doc)
        {
            var root = doc.RootElement;

            string? eventName = root.TryGetProperty("event", out var e) ? e.GetString() : null;

            if (eventName != "charge.success"
                || !root.TryGetProperty("data", out var data)
                || !data.TryGetProperty("reference", out var r)
                || r.GetString() is not { Length: > 0 } reference)
            {
                // Not an event we act on. Answer 200 so Paystack stops sending it.
                return Ok();
            }

            try
            {
                await _payments.ConfirmAsync(reference, ct);
            }
            catch (Exception ex)
            {
                // 500 makes Paystack retry later. ConfirmAsync is safe to run twice.
                _logger.LogError(ex, "Webhook for {Reference} failed; Paystack will retry", reference);
                return StatusCode(StatusCodes.Status500InternalServerError);
            }
        }

        return Ok();
    }

    // ==========================================
    // 5. VALIDATE CSRF TOKEN
    // ==========================================

    private async Task<bool> ValidateCsrfToken()
    {
        try
        {
            await _antiforgery.ValidateRequestAsync(HttpContext);
            return true;
        }
        catch (AntiforgeryValidationException)
        {
            return false;
        }
    }
}
