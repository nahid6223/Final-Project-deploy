using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Duel;
using Movie.Persistence.Contexts;
using Movie.Persistence.Implementations.Generics;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Persistence.Implementations
{
    public class DuelVoteRepository : Repository<DuelVote>, IDuelVoteRepository
    {
        public DuelVoteRepository(AppDbContext context) : base(context)
        {
        }
    }
}
