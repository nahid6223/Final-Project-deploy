using Movie.Domain.Interfaces.Repositories.Generics;
using Movie.Domain.Models.Voting;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Domain.Interfaces.Repositories
{
    public interface IWeeklyMovieResultRepository : IRepository<WeeklyMovieResult>
    {
    }
}
