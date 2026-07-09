using Movie.Domain.Models.Common;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Domain.Models.Content
{
    public class Category : BaseEntity
    {
        public string Name { get; set; }
        public string? Description { get; set; }
        public string? Slug { get; set; }

        public ICollection<FilmCategory> FilmCategories { get; set; } = new List<FilmCategory>();
        public ICollection<SeriesCategory> SeriesCategories { get; set; } = new List<SeriesCategory>();
    }
}
