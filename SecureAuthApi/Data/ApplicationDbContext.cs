using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using SecureAuthApi.Models;

namespace SecureAuthApi.Data;

public class ApplicationDbContext
    : IdentityDbContext<ApplicationUser>
{
    public ApplicationDbContext(
        DbContextOptions<ApplicationDbContext> options)
        : base(options)
    {
    }

    public DbSet<Payment> Payments => Set<Payment>();

    public DbSet<Video> Videos => Set<Video>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        // Must run first: it sets up all the Identity tables.
        base.OnModelCreating(builder);

        var payment = builder.Entity<Payment>();

        // Unique reference also stops a duplicate webhook creating a second row.
        payment.HasIndex(p => p.Reference).IsUnique();
        payment.HasIndex(p => p.UserId);

        payment.Property(p => p.Reference).HasMaxLength(64).IsRequired();
        payment.Property(p => p.UserId).HasMaxLength(450).IsRequired();
        payment.Property(p => p.CustomerEmail).HasMaxLength(256);
        payment.Property(p => p.Currency).HasMaxLength(3).IsRequired();
        payment.Property(p => p.Status).HasConversion<string>().HasMaxLength(20);
        payment.Property(p => p.Channel).HasMaxLength(100);
        payment.Property(p => p.GatewayResponse).HasMaxLength(500);

        payment.HasOne<ApplicationUser>()
            .WithMany()
            .HasForeignKey(p => p.UserId)
            .OnDelete(DeleteBehavior.Restrict);

        var video = builder.Entity<Video>();

        video.HasIndex(v => new { v.Section, v.IsPublished, v.SortOrder });

        video.Property(v => v.Title).HasMaxLength(150).IsRequired();
        video.Property(v => v.Description).HasMaxLength(1000);
        video.Property(v => v.Section).HasMaxLength(40).IsRequired();
        video.Property(v => v.VideoKey).HasMaxLength(300).IsRequired();
        video.Property(v => v.ThumbnailKey).HasMaxLength(300);
    }
}
