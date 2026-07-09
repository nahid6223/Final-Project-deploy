using Movie.Domain.Models.Common;
using Movie.Domain.Models.Content;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Domain.Models.Duel
{
    public class Tournament : BaseEntity
    {
        public string Name { get; set; }              // "2026-cı il Fevral Ayının Filmi"
        public DateTime StartDate { get; set; }
        public DateTime EndDate { get; set; }
        public int TotalFilms { get; set; }             // 100

        public Guid? WinnerFilmId { get; set; }
        public Film? WinnerFilm { get; set; }

        public ICollection<Duel> Duels { get; set; } = new List<Duel>();
    }
}
