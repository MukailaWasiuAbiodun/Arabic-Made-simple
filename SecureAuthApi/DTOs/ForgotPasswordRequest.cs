using System.ComponentModel.DataAnnotations;

namespace SecureAuthApi.DTOs;

public class ForgotPasswordRequest
{
    [Required]
    [EmailAddress]
    [StringLength(254)]
    public string Email { get; set; } = string.Empty;
}
