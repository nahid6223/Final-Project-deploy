using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Billing;
using Movie.Persistence.Contexts;
using Movie.Persistence.Implementations.Generics;

namespace Movie.Persistence.Implementations
{
    public class PaymentRepository : Repository<Payment>, IPaymentRepository
    {
        public PaymentRepository(AppDbContext context) : base(context)
        {
        }
    }
}
