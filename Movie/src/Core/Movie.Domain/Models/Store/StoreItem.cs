using Movie.Domain.Enums;
using Movie.Domain.Models.Common;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Domain.Models.Store
{
    public class StoreItem : BaseEntity
    {
        public string Name { get; set; }
        public string? Description { get; set; }
        public string? IconUrl { get; set; }
        public int Price { get; set; }
        public StoreItemType Type { get; set; }

        /// <summary>Cosmetic rarity tier (Common..Legendary), admin-set. Defaults to Common.</summary>
        public Rarity Rarity { get; set; } = Rarity.Common;

        public bool IsActive { get; set; } = true;

        public bool IsLimited { get; set; } = false;
        public DateTime? AvailableFrom { get; set; }
        public DateTime? AvailableUntil { get; set; }

        /// <summary>
        /// When true this item is NOT purchasable with tokens — it is granted automatically as a
        /// subscription perk (e.g. the exclusive Pro Plus profile frame) and revoked on downgrade.
        /// </summary>
        public bool IsSubscriptionExclusive { get; set; } = false;
    }
}
