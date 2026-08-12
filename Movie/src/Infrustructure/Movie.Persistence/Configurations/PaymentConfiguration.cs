using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Movie.Domain.Models.Billing;

namespace Movie.Persistence.Configurations
{
    public class PaymentConfiguration : IEntityTypeConfiguration<Payment>
    {
        public void Configure(EntityTypeBuilder<Payment> builder)
        {
            builder.Property(p => p.Currency).IsRequired().HasMaxLength(10);
            builder.Property(p => p.BillingInterval).HasMaxLength(10);
            builder.Property(p => p.StripeInvoiceId).IsRequired().HasMaxLength(255);
            builder.Property(p => p.StripePaymentIntentId).HasMaxLength(255);

            // Idempotency at the DB level: a retried webhook can't insert the same invoice twice.
            builder.HasIndex(p => p.StripeInvoiceId).IsUnique();
            // Fast daily-revenue trend bucketing.
            builder.HasIndex(p => p.PaidAt);

            builder.HasOne(p => p.AppUser)
                .WithMany()
                .HasForeignKey(p => p.AppUserId)
                .OnDelete(DeleteBehavior.Cascade);
        }
    }
}
