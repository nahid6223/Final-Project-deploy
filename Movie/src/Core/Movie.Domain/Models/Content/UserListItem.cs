using System;
using Movie.Domain.Models.Common;

namespace Movie.Domain.Models.Content
{
    /// <summary>An entry in a <see cref="UserList"/>. Exactly one of FilmId/SeriesId is set.
    /// AddedAt is BaseEntity.CreatedAt; SortOrder drives manual reordering.</summary>
    public class UserListItem : BaseEntity
    {
        public Guid ListId { get; set; }
        public UserList List { get; set; } = null!;

        public Guid? FilmId { get; set; }
        public Film? Film { get; set; }

        public Guid? SeriesId { get; set; }
        public Series? Series { get; set; }

        public int SortOrder { get; set; }
    }
}
