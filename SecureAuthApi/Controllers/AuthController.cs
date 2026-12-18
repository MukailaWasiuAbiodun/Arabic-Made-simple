using System.Text;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Extensions.Options;
using SecureAuthApi.DTOs;
using SecureAuthApi.Models;
using SecureAuthApi.Services;
using SecureAuthApi.Settings;

namespace SecureAuthApi.Controllers
{
    [ApiController]
    [Route("api/auth")]
    public class AuthController : ControllerBase
    {
        private readonly UserManager<ApplicationUser> _userManager;
        private readonly SignInManager<ApplicationUser> _signInManager;
        private readonly IAntiforgery _antiforgery;
        private readonly IMailSender _emailService;
        private readonly FrontendSettings _frontendSettings;
        private readonly ILogger<AuthController> _logger;

        public AuthController(
            UserManager<ApplicationUser> userManager,
            SignInManager<ApplicationUser> signInManager,
            IAntiforgery antiforgery,
            IMailSender emailService,
            IOptions<FrontendSettings> frontendOptions,
            ILogger<AuthController> logger)
        {
            _userManager = userManager;
            _signInManager = signInManager;
            _antiforgery = antiforgery;
            _emailService = emailService;
            _frontendSettings = frontendOptions.Value;
            _logger = logger;
        }

        // ==========================================
        // 1. GENERATE CSRF TOKEN
        // GET: /api/auth/csrf
        // ==========================================

        [HttpGet("csrf")]
        [AllowAnonymous]
        public IActionResult GetCsrfToken()
        {
            var tokens = _antiforgery.GetAndStoreTokens(HttpContext);

            return Ok(new
            {
                requestToken = tokens.RequestToken
            });
        }

        // ==========================================
        // 2. REGISTER NEW USER
        // POST: /api/auth/register
        // ==========================================

        [HttpPost("register")]
        [AllowAnonymous]
        public async Task<IActionResult> Register(
            [FromBody] RegisterRequest request)
        {
            if (!await ValidateCsrfToken())
            {
                return BadRequest(new
                {
                    title = "Invalid security token. Refresh and try again."
                });
            }

            var existingUser =
                await _userManager.FindByEmailAsync(request.Email);

            if (existingUser != null)
            {
                return BadRequest(new
                {
                    title = "An account with this email already exists."
                });
            }

            var user = new ApplicationUser
            {
                FullName = request.FullName,
                Email = request.Email,
                UserName = request.Email,
                CreatedAtUtc = DateTime.UtcNow
            };

            var result = await _userManager.CreateAsync(
                user,
                request.Password
            );

            if (!result.Succeeded)
            {
                return BadRequest(new
                {
                    errors = new
                    {
                        registration = result.Errors
                            .Select(error => error.Description)
                            .ToArray()
                    }
                });
            }

            // Automatically sign in after successful registration.
            await _signInManager.SignInAsync(
                user,
                isPersistent: false
            );

            return Ok(new
            {
                id = user.Id,
                fullName = user.FullName,
                email = user.Email,
                hasFullAccess = false,
                isAdmin = false
            });
        }

        // ==========================================
        // 3. LOGIN EXISTING USER
        // POST: /api/auth/login
        // ==========================================

        [HttpPost("login")]
        [AllowAnonymous]
        public async Task<IActionResult> Login(
            [FromBody] LoginRequest request)
        {
            if (!await ValidateCsrfToken())
            {
                return BadRequest(new
                {
                    title = "Invalid security token. Refresh and try again."
                });
            }

            var user = await _userManager.FindByEmailAsync(
                request.Email
            );

            if (user == null)
            {
                return Unauthorized(new
                {
                    title = "Invalid email or password."
                });
            }

            var result = await _signInManager.PasswordSignInAsync(
                user,
                request.Password,
                isPersistent: false,
                lockoutOnFailure: true
            );

            if (!result.Succeeded)
            {
                return Unauthorized(new
                {
                    title = result.IsLockedOut
                        ? "Your account is temporarily locked. Try again later."
                        : "Invalid email or password."
                });
            }

            return Ok(new
            {
                id = user.Id,
                fullName = user.FullName,
                email = user.Email,
                hasFullAccess = user.FullAccessGrantedAtUtc != null,
                isAdmin = await _userManager.IsInRoleAsync(user, AdminOptions.RoleName)
            });
        }

        // ==========================================
        // 4. GET CURRENT AUTHENTICATED USER
        // GET: /api/auth/me
        // ==========================================

        [HttpGet("me")]
        [Authorize]
        
public async Task<IActionResult> GetCurrentUser()
{
    var user = await _userManager.GetUserAsync(User);

    if (user == null)
    {
        return Unauthorized();
    }

    return Ok(new
    {
        id = user.Id,
        fullName = user.FullName,
        email = user.Email,
        hasFullAccess = user.FullAccessGrantedAtUtc != null,
        // From the login cookie, so it matches what the Admin endpoints check.
        isAdmin = User.IsInRole(AdminOptions.RoleName)
    });
}

        // ==========================================
        // 5. LOGOUT
        // POST: /api/auth/logout
        // ==========================================

        [HttpPost("logout")]
        [Authorize]
        public async Task<IActionResult> Logout()
        {
            if (!await ValidateCsrfToken())
            {
                return BadRequest(new
                {
                    title = "Invalid security token. Refresh and try again."
                });
            }

            await _signInManager.SignOutAsync();

            return NoContent();
        }

        // ==========================================
        // 6. FORGOT PASSWORD (SEND RESET LINK)
        // POST: /api/auth/forgot-password
        // ==========================================

        [HttpPost("forgot-password")]
        [AllowAnonymous]
        [EnableRateLimiting("password-reset")]
        public async Task<IActionResult> ForgotPassword(
            [FromBody] ForgotPasswordRequest request)
        {
            if (!await ValidateCsrfToken())
            {
                return BadRequest(new
                {
                    title = "Invalid security token. Refresh and try again."
                });
            }

            // Same response whether or not the account exists, so this
            // endpoint can't be used to discover registered emails.
            var genericResponse = new
            {
                title = "If an account exists for that email, a password reset link has been sent."
            };

            var user = await _userManager.FindByEmailAsync(request.Email);

            if (user == null || string.IsNullOrEmpty(user.Email))
            {
                return Ok(genericResponse);
            }

            var token = await _userManager.GeneratePasswordResetTokenAsync(user);

            // Identity tokens contain characters like '+' and '/', so encode
            // them to be URL-safe before putting them in a link.
            var encodedToken = WebEncoders.Base64UrlEncode(
                Encoding.UTF8.GetBytes(token)
            );

            var resetLink = QueryHelpers.AddQueryString(
                _frontendSettings.ResetPasswordUrl,
                new Dictionary<string, string?>
                {
                    ["email"] = user.Email,
                    ["token"] = encodedToken
                }
            );

            try
            {
                await _emailService.SendPasswordResetEmailAsync(
                    user.Email,
                    user.FullName,
                    resetLink
                );
            }
            catch (Exception ex)
            {
                // Log but don't reveal the failure to the caller.
                _logger.LogError(
                    ex,
                    "Failed to send password reset email to user {UserId}",
                    user.Id
                );
            }

            return Ok(genericResponse);
        }

        // ==========================================
        // 7. RESET PASSWORD (USING LINK TOKEN)
        // POST: /api/auth/reset-password
        // ==========================================

        [HttpPost("reset-password")]
        [AllowAnonymous]
        [EnableRateLimiting("password-reset")]
        public async Task<IActionResult> ResetPassword(
            [FromBody] MyPasswordSetRequest request)
        {
            if (!await ValidateCsrfToken())
            {
                return BadRequest(new
                {
                    title = "Invalid security token. Refresh and try again."
                });
            }

            var invalidLinkResponse = new
            {
                title = "This password reset link is invalid or has expired. Please request a new one."
            };

            var user = await _userManager.FindByEmailAsync(request.Email);

            if (user == null)
            {
                return BadRequest(invalidLinkResponse);
            }

            string decodedToken;

            try
            {
                decodedToken = Encoding.UTF8.GetString(
                    WebEncoders.Base64UrlDecode(request.Token)
                );
            }
            catch (FormatException)
            {
                return BadRequest(invalidLinkResponse);
            }

            // Validates the token, applies the password policy, saves the new
            // hash, and rotates the security stamp (which also makes the
            // token single-use and invalidates other sessions).
            var result = await _userManager.ResetPasswordAsync(
                user,
                decodedToken,
                request.NewPassword
            );

            if (!result.Succeeded)
            {
                if (result.Errors.Any(e =>
                        e.Code == nameof(IdentityErrorDescriber.InvalidToken)))
                {
                    return BadRequest(invalidLinkResponse);
                }

                return BadRequest(new
                {
                    errors = new
                    {
                        newPassword = result.Errors
                            .Select(error => error.Description)
                            .ToArray()
                    }
                });
            }

            // The user proved they own the mailbox, so clear any lockout
            // caused by earlier failed logins.
            await _userManager.ResetAccessFailedCountAsync(user);
            await _userManager.SetLockoutEndDateAsync(user, null);

            return Ok(new
            {
                title = "Your password has been reset. You can now sign in."
            });
        }

        // ==========================================
        // 8. VALIDATE CSRF TOKEN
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

    // ==========================================
    // REQUEST MODELS
    // ==========================================

    public class RegisterRequest
    {
        [System.ComponentModel.DataAnnotations.Required]
        [System.ComponentModel.DataAnnotations.StringLength(100)]
        public string FullName { get; set; } = string.Empty;

        [System.ComponentModel.DataAnnotations.Required]
        [System.ComponentModel.DataAnnotations.EmailAddress]
        public string Email { get; set; } = string.Empty;

        [System.ComponentModel.DataAnnotations.Required]
        [System.ComponentModel.DataAnnotations.MinLength(8)]
        public string Password { get; set; } = string.Empty;
    }

    public class LoginRequest
    {
        [System.ComponentModel.DataAnnotations.Required]
        [System.ComponentModel.DataAnnotations.EmailAddress]
        public string Email { get; set; } = string.Empty;

        [System.ComponentModel.DataAnnotations.Required]
        public string Password { get; set; } = string.Empty;
    }
}
