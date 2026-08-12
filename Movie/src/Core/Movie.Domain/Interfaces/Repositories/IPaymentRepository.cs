using Movie.Domain.Interfaces.Repositories.Generics;
using Movie.Domain.Models.Billing;

namespace Movie.Domain.Interfaces.Repositories
{
    public interface IPaymentRepository : IRepository<Payment>
    {
    }
}
