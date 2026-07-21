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
        Task<List<GetFilmDto>> GetAllAsync(Guid? categoryId = null, string? sortBy = null);
        Task<GetFilmDto?> GetByIdAsync(Guid id);
        Task<GetFilmDto> CreateAsync(CreateFilmDto dto);
        Task UpdateAsync(Guid id, UpdateFilmDto dto);
        Task DeleteAsync(Guid id);
        Task<List<SimilarFilmDto>> GetSimilarAsync(Guid filmId);
    }
}
