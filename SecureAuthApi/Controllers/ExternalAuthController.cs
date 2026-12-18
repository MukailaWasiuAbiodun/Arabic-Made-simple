using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using SecureAuthApi.DTOs;
using SecureAuthApi.Models;
using SecureAuthApi.Services;
using SecureAuthApi.Settings;

namespace SecureAuthApi.Controllers;

// "Continue with Google" / "Sign in with Apple".
// The browser gets an ID token from Google/Apple and posts it here. We verify it,
// find or create the matching account, and sign the user in with the same login
// cookie as a normal email/password login.
[ApiController]
[Route("api/auth/external")]
public class ExternalAuthController : ControllerBase
{
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly SignInManager<ApplicationUser> _signInManager;
    private readonly ExternalTokenValidator _validator;
    private readonly IAntiforgery _antiforgery;
    private readonly ILogger<ExternalAuthController> _logger;

    public ExternalAuthController(
        UserManager<ApplicationUser> userManager,
        SignInManager<ApplicationUser> signInManager,
        ExternalTokenValidator validator,
        IAntiforgery antiforgery,
        ILogger<ExternalAuthController> logger)
    {
        _userManager = userManager;
        _signInManager = signInManager;
        _validator = validator;
        _antiforgery = antiforgery;
        _logger = logger;
    }

    // ==========================================
    // SIGN IN WITH A GOOGLE / APPLE ID TOKEN
    // POST: /api/auth/external
    // ==========================================

    [HttpPost]
    [AllowAnonymous]
    [EnableRateLimiting("external-login")]
    public async Task<IActionResult> SignIn(
        [FromBody] ExternalLoginRequest request, CancellationToken ct)
    {
        if (!await ValidateCsrfToken())
        {
            return BadRequest(new { title = "Invalid security token. Refresh and try again." });
        }

        string provider = request.Provider.Trim().ToLowerInvariant();

        if (!_validator.IsEnabled(provider))
        {
            return BadRequest(new { title = "This sign-in option is not available." });
        }

        ExternalIdentity? identity;
        try
        {
            identity = await _validator.ValidateAsync(provider, request.IdToken, ct);
        }
        catch (Exception ex) when (ex is HttpRequestException or InvalidOperationException)
        {
            // Couldn't download Google's/Apple's signing keys.
            _logger.LogError(ex, "Could not reach {Provider} to verify a sign-in", provider);
            return StatusCode(StatusCodes.Status502BadGateway, new
            {
                title = "We couldn't reach the sign-in provider. Please try again."
            });
        }

        if (identity == null)
        {
            return Unauthorized(new { title = "Sign-in failed. Please try again." });
        }

        // 1. Returning user: this Google/Apple account is already linked.
        var user = await _userManager.FindByLoginAsync(identity.Provider, identity.ProviderUserId);

        // 2. Existing email/password account with the same VERIFIED email: link it.
        if (user == null)
        {
            if (string.IsNullOrWhiteSpace(identity.Email))
            {
                return BadRequest(new
                {
                    title = "Your account didn't share an email address. Please allow email access and try again."
                });
            }

            user = await _userManager.FindByEmailAsync(identity.Email);

            if (user != null && !identity.EmailVerified)
            {
                // Never attach to someone else's account on an unverified email.
                return Conflict(new
                {
                    title = "An account with this email already exists. Sign in with your password."
                });
            }

            // 3. Brand-new user: create the account (no password needed).
            if (user == null)
            {
                user = new ApplicationUser
                {
                    FullName = ChooseName(request.FullName, identity),
                    Email = identity.Email,
                    UserName = identity.Email,
                    EmailConfirmed = identity.EmailVerified,
                    CreatedAtUtc = DateTime.UtcNow
                };

                var created = await _userManager.CreateAsync(user);
                if (!created.Succeeded)
                {
                    return BadRequest(new
                    {
                        errors = new
                        {
                            registration = created.Errors.Select(e => e.Description).ToArray()
                        }
                    });
                }
            }

            var linked = await _userManager.AddLoginAsync(
                user,
                new UserLoginInfo(identity.Provider, identity.ProviderUserId, identity.Provider));

            if (!linked.Succeeded)
            {
                _logger.LogWarning("Could not link {Provider} login to user {UserId}: {Errors}",
                    identity.Provider, user.Id,
                    string.Join("; ", linked.Errors.Select(e => e.Description)));

                return BadRequest(new { title = "Could not link this account. Please try again." });
            }
        }

        if (await _userManager.IsLockedOutAsync(user))
        {
            return Unauthorized(new
            {
                title = "Your account is temporarily locked. Try again later."
            });
        }

        // Same login cookie as a password login.
        await _signInManager.SignInAsync(user, isPersistent: false);

        return Ok(new
        {
            id = user.Id,
            fullName = user.FullName,
            email = user.Email,
            hasFullAccess = user.FullAccessGrantedAtUtc != null,
            isAdmin = await _userManager.IsInRoleAsync(user, AdminOptions.RoleName)
        });
    }

    private static string ChooseName(string? fromBrowser, ExternalIdentity identity)
    {
        string? name = !string.IsNullOrWhiteSpace(fromBrowser) ? fromBrowser : identity.Name;

        if (string.IsNullOrWhiteSpace(name))
        {
            // Fall back to the part of the email before "@".
            name = identity.Email?.Split('@')[0] ?? "Learner";
        }

        name = name.Trim();
        return name.Length > 100 ? name[..100] : name;
    }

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
