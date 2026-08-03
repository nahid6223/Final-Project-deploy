using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Movie.Domain.Models.Content;

namespace Movie.Persistence.Configurations
{
    public class UserListConfiguration : IEntityTypeConfiguration<UserList>
    {
        public void Configure(EntityTypeBuilder<UserList> builder)
        {
            builder.HasOne(l => l.User)
                .WithMany()
                .HasForeignKey(l => l.UserId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasMany(l => l.Items)
                .WithOne(i => i.List)
                .HasForeignKey(i => i.ListId)
                .OnDelete(DeleteBehavior.Cascade); // items die with the list

            builder.HasIndex(l => l.UserId);
        }
    }

    public class UserListItemConfiguration : IEntityTypeConfiguration<UserListItem>
    {
        public void Configure(EntityTypeBuilder<UserListItem> builder)
        {
            builder.HasOne(i => i.Film)
                .WithMany()
                .HasForeignKey(i => i.FilmId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasOne(i => i.Series)
                .WithMany()
                .HasForeignKey(i => i.SeriesId)
                .OnDelete(DeleteBehavior.Restrict);

            builder.HasIndex(i => new { i.ListId, i.SortOrder });
        }
    }
}
