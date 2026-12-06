using System.Text.Encodings.Web;
using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Options;
using MimeKit;
using SecureAuthApi.Settings;
using MailKit;

namespace SecureAuthApi.Services;

public class MailKitMailSender : IMailSender
{
    private readonly MailServerSettings _smtp;
    private readonly DataProtectionTokenProviderOptions _tokenOptions;

    public MailKitMailSender(
        IOptions<MailServerSettings> smtpOptions,
        IOptions<DataProtectionTokenProviderOptions> tokenOptions)
    {
        _smtp = smtpOptions.Value;
        _tokenOptions = tokenOptions.Value;
    }

    public async Task SendEmailAsync(
        string toEmail,
        string subject,
        string htmlBody,
        string textBody)
    {
        var message = new MimeMessage();
        message.From.Add(new MailboxAddress(_smtp.FromName, _smtp.FromEmail));
        message.To.Add(MailboxAddress.Parse(toEmail));
        message.Subject = subject;

        message.Body = new BodyBuilder
        {
            HtmlBody = htmlBody,
            TextBody = textBody
        }.ToMessageBody();

        var socketOptions = _smtp.Port == 465
            ? SecureSocketOptions.SslOnConnect
            : SecureSocketOptions.StartTls;

        using var client = new SmtpClient();
        await client.ConnectAsync(_smtp.Host, _smtp.Port, socketOptions);
        await client.AuthenticateAsync(_smtp.Username, _smtp.Password);
        await client.SendAsync(message);
        await client.DisconnectAsync(true);
    }

    public Task SendPasswordResetEmailAsync(
        string toEmail,
        string fullName,
        string resetLink)
    {
        var minutes = (int)_tokenOptions.TokenLifespan.TotalMinutes;

        // Encode user-controlled values before putting them in HTML.
        var safeName = HtmlEncoder.Default.Encode(fullName);
        var safeLink = HtmlEncoder.Default.Encode(resetLink);

        var html = $"""
            <div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#222">
              <h2>Reset your password</h2>
              <p>Hi {safeName},</p>
              <p>We received a request to reset the password for your account.
                 Click the button below to choose a new one.</p>
              <p style="margin:28px 0">
                <a href="{safeLink}"
                   style="background:#2563eb;color:#fff;padding:12px 22px;border-radius:6px;text-decoration:none">
                  Reset password
                </a>
              </p>
              <p>This link expires in {minutes} minutes and can only be used once.</p>
              <p>If you didn't request this, you can ignore this email. Your password won't change.</p>
              <hr style="border:none;border-top:1px solid #eee;margin:24px 0" />
              <p style="font-size:12px;color:#666">If the button doesn't work, copy this link into your browser:<br />{safeLink}</p>
            </div>
            """;

        var text =
            $"Hi {fullName},\n\n" +
            "We received a request to reset your password. Open this link to choose a new one:\n\n" +
            $"{resetLink}\n\n" +
            $"This link expires in {minutes} minutes and can only be used once.\n" +
            "If you didn't request this, ignore this email.";

        return SendEmailAsync(toEmail, "Reset your password", html, text);
    }
}
