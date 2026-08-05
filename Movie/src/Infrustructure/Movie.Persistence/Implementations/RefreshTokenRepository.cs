using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Identity;
using Movie.Persistence.Contexts;
using Movie.Persistence.Implementations.Generics;

namespace Movie.Persistence.Implementations
{
    public class RefreshTokenRepository : Repository<RefreshToken>, IRefreshTokenRepository
    {
        public RefreshTokenRepository(AppDbContext context) : base(context) { }
    }
}
