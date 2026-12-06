namespace SecureAuthApi.Services;

public interface IMailSender
{
    Task SendEmailAsync(
        string toEmail,
        string subject,
        string htmlBody,
        string textBody);

    Task SendPasswordResetEmailAsync(
        string toEmail,
        string fullName,
        string resetLink);
}
