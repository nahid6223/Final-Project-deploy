using Movie.Domain.Interfaces.Repositories.Generics;
using Movie.Domain.Models.Identity;

namespace Movie.Domain.Interfaces.Repositories
{
    public interface IRefreshTokenRepository : IRepository<RefreshToken> { }
}
