using Movie.Domain.Enums;
using Movie.Domain.Models.Common;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Domain.Models.Content
{
    public class Actor : BaseEntity
    {

        public string FullName { get; set; } = null!;
        public string? PhotoUrl { get; set; }
        public string? Bio { get; set; }
        public DateTime? DateOfBirth { get; set; }
        public DateTime? DateOfDeath { get; set; }
        public string? CountryName { get; set; }
        public Gender? Gender { get; set; }
        public bool HasWonOscar { get; set; } = false;

        public ICollection<FilmCast> FilmCasts { get; set; } = new List<FilmCast>();
        public ICollection<SeriesCast> SeriesCasts { get; set; } = new List<SeriesCast>();
    }
}
