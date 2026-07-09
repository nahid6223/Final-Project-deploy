using Movie.Domain.Models.Common;
using Movie.Domain.Models.Content;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Domain.Models.Duel
{
    public class Duel : BaseEntity
    {
        public Guid TournamentId { get; set; }          // ← yeni əlaqə
        public Tournament Tournament { get; set; }       // ← yeni

        public Guid FilmAId { get; set; }
        public Film FilmA { get; set; }

        public Guid FilmBId { get; set; }
        public Film FilmB { get; set; }

        public int RoundNumber { get; set; }             // 1=100-lük, 2=50-lik, 3=25-lik...
        public int PositionInRound { get; set; }         // ← yeni: bracket-də neçənci cütdür (1, 2, 3...)

        public DateTime StartDate { get; set; }
        public DateTime EndDate { get; set; }

        public Guid? WinnerFilmId { get; set; }
        public Film? WinnerFilm { get; set; }

        public ICollection<DuelVote> Votes { get; set; } = new List<DuelVote>();
    }
}
