using Movie.Domain.Enums;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.StoreItem
{
    public record UpdateStoreItemDto(
        string? Name,
        string? Description,
        string? IconUrl,
        int? Price,
        bool? IsActive,
        bool? IsLimited,
        DateTime? AvailableFrom,
        DateTime? AvailableUntil,
        Rarity? Rarity = null
    );
}
