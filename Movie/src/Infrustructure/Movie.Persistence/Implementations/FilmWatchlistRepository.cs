using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Content;
using Movie.Persistence.Contexts;
using Movie.Persistence.Implementations.Generics;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Persistence.Implementations
{
    public class FilmWatchlistRepository : Repository<FilmWatchlist>, IFilmWatchlistRepository
    {
        public FilmWatchlistRepository(AppDbContext context) : base(context) { }
    }
}
