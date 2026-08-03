using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Social;
using Movie.Persistence.Contexts;
using Movie.Persistence.Implementations.Generics;

namespace Movie.Persistence.Implementations
{
    public class GroupReportRepository : Repository<GroupReport>, IGroupReportRepository
    {
        public GroupReportRepository(AppDbContext context) : base(context) { }
    }

    public class GroupWarningRepository : Repository<GroupWarning>, IGroupWarningRepository
    {
        public GroupWarningRepository(AppDbContext context) : base(context) { }
    }

    public class GroupBanRepository : Repository<GroupBan>, IGroupBanRepository
    {
        public GroupBanRepository(AppDbContext context) : base(context) { }
    }
}
