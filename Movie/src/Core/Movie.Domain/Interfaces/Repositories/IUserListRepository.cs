using Movie.Domain.Interfaces.Repositories.Generics;
using Movie.Domain.Models.Content;

namespace Movie.Domain.Interfaces.Repositories
{
    public interface IUserListRepository : IRepository<UserList> { }

    public interface IUserListItemRepository : IRepository<UserListItem> { }
}
