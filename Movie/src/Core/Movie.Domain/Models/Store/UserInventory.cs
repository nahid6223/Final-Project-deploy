using Movie.Domain.Models.Common;
using Movie.Domain.Models.Identity;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Domain.Models.Store
{
    public class UserInventory : BaseEntity
    {
        public Guid UserId { get; set; }
        public AppUser User { get; set; }

        public Guid StoreItemId { get; set; }
        public StoreItem StoreItem { get; set; }

        public DateTime PurchasedAt { get; set; }
        public bool IsEquipped { get; set; } = false;
    }
}
