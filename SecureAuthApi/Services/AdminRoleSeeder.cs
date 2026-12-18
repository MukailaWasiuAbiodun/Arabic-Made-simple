using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Options;
using SecureAuthApi.Models;
using SecureAuthApi.Settings;

namespace SecureAuthApi.Services;

// Runs once at startup: makes sure the "Admin" role exists and that every
// email listed under "Admin:Emails" in appsettings.json has it.
// The account must already be registered. After the first run, sign out
// and back in so the login cookie picks up the new role.
public static class AdminRoleSeeder
{
    public static async Task SeedAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();

        var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole>>();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var admin = scope.ServiceProvider.GetRequiredService<IOptions<AdminOptions>>().Value;
        var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>()
            .CreateLogger(typeof(AdminRoleSeeder));

        if (!await roleManager.RoleExistsAsync(AdminOptions.RoleName))
        {
            await roleManager.CreateAsync(new IdentityRole(AdminOptions.RoleName));
        }

        foreach (var email in admin.Emails.Where(e => !string.IsNullOrWhiteSpace(e)))
        {
            var user = await userManager.FindByEmailAsync(email.Trim());

            if (user == null)
            {
                logger.LogWarning(
                    "Admin email {Email} has no account yet. Register it, then restart the API.",
                    email);
                continue;
            }

            if (!await userManager.IsInRoleAsync(user, AdminOptions.RoleName))
            {
                await userManager.AddToRoleAsync(user, AdminOptions.RoleName);
                logger.LogInformation("Gave the Admin role to {Email}", email);
            }
        }
    }
}
