using Microsoft.EntityFrameworkCore;
using Movie.Application.Common;
using Movie.Application.Dtos.Common;
using Movie.Application.Dtos.Group;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Social;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Implementations
{
    public class GroupService : IGroupService
    {
        private readonly IGroupRepository _groupRepository;
        private readonly IGroupMemberService _groupMemberService;

        public GroupService(IGroupRepository groupRepository, IGroupMemberService groupMemberService)
        {
            _groupRepository = groupRepository;
            _groupMemberService = groupMemberService;
        }

        public async Task<PagedResultDto<GetGroupDto>> GetAllAsync(int page = 1, int pageSize = 20)
        {
            var groups = await _groupRepository.GetAllAsync(
                include: q => q.Include(g => g.CreatedByUser)
                                .Include(g => g.GroupMembers),
                enableTracking: false);

            var allDtos = groups.Select(MapToDto).ToList();
            return PaginationHelper.ToPaged(allDtos, page, pageSize);
        }

        public async Task<GetGroupDto> GetByIdAsync(Guid id)
        {
            var group = await _groupRepository.GetByIdAsync(
                id,
                include: q => q.Include(g => g.CreatedByUser)
                                .Include(g => g.GroupMembers),
                enableTracking: false);

            if (group is null)
                throw new KeyNotFoundException("Qrup tapılmadı.");

            return MapToDto(group);
        }

        public async Task<GetGroupDto> CreateAsync(CreateGroupDto dto)
        {
            var group = new Group
            {
                Name = dto.Name,
                Description = dto.Description,
                IconUrl = dto.IconUrl,
                CreatedByUserId = dto.CreatedByUserId
            };

            await _groupRepository.AddAsync(group);
            await _groupRepository.SaveChangesAsync();

            await _groupMemberService.AddOwnerAsync(group.Id, dto.CreatedByUserId);

            return await GetByIdAsync(group.Id);
        }

        public async Task<GetGroupDto> UpdateAsync(Guid id, UpdateGroupDto dto)
        {
            var group = await _groupRepository.GetByIdAsync(id, enableTracking: true);

            if (group is null)
                throw new KeyNotFoundException("Qrup tapılmadı.");

            if (dto.Name != null) group.Name = dto.Name;
            if (dto.Description != null) group.Description = dto.Description;
            if (dto.IconUrl != null) group.IconUrl = dto.IconUrl;

            _groupRepository.Update(group);
            await _groupRepository.SaveChangesAsync();

            return await GetByIdAsync(group.Id);
        }

        public async Task DeleteAsync(Guid id)
        {
            var group = await _groupRepository.GetByIdAsync(id, enableTracking: true);

            if (group is null)
                throw new KeyNotFoundException("Qrup tapılmadı.");

            _groupRepository.Delete(group);
            await _groupRepository.SaveChangesAsync();
        }

        private static GetGroupDto MapToDto(Group g) => new(
            g.Id,
            g.Name,
            g.Description,
            g.IconUrl,
            g.CreatedByUserId,
            g.CreatedByUser?.UserName ?? string.Empty,
            g.GroupMembers?.Count ?? 0,
            g.CreatedAt
        );
    }
}
