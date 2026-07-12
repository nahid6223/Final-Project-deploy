using Movie.Domain.Enums;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.UserInventory
{
    public record GetUserInventoryDto(
        Guid Id,
        Guid StoreItemId,
        string StoreItemName,
        StoreItemType StoreItemType,
        DateTime PurchasedAt,
        bool IsEquipped
    );
}
