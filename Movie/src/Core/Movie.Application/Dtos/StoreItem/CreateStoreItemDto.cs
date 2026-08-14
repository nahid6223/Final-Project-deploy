using Movie.Domain.Enums;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.StoreItem
{
    public record CreateStoreItemDto(
        string Name,
        string? Description,
        string? IconUrl,
        int Price,
        StoreItemType Type,
        bool IsLimited,
        DateTime? AvailableFrom,
        DateTime? AvailableUntil,
        Rarity Rarity = Rarity.Common
    );
}
