namespace SecureAuthApi.DTOs;

public record UserResponse(
    string Id,
    string FullName,
    string Email
);