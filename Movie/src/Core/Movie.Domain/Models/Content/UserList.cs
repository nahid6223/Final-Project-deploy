using System;
using System.Collections.Generic;
using Movie.Domain.Models.Common;
using Movie.Domain.Models.Identity;

namespace Movie.Domain.Models.Content
{
    /// <summary>A user-curated list of films/series (Spotify-playlist style).
    /// Public-by-link: anyone with the id can view; only the owner can edit.</summary>
    public class UserList : BaseEntity
    {
        public Guid UserId { get; set; }          // owner
        public AppUser User { get; set; } = null!;

        public string Name { get; set; } = null!;
        public string? Description { get; set; }
        public string? CoverImageUrl { get; set; } // falls back to first item's poster when null

        public ICollection<UserListItem> Items { get; set; } = new List<UserListItem>();
    }
}
