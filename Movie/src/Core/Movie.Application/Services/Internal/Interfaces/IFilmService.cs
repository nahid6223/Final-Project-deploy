using Movie.Application.Dtos.Common;
using Movie.Application.Dtos.Film;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Interfaces
{
    public interface IFilmService
    {
        Task<PagedResultDto<GetFilmDto>> GetAllAsync(Guid? categoryId = null, string? sortBy = null, Guid? countryId = null, double? minRating = null, int page = 1, int pageSize = 25, Guid? userId = null, bool hideWatched = false, string? search = null);
        Task<GetFilmDto?> GetByIdAsync(Guid id);
        Task<GetFilmDto> CreateAsync(CreateFilmDto dto);
        Task UpdateAsync(Guid id, UpdateFilmDto dto);
        Task DeleteAsync(Guid id);
        Task<List<SimilarFilmDto>> GetSimilarAsync(Guid filmId);
        Task<CollectionDto?> GetCollectionAsync(Guid filmId);
    }
}