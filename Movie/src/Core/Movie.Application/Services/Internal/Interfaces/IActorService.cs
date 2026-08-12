using Movie.Application.Dtos.Actor;
using Movie.Application.Dtos.Common;
using Movie.Domain.Enums;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface IActorService
    {
        Task<PagedResultDto<ActorListItemDto>> GetAllAsync(
            Gender? gender = null,
            bool? hasWonOscar = null,
            bool? isAlive = null,
            string? sortBy = null,
            string? search = null,
            int page = 1,
            int pageSize = 20);
        Task<GetActorDto?> GetByIdAsync(Guid id);
        Task<GetActorDto> CreateAsync(CreateActorDto dto);
        Task UpdateAsync(Guid id, UpdateActorDto dto);
        Task DeleteAsync(Guid id);

        Task AddCastToFilmAsync(Guid filmId, AddCastDto dto);
        Task RemoveCastFromFilmAsync(Guid filmId, Guid actorId);
        Task<List<CastMemberDto>> GetFilmCastAsync(Guid filmId);

        Task AddCastToSeriesAsync(Guid seriesId, AddCastDto dto);
        Task RemoveCastFromSeriesAsync(Guid seriesId, Guid actorId);
        Task<List<CastMemberDto>> GetSeriesCastAsync(Guid seriesId);
    }
}
