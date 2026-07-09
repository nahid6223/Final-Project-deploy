using Movie.Domain.Models.Common;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Domain.Models.Content
{
    public class Country : BaseEntity
    {
        public string Name { get; set; }
        public string?  Code { get; set; }
        public string? FlagUrl { get; set; }
        public double? Latitude { get; set; }
        public double? Longitude { get; set; }

        public ICollection<Film> Films { get; set; } = new List<Film>();
        public ICollection<Series> Series { get; set; } = new List<Series>();
    }
}
