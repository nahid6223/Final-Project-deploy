using Microsoft.EntityFrameworkCore;
using Movie.Application.Common;
using Movie.Application.Dtos.Common;
using Movie.Application.Dtos.Review;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Content;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Services.Internal.Implementations
{
    public class ReviewService : IReviewService
    {
        private readonly IReviewRepository _reviewRepository;
        private readonly IFilmRepository _filmRepository;
        private readonly ISeriesRepository _seriesRepository;
        private readonly IQuestService _questService;

        public ReviewService(
            IReviewRepository reviewRepository,
            IFilmRepository filmRepository,
            ISeriesRepository seriesRepository,
            IQuestService questService)
        {
            _reviewRepository = reviewRepository;
            _filmRepository = filmRepository;
            _seriesRepository = seriesRepository;
            _questService = questService;
        }

        public async Task<GetReviewDto> CreateOrUpdateAsync(Guid userId, CreateReviewDto dto)
        {
            if (dto.FilmId == null && dto.SeriesId == null)
                throw new InvalidOperationException("FilmId və ya SeriesId-dən biri mütləq göndərilməlidir.");

            if (dto.FilmId != null && dto.SeriesId != null)
                throw new InvalidOperationException("FilmId və SeriesId eyni anda göndərilə bilməz.");

            if (dto.Rating == null && string.IsNullOrWhiteSpace(dto.Comment))
                throw new InvalidOperationException("Ən azı xal (rating) və ya rəy (comment) daxil edilməlidir.");

            if (dto.Rating != null && (dto.Rating < 1 || dto.Rating > 10))
                throw new InvalidOperationException("Xal 1 ilə 10 arasında olmalıdır.");

            Review? existing;

            if (dto.FilmId != null)
            {
                existing = await _reviewRepository.GetAsync(
                    r => r.UserId == userId && r.FilmId == dto.FilmId, enableTracking: true);
            }
            else
            {
                existing = await _reviewRepository.GetAsync(
                    r => r.UserId == userId && r.SeriesId == dto.SeriesId, enableTracking: true);
            }

            Guid reviewId;

            if (existing != null)
            {
                existing.Rating = dto.Rating;
                existing.Comment = dto.Comment;
                _reviewRepository.Update(existing);
                await _reviewRepository.SaveChangesAsync();
                reviewId = existing.Id;
            }
            else
            {
                var review = new Review
                {
                    UserId = userId,
                    FilmId = dto.FilmId,
                    SeriesId = dto.SeriesId,
                    Rating = dto.Rating,
                    Comment = dto.Comment
                };

                await _reviewRepository.AddAsync(review);
                await _reviewRepository.SaveChangesAsync();
                reviewId = review.Id;
            }

            if (dto.FilmId != null)
                await RecalculateFilmRatingAsync(dto.FilmId.Value);
            else
                await RecalculateSeriesRatingAsync(dto.SeriesId!.Value);

            // First-review one-time quest (no-op once already credited).
            await _questService.EvaluateAsync(userId, Movie.Domain.Enums.QuestTriggerType.FirstReview);

            var result = await _reviewRepository.GetByIdAsync(
                reviewId,
                include: q => q.Include(r => r.User).Include(r => r.Film).Include(r => r.Series),
                enableTracking: false);

            return MapToDto(result!);
        }

        public async Task DeleteAsync(Guid reviewId, Guid userId)
        {
            var review = await _reviewRepository.GetByIdAsync(reviewId, enableTracking: true);
            if (review == null)
                throw new KeyNotFoundException("Rəy tapılmadı.");

            if (review.UserId != userId)
                throw new UnauthorizedAccessException("Yalnız öz rəyinizi silə bilərsiniz.");

            var filmId = review.FilmId;
            var seriesId = review.SeriesId;

            _reviewRepository.Delete(review);
            await _reviewRepository.SaveChangesAsync();

            if (filmId != null)
                await RecalculateFilmRatingAsync(filmId.Value);
            else if (seriesId != null)
                await RecalculateSeriesRatingAsync(seriesId.Value);
        }

        // The signed-in user's own review for a single title (or null) — used to
        // pre-fill the "Your Review" editor in the content modal without paging.
        public async Task<GetReviewDto?> GetMineForContentAsync(Guid userId, Guid? filmId, Guid? seriesId)
        {
            if (filmId == null && seriesId == null)
                throw new InvalidOperationException("FilmId və ya SeriesId-dən biri mütləq göndərilməlidir.");

            var review = filmId != null
                ? await _reviewRepository.GetAsync(
                    r => r.UserId == userId && r.FilmId == filmId,
                    include: q => q.Include(r => r.User).Include(r => r.Film).Include(r => r.Series))
                : await _reviewRepository.GetAsync(
                    r => r.UserId == userId && r.SeriesId == seriesId,
                    include: q => q.Include(r => r.User).Include(r => r.Film).Include(r => r.Series));

            return review == null ? null : MapToDto(review);
        }

        public async Task<PagedResultDto<GetReviewDto>> GetByFilmAsync(Guid filmId, int page = 1, int pageSize = 10)
        {
            var reviews = await _reviewRepository.GetAllAsync(
                predicate: r => r.FilmId == filmId,
                include: q => q.Include(r => r.User));

            var allDtos = reviews.OrderByDescending(r => r.CreatedAt).Select(MapToDto).ToList();
            return PaginationHelper.ToPaged(allDtos, page, pageSize);
        }

        public async Task<PagedResultDto<GetReviewDto>> GetBySeriesAsync(Guid seriesId, int page = 1, int pageSize = 10)
        {
            var reviews = await _reviewRepository.GetAllAsync(
                predicate: r => r.SeriesId == seriesId,
                include: q => q.Include(r => r.User));

            var allDtos = reviews.OrderByDescending(r => r.CreatedAt).Select(MapToDto).ToList();
            return PaginationHelper.ToPaged(allDtos, page, pageSize);
        }

        public async Task<PagedResultDto<GetReviewDto>> GetByUserAsync(Guid userId, int page = 1, int pageSize = 10)
        {
            var reviews = await _reviewRepository.GetAllAsync(
                predicate: r => r.UserId == userId,
                include: q => q.Include(r => r.Film).Include(r => r.Series));

            var allDtos = reviews.OrderByDescending(r => r.CreatedAt).Select(MapToDto).ToList();
            return PaginationHelper.ToPaged(allDtos, page, pageSize);
        }

        private async Task RecalculateFilmRatingAsync(Guid filmId)
        {
            var film = await _filmRepository.GetByIdAsync(filmId, enableTracking: true);
            if (film == null) return;

            var ratedReviews = await _reviewRepository.GetAllAsync(
                predicate: r => r.FilmId == filmId && r.Rating != null);

            if (ratedReviews.Any())
            {
                film.ReelRating = Math.Round(ratedReviews.Average(r => r.Rating!.Value), 1);
                film.ReelRatingCount = ratedReviews.Count;
            }
            else
            {
                film.ReelRating = 0;
                film.ReelRatingCount = 0;
            }

            _filmRepository.Update(film);
            await _filmRepository.SaveChangesAsync();
        }

        private async Task RecalculateSeriesRatingAsync(Guid seriesId)
        {
            var series = await _seriesRepository.GetByIdAsync(seriesId, enableTracking: true);
            if (series == null) return;

            var ratedReviews = await _reviewRepository.GetAllAsync(
                predicate: r => r.SeriesId == seriesId && r.Rating != null);

            if (ratedReviews.Any())
            {
                series.ReelRating = Math.Round(ratedReviews.Average(r => r.Rating!.Value), 1);
                series.ReelRatingCount = ratedReviews.Count;
            }
            else
            {
                series.ReelRating = 0;
                series.ReelRatingCount = 0;
            }

            _seriesRepository.Update(series);
            await _seriesRepository.SaveChangesAsync();
        }

        private static GetReviewDto MapToDto(Review r) => new(
            r.Id,
            r.UserId,
            r.User?.UserName ?? string.Empty,
            r.User?.ProfilePictureUrl,
            r.FilmId,
            r.Film?.Title,
            r.SeriesId,
            r.Series?.Title,
            r.Film?.PosterUrl ?? r.Series?.PosterUrl,
            r.Rating,
            r.Comment,
            r.CreatedAt
        );
    }
}
