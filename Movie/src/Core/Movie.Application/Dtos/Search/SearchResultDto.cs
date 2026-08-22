using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Dtos.Search
{
    public record SearchResultDto(
    List<FilmSearchItemDto> Films,
    List<SeriesSearchItemDto> Series,
    List<UserSearchItemDto> Users,
    List<GroupSearchItemDto> Groups,
    List<ActorSearchItemDto> Actors
);

    public record FilmSearchItemDto(Guid Id, string Title, string? PosterUrl, DateTime ReleaseDate);
    public record SeriesSearchItemDto(Guid Id, string Title, string? PosterUrl);
    public record UserSearchItemDto(Guid Id, string Username, string? ProfilePictureUrl);
    public record GroupSearchItemDto(Guid Id, string Name, string? IconUrl, int MemberCount);
    public record ActorSearchItemDto(Guid Id, string FullName, string? PhotoUrl);
}
