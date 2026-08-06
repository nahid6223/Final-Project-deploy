using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Gamification;
using Movie.Persistence.Contexts;
using Movie.Persistence.Implementations.Generics;

namespace Movie.Persistence.Implementations
{
    public class QuestRepository : Repository<Quest>, IQuestRepository
    {
        public QuestRepository(AppDbContext context) : base(context)
        {
        }
    }
}
