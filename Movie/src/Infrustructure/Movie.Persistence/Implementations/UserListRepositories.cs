using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Content;
using Movie.Persistence.Contexts;
using Movie.Persistence.Implementations.Generics;

namespace Movie.Persistence.Implementations
{
    public class UserListRepository : Repository<UserList>, IUserListRepository
    {
        public UserListRepository(AppDbContext context) : base(context) { }
    }

    public class UserListItemRepository : Repository<UserListItem>, IUserListItemRepository
    {
        public UserListItemRepository(AppDbContext context) : base(context) { }
    }
}
