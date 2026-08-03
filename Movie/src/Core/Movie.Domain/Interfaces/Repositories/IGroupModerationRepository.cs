using Movie.Domain.Interfaces.Repositories.Generics;
using Movie.Domain.Models.Social;

namespace Movie.Domain.Interfaces.Repositories
{
    public interface IGroupReportRepository : IRepository<GroupReport> { }
    public interface IGroupWarningRepository : IRepository<GroupWarning> { }
    public interface IGroupBanRepository : IRepository<GroupBan> { }
}
