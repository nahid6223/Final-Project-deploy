-- ============================================================================
-- REEL production reseed — STEP 2: CLEANUP (run AFTER 01_backup.sql verified OK)
-- ----------------------------------------------------------------------------
-- Deletes all catalog content (Films, Series, Actors) and every row in tables
-- with a FK into them, in dependency order (children first). Wrapped in a single
-- transaction with XACT_ABORT so ANY failure rolls the whole thing back — you end
-- up either fully clean or unchanged, never half-deleted.
--
-- Derived from the actual EF model (AppDbContext), not the table names guessed in
-- the request. Notable corrections:
--   * Junctions are FilmCasts / SeriesCasts (there is no "FilmActor" table) and
--     FilmCategories / SeriesCategories for genres.
--   * Duels reference films via FilmAId, FilmBId AND WinnerFilmId; Tournaments via
--     WinnerFilmId  -> chain: DuelVotes -> Duels -> Tournaments.
--   * WatchRoom (Watch Together) has FilmId/EpisodeId FKs -> clear
--     WatchRoomParticipants -> WatchRooms too.
--
-- USER-DATA WARNING: the marked (*) tables are user-generated content/history, not
-- catalog data. They are deleted because a FK to Film/Series/Episode forces it (or
-- because you listed them). If you want to KEEP any, comment out that DELETE — the
-- FK-safe order still holds as long as you don't uncomment a parent above a child.
-- ============================================================================
SET NOCOUNT ON;
SET XACT_ABORT ON;
-- Films/Actors/Reviews have unique FILTERED indexes; DML with QUOTED_IDENTIFIER OFF
-- (sqlcmd's default) fails with Msg 1934. Force it ON.
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;

BEGIN TRANSACTION;

    -- ---- Duel / tournament bracket (all reference Film) ----
    DELETE FROM DuelVotes;               -- * user votes  (-> Duels)
    DELETE FROM Duels;                   --   (-> Tournaments, Films)
    DELETE FROM Tournaments;             --   (-> Films.WinnerFilmId)

    -- ---- Weekly movie voting (reference Film) ----
    DELETE FROM WeeklyMovieVotes;        -- * user votes
    DELETE FROM WeeklyMovieResults;      --   (WinnerFilmId)

    -- ---- Watch history (Film + Episode) ----
    DELETE FROM WatchHistories;          -- * user watch history

    -- ---- Reviews (Film + Series) ----
    DELETE FROM Reviews;                 -- * user reviews

    -- ---- Watchlists (Film + Series) ----
    DELETE FROM FilmWatchlists;          -- * user watchlist
    DELETE FROM SeriesWatchlists;        -- * user watchlist

    -- ---- Custom lists (items reference Film/Series; lists per request) ----
    DELETE FROM UserListItems;           -- * items in user lists (-> Film/Series)
    DELETE FROM UserLists;               -- * the user lists themselves (per request; no FK to catalog)

    -- ---- Watch Together rooms (Film + Episode) ----
    DELETE FROM WatchRoomParticipants;   -- * (-> WatchRooms)
    DELETE FROM WatchRooms;              -- * (-> Films / Episodes)

    -- ---- Content junctions (genres + cast) ----
    DELETE FROM FilmCategories;          --   (-> Film)
    DELETE FROM SeriesCategories;        --   (-> Series)
    DELETE FROM FilmCasts;               --   (-> Film, Actor)   [the real "FilmActor"]
    DELETE FROM SeriesCasts;             --   (-> Series, Actor)

    -- ---- Series structure ----
    DELETE FROM Episodes;                --   (-> Season)
    DELETE FROM Seasons;                 --   (-> Series)

    -- ---- Parents ----
    DELETE FROM Films;                   -- includes any "Coming Soon" / test films
    DELETE FROM Series;
    DELETE FROM Actors;

    -- Sanity check: everything above must be empty now.
    DECLARE @remaining INT =
        (SELECT COUNT(*) FROM Films)  + (SELECT COUNT(*) FROM Series)
      + (SELECT COUNT(*) FROM Actors) + (SELECT COUNT(*) FROM FilmCasts)
      + (SELECT COUNT(*) FROM FilmCategories);
    IF (@remaining <> 0)
    BEGIN
        RAISERROR('Cleanup left %d catalog rows behind — rolling back.', 16, 1, @remaining);
        ROLLBACK TRANSACTION;
        RETURN;
    END

COMMIT TRANSACTION;
PRINT 'Cleanup complete — catalog is empty. Safe to run the reseed import.';
