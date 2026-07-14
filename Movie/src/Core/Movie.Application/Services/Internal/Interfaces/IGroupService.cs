using Movie.Application.Dtos.Group;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface IGroupService
    {
        Task<List<GetGroupDto>> GetAllAsync();
        Task<GetGroupDto> GetByIdAsync(Guid id);
        Task<GetGroupDto> CreateAsync(CreateGroupDto dto);
        Task<GetGroupDto> UpdateAsync(Guid id, UpdateGroupDto dto);
        Task DeleteAsync(Guid id);
    }
}
