import api from '../axiosConfig';
import type { GetFilmWatchlistDto, GetSeriesWatchlistDto, Guid } from '@/types/api';

export const watchlistService = {
  films: () => api.get<GetFilmWatchlistDto[]>('/users/me/film-watchlist').then((r) => r.data),
  addFilm: (filmId: Guid) => api.post(`/users/me/film-watchlist/${filmId}`).then((r) => r.data),
  removeFilm: (filmId: Guid) => api.delete(`/users/me/film-watchlist/${filmId}`).then((r) => r.data),
  series: () => api.get<GetSeriesWatchlistDto[]>('/users/me/series-watchlist').then((r) => r.data),
  addSeries: (seriesId: Guid) => api.post(`/users/me/series-watchlist/${seriesId}`).then((r) => r.data),
  removeSeries: (seriesId: Guid) => api.delete(`/users/me/series-watchlist/${seriesId}`).then((r) => r.data),
};
