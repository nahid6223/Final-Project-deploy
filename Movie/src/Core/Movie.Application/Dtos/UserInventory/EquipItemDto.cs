using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.UserInventory
{
    public record EquipItemDto(
         Guid UserId,
         Guid UserInventoryId
     );
}
