using Microsoft.EntityFrameworkCore;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Domain.Enums;
using Movie.Domain.Models.Content;
using Movie.Domain.Models.Gamification;
using Movie.Persistence.Contexts;

namespace Movie.API.Seeding
{
    /// <summary>
    /// Idempotent, data-only seeds for reference tables (Countries, Categories).
    /// Each table is topped up by name: only entries whose Name is not already present are
    /// inserted (case-insensitive), so existing rows referenced by Films/Series are preserved
    /// and the seed is safe to run on every startup.
    ///
    /// Country coordinates are centroids/interior points chosen so the Map/Globe feature's
    /// authoritative point-in-polygon match resolves each country to its own atlas polygon
    /// (see reel-frontend worldGeo.ts). Names use full English forms; the globe's coordinate
    /// match makes them robust to atlas abbreviations ("Dem. Rep. Congo" etc.). A handful of
    /// enclave/island microstates that have no distinct polygon in the 110m world atlas
    /// (Monaco, San Marino, Vatican City, Singapore, Andorra, Liechtenstein) are seeded with
    /// null coordinates so they cannot hijack the surrounding country's polygon on the globe.
    /// </summary>
    public static class DataSeeder
    {
        public static async Task SeedReferenceDataAsync(IServiceProvider services)
        {
            using var scope = services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

            await SeedCountriesAsync(db);
            await SeedCategoriesAsync(db);
            await SeedQuestsAsync(db);

            // One-time, self-guarding data corrections (see method). Kept separate from the
            // recurring top-up seeds above.
            await ApplyOneTimeFixesAsync(db);

            // No-backfill baseline: record already-satisfied quests for existing users as UNCREDITED
            // so shipping the feature never retroactively pays out. Self-guards to run once.
            var questService = scope.ServiceProvider.GetRequiredService<IQuestService>();
            await questService.RunBaselineAsync();
        }

        /// <summary>
        /// Idempotent quest-definition seed. Matches existing rows by Title (Titles are unique and encode
        /// the tier threshold, e.g. "Countries unlocked ×10"): missing quests are inserted, and the mutable
        /// definition fields of existing quests are reconciled in place — crucially keeping each row's Id,
        /// so all <c>UserQuestProgress</c> FKs and their reached/claimed state are preserved.
        ///
        /// The Countries/Films/Series tiered tracks are generated dynamically up to the real catalog size
        /// (see <see cref="BuildTierSteps"/>), so the top tier is "unlock every country / watch every film /
        /// complete every series". Because this runs every startup and tops up by Title, GROWING the catalog
        /// and restarting adds the new higher tiers automatically. A SHRINKING catalog leaves a now-too-high
        /// tier in place harmlessly (it just becomes unreachable); it is never deleted here because it may
        /// already carry user progress.
        /// </summary>
        private static async Task SeedQuestsAsync(AppDbContext db)
        {
            var countriesMax = await db.Countries.CountAsync();
            var filmsMax = await db.Films.CountAsync(f => !f.IsDeleted);
            var seriesMax = await db.Series.CountAsync(s => !s.IsDeleted);

            var quests = BuildQuestSeed(countriesMax, filmsMax, seriesMax);

            var existing = await db.Quests.ToListAsync();
            var byTitle = existing.ToDictionary(q => q.Title, q => q, StringComparer.OrdinalIgnoreCase);

            var toAdd = new List<Quest>();
            foreach (var q in quests)
            {
                if (byTitle.TryGetValue(q.Title, out var row))
                {
                    // Reconcile definition-only fields (never touches Id / TriggerType / TierThreshold, so
                    // progress rows stay valid). Re-tuned tier rewards take effect on the next claim.
                    row.Description = q.Description;
                    row.TokenReward = q.TokenReward;
                    row.Icon = q.Icon;
                    row.SortOrder = q.SortOrder;
                }
                else
                {
                    toAdd.Add(q);
                }
            }

            if (toAdd.Count > 0) db.Quests.AddRange(toAdd);
            await db.SaveChangesAsync(); // EF emits UPDATEs only for rows whose fields actually changed.
        }

        /// <summary>The canonical quest set. Tiered Countries/Films/Series tracks are generated up to the
        /// current catalog sizes (<paramref name="countriesMax"/> / <paramref name="filmsMax"/> /
        /// <paramref name="seriesMax"/>); Followers keeps its fixed coarse tiers.</summary>
        private static List<Quest> BuildQuestSeed(int countriesMax, int filmsMax, int seriesMax)
        {
            var list = new List<Quest>();

            // ---- One-time ----
            Quest One(string title, string desc, QuestTriggerType trigger, int reward, string icon, int sort) => new()
            {
                Id = Guid.NewGuid(), Title = title, Description = desc, Type = QuestType.OneTime,
                TriggerType = trigger, TierThreshold = null, TokenReward = reward, Icon = icon, SortOrder = sort
            };
            list.Add(One("Welcome aboard", "Log in for the first time", QuestTriggerType.FirstLogin, 20, "👋", 1));
            list.Add(One("Picture perfect", "Set both a bio and a profile picture", QuestTriggerType.CompleteProfile, 40, "🪞", 2));
            list.Add(One("Critic's debut", "Write your first review", QuestTriggerType.FirstReview, 30, "✍️", 3));
            list.Add(One("Saved for later", "Add your first title to a watchlist", QuestTriggerType.FirstWatchlist, 20, "🔖", 4));
            list.Add(One("Curator", "Create your first custom list", QuestTriggerType.FirstList, 30, "📃", 5));
            list.Add(One("Founder", "Create your first group", QuestTriggerType.FirstGroup, 40, "🏠", 6));
            list.Add(One("Say hello", "Post your first message in a group", QuestTriggerType.FirstComment, 25, "💬", 7));
            list.Add(One("Become Pro", "Subscribe to the Pro plan", QuestTriggerType.BecamePro, 200, "⭐", 8));
            list.Add(One("Become Pro Plus", "Subscribe to the Pro Plus plan", QuestTriggerType.BecameProPlus, 400, "💎", 9));

            // ---- Tiered (one row per tier; SortOrder groups the cards) ----
            void Tiers(QuestTriggerType trigger, string noun, string icon, int sort, (int threshold, int reward)[] tiers)
            {
                foreach (var (threshold, reward) in tiers)
                    list.Add(new Quest
                    {
                        Id = Guid.NewGuid(),
                        Title = $"{noun} ×{threshold}",
                        Description = $"Reach {threshold}",
                        Type = QuestType.Tiered,
                        TriggerType = trigger,
                        TierThreshold = threshold,
                        TokenReward = reward,
                        Icon = icon,
                        SortOrder = sort
                    });
            }
            // Fine progressive tiers (1, then every 5) up to the real catalog max — see BuildTierSteps.
            Tiers(QuestTriggerType.CountriesUnlocked, "Countries unlocked", "🌍", 10, BuildTierSteps(countriesMax));
            // Followers keeps its original coarse tiers (deliberately unchanged).
            Tiers(QuestTriggerType.FollowersGained, "Followers", "👥", 20,
                new[] { (1, 30), (10, 80), (50, 200) });
            Tiers(QuestTriggerType.FilmsWatched, "Films watched", "🎬", 30, BuildTierSteps(filmsMax));
            Tiers(QuestTriggerType.SeriesCompleted, "Series completed", "📺", 40, BuildTierSteps(seriesMax));

            // ---- Repeatable ----
            list.Add(new Quest
            {
                Id = Guid.NewGuid(),
                Title = "Weekly Winner",
                Description = "Watch this week's Weekly Vote winner",
                Type = QuestType.Repeatable,
                TriggerType = QuestTriggerType.WeeklyWinnerWatch,
                TierThreshold = null,
                TokenReward = 25,
                Icon = "🏆",
                SortOrder = 1
            });

            return list;
        }

        /// <summary>
        /// Progressive tier thresholds for a tiered track: 1, then every multiple of 5 up to
        /// <paramref name="max"/>, and finally exactly <paramref name="max"/> if it isn't already a
        /// multiple of 5 (so the last tier lands on the real maximum without overshooting). Reward ramps
        /// linearly by tier position: 20 + 10·index (e.g. 20, 30, 40, …). Returns empty for max &lt; 1.
        /// </summary>
        private static (int threshold, int reward)[] BuildTierSteps(int max)
        {
            var thresholds = new List<int>();
            if (max >= 1) thresholds.Add(1);
            for (var t = 5; t <= max; t += 5) thresholds.Add(t);
            if (max > 1 && thresholds[thresholds.Count - 1] != max) thresholds.Add(max); // exact final tier

            return thresholds.Select((th, i) => (th, 20 + 10 * i)).ToArray();
        }

        private static async Task SeedCountriesAsync(AppDbContext db)
        {
            var countries = BuildCountrySeed();

            // Top up: insert only countries whose Name is not already present (case-insensitive),
            // leaving existing rows (and any Films/Series that reference them) untouched.
            var existing = new HashSet<string>(
                await db.Countries.Select(c => c.Name).ToListAsync(),
                StringComparer.OrdinalIgnoreCase);

            var toAdd = countries.Where(c => !existing.Contains(c.Name)).ToList();
            if (toAdd.Count == 0) return;

            db.Countries.AddRange(toAdd);
            await db.SaveChangesAsync();
        }

        /// <summary>The canonical country reference set (name, ISO alpha-2, centroid lat/lng).</summary>
        private static List<Country> BuildCountrySeed()
        {
            // Local factory. Id set explicitly (matches the existing StoreItem seed style);
            // CreatedAt is stamped by AppDbContext.SaveChangesAsync.
            static Country C(string name, string code, double? lat, double? lng) => new()
            {
                Id = Guid.NewGuid(),
                Name = name,
                Code = code,
                Latitude = lat,
                Longitude = lng
            };

            return new List<Country>
            {
                C("Afghanistan", "AF", 34.8285, 67.768),
                C("Albania", "AL", 41.2272, 20.1289),
                C("Algeria", "DZ", 29.6657, 3.0163),
                C("Andorra", "AD", null, null),
                C("Angola", "AO", -10.9384, 17.3792),
                C("Antigua and Barbuda", "AG", 17.08, -61.8),
                C("Argentina", "AR", -37.0168, -65.085),
                C("Armenia", "AM", 39.9455, 45.3106),
                C("Australia", "AU", -23.804, 133.2458),
                C("Austria", "AT", 47.6447, 13.4844),
                C("Azerbaijan", "AZ", 40.3734, 47.4056),
                C("Bahamas", "BS", 24.5323, -77.9457),
                C("Bahrain", "BH", 26.03, 50.55),
                C("Bangladesh", "BD", 23.3988, 90.6112),
                C("Barbados", "BB", 13.18, -59.55),
                C("Belarus", "BY", 53.3758, 28.2213),
                C("Belgium", "BE", 50.632, 4.582),
                C("Belize", "BZ", 17.417, -88.63),
                C("Benin", "BJ", 9.8085, 2.3271),
                C("Bhutan", "BT", 27.4678, 90.6155),
                C("Bolivia", "BO", -16.6451, -64.1489),
                C("Bosnia and Herzegovina", "BA", 44.1545, 17.8717),
                C("Botswana", "BW", -22.4766, 24.4714),
                C("Brazil", "BR", -9.6564, -56.9262),
                C("Brunei", "BN", 4.7435, 114.9986),
                C("Bulgaria", "BG", 42.8939, 24.6874),
                C("Burkina Faso", "BF", 12.1115, -1.9164),
                C("Burundi", "BI", -3.2336, 30.0422),
                C("Cambodia", "KH", 12.6413, 104.8952),
                C("Cameroon", "CM", 6.9062, 13.1688),
                C("Canada", "CA", 56.4025, -90.7429),
                C("Cape Verde", "CV", 15.95, -23.95),
                C("Central African Republic", "CF", 6.2943, 20.7032),
                C("Chad", "TD", 12.9957, 17.996),
                C("Chile", "CL", -37.9573, -71.424),
                C("China", "CN", 37.307, 105.6684),
                C("Colombia", "CO", 4.4907, -72.6531),
                C("Comoros", "KM", -11.65, 43.33),
                C("Costa Rica", "CR", 9.8222, -84.1618),
                C("Croatia", "HR", 45.0284, 16.333),
                C("Cuba", "CU", 21.7228, -79.733),
                C("Cyprus", "CY", 35.0245, 33.2445),
                C("Czech Republic", "CZ", 49.7786, 15.8482),
                C("Democratic Republic of the Congo", "CD", -3.8367, 23.0013),
                C("Denmark", "DK", 56.2781, 9.6231),
                C("Djibouti", "DJ", 11.8006, 42.5221),
                C("Dominica", "DM", 15.42, -61.37),
                C("Dominican Republic", "DO", 18.7259, -70.4937),
                C("East Timor", "TL", -8.7453, 125.9055),
                C("Ecuador", "EC", -1.637, -78.7048),
                C("Egypt", "EG", 28.1042, 31.6382),
                C("El Salvador", "SV", 13.8544, -88.9203),
                C("Equatorial Guinea", "GQ", 1.5896, 10.0696),
                C("Eritrea", "ER", 14.712, 39.5884),
                C("Estonia", "EE", 58.6054, 25.9257),
                C("Eswatini", "SZ", -26.4201, 31.437),
                C("Ethiopia", "ET", 8.9835, 39.2091),
                C("Fiji", "FJ", -17.78, 178),
                C("Finland", "FI", 64.919, 25.8087),
                C("France", "FR", 47.0045, 3.3),
                C("Gabon", "GA", -0.3375, 11.8913),
                C("Gambia", "GM", 13.5016, -15.2869),
                C("Georgia", "GE", 42.2585, 43.3639),
                C("Germany", "DE", 51.0444, 10.6912),
                C("Ghana", "GH", 8.2906, -0.9705),
                C("Greece", "GR", 40.0211, 23.3231),
                C("Grenada", "GD", 12.12, -61.68),
                C("Guatemala", "GT", 15.5313, -90.2697),
                C("Guinea", "GN", 10.4189, -10.9846),
                C("Guinea-Bissau", "GW", 11.9793, -15.214),
                C("Guyana", "GY", 4.4816, -58.8986),
                C("Haiti", "HT", 18.9419, -72.6161),
                C("Honduras", "HN", 14.7463, -86.3081),
                C("Hungary", "HU", 47.4649, 19.245),
                C("Iceland", "IS", 64.9613, -19.2365),
                C("India", "IN", 23.9656, 83.5881),
                C("Indonesia", "ID", 0.0744, 113.958),
                C("Iran", "IR", 33.3032, 53.3446),
                C("Iraq", "IQ", 33.4387, 44.3988),
                C("Ireland", "IE", 53.5316, -7.7236),
                C("Israel", "IL", 32.1137, 35.0518),
                C("Italy", "IT", 43.0866, 12.6264),
                C("Ivory Coast", "CI", 7.9447, -6.3454),
                C("Jamaica", "JM", 18.1877, -77.3476),
                C("Japan", "JP", 35.7203, 135.9955),
                C("Jordan", "JO", 31.1326, 36.6509),
                C("Kazakhstan", "KZ", 47.2638, 65.2522),
                C("Kenya", "KE", 1.1146, 37.8238),
                C("Kiribati", "KI", 1.87, -157.36),
                C("Kosovo", "XK", 42.5461, 20.9574),
                C("Kuwait", "KW", 29.3366, 47.7431),
                C("Kyrgyzstan", "KG", 41.3638, 73.9767),
                C("Laos", "LA", 18.2837, 103.6929),
                C("Latvia", "LV", 56.8578, 24.9397),
                C("Lebanon", "LB", 33.7982, 35.8523),
                C("Lesotho", "LS", -29.5848, 28.3704),
                C("Liberia", "LR", 6.7539, -9.1428),
                C("Libya", "LY", 28.4768, 16.6381),
                C("Liechtenstein", "LI", null, null),
                C("Lithuania", "LT", 55.2008, 24.0161),
                C("Luxembourg", "LU", 49.8119, 5.982),
                C("Madagascar", "MG", -17.9713, 46.9892),
                C("Malawi", "MW", -12.9142, 34.0626),
                C("Malaysia", "MY", 3.6786, 114.7679),
                C("Maldives", "MV", 3.2, 73.22),
                C("Mali", "ML", 14.0795, -5.8018),
                C("Malta", "MT", 35.92, 14.42),
                C("Marshall Islands", "MH", 7.13, 171.18),
                C("Mauritania", "MR", 18.8314, -12.4251),
                C("Mauritius", "MU", -20.28, 57.55),
                C("Mexico", "MX", 23.8747, -103.1308),
                C("Micronesia", "FM", 6.92, 158.16),
                C("Moldova", "MD", 47.0467, 28.4705),
                C("Monaco", "MC", null, null),
                C("Mongolia", "MN", 47.2045, 104.5856),
                C("Montenegro", "ME", 42.7414, 19.4464),
                C("Morocco", "MA", 28.7699, -9.426),
                C("Mozambique", "MZ", -17.9126, 34.8655),
                C("Myanmar", "MM", 20.0005, 97.1533),
                C("Namibia", "NA", -21.5609, 17.9287),
                C("Nauru", "NR", -0.52, 166.93),
                C("Nepal", "NP", 28.2091, 84.5583),
                C("Netherlands", "NL", 52.1565, 5.6454),
                C("New Zealand", "NZ", -43.5393, 170.98),
                C("Nicaragua", "NI", 13.0789, -84.9777),
                C("Niger", "NE", 15.4782, 8.7377),
                C("Nigeria", "NG", 9.7314, 8.3485),
                C("North Korea", "KP", 39.8861, 127.3291),
                C("North Macedonia", "MK", 41.6734, 21.6874),
                C("Norway", "NO", 69.2201, 18.1424),
                C("Oman", "OM", 20.86, 56.5664),
                C("Pakistan", "PK", 30.7904, 69.4436),
                C("Palau", "PW", 7.51, 134.58),
                C("Palestine", "PS", 31.8088, 35.2406),
                C("Panama", "PA", 8.4959, -80.3174),
                C("Papua New Guinea", "PG", -7.7719, 146.2136),
                C("Paraguay", "PY", -23.302, -57.57),
                C("Peru", "PE", -7.7532, -74.082),
                C("Philippines", "PH", 15.4716, 121.5666),
                C("Poland", "PL", 51.7448, 19.476),
                C("Portugal", "PT", 39.7642, -8.0384),
                C("Qatar", "QA", 25.2571, 51.1515),
                C("Republic of the Congo", "CG", -0.9203, 14.9269),
                C("Romania", "RO", 45.8569, 25.1886),
                C("Russia", "RU", 61.5, 94),
                C("Rwanda", "RW", -1.9761, 29.8879),
                C("Saint Kitts and Nevis", "KN", 17.34, -62.75),
                C("Saint Lucia", "LC", 13.9, -60.98),
                C("Saint Vincent and the Grenadines", "VC", 13.25, -61.2),
                C("Samoa", "WS", -13.76, -172.1),
                C("San Marino", "SM", null, null),
                C("São Tomé and Príncipe", "ST", 0.34, 6.73),
                C("Saudi Arabia", "SA", 24.0401, 43.594),
                C("Senegal", "SN", 13.8776, -14.5914),
                C("Serbia", "RS", 43.8301, 20.9398),
                C("Seychelles", "SC", -4.68, 55.49),
                C("Sierra Leone", "SL", 8.6034, -11.7026),
                C("Singapore", "SG", null, null),
                C("Slovakia", "SK", 48.764, 19.3521),
                C("Slovenia", "SI", 46.107, 14.9955),
                C("Solomon Islands", "SB", -7.8984, 159.1326),
                C("Somalia", "SO", 6.4187, 46.8406),
                C("South Africa", "ZA", -28.6039, 24.7196),
                C("South Korea", "KR", 36.7168, 127.4675),
                C("South Sudan", "SS", 8.0098, 30.0925),
                C("Spain", "ES", 40.1753, -4.4507),
                C("Sri Lanka", "LK", 7.6315, 80.864),
                C("Sudan", "SD", 12.808, 29.3376),
                C("Suriname", "SR", 3.6976, -55.8703),
                C("Sweden", "SE", 62.7394, 16.5632),
                C("Switzerland", "CH", 46.7966, 8.3066),
                C("Syria", "SY", 35.1462, 37.9504),
                C("Taiwan", "TW", 23.8613, 121.105),
                C("Tajikistan", "TJ", 38.513, 70.7868),
                C("Tanzania", "TZ", -6.515, 34.3428),
                C("Thailand", "TH", 13.4226, 100.6602),
                C("Togo", "TG", 8.885, 0.8698),
                C("Tonga", "TO", -21.18, -175.2),
                C("Trinidad and Tobago", "TT", 10.479, -61.4603),
                C("Tunisia", "TN", 34.0167, 9.8415),
                C("Turkey", "TR", 38.4009, 36.7527),
                C("Turkmenistan", "TM", 39.33, 58.4567),
                C("Tuvalu", "TV", -7.11, 177.65),
                C("Uganda", "UG", 1.2585, 31.9927),
                C("Ukraine", "UA", 48.6869, 30.4511),
                C("United Arab Emirates", "AE", 24.1953, 54.2434),
                C("United Kingdom", "GB", 53.8633, -2.9519),
                C("United States", "US", 38.2742, -90.3649),
                C("Uruguay", "UY", -32.6977, -56.1382),
                C("Uzbekistan", "UZ", 41.1527, 65.2889),
                C("Vanuatu", "VU", -15.3783, 166.8918),
                C("Vatican City", "VA", null, null),
                C("Venezuela", "VE", 7.2135, -66.8516),
                C("Vietnam", "VN", 17.0831, 106.2305),
                C("Yemen", "YE", 15.5119, 46.4716),
                C("Zambia", "ZM", -12.8348, 27.978),
                C("Zimbabwe", "ZW", -18.8702, 29.6587)
            };
        }

        private static async Task SeedCategoriesAsync(AppDbContext db)
        {
            // Slug is a lowercase, hyphenated form of the name (e.g. "Science Fiction" -> "science-fiction").
            static Category G(string name) => new()
            {
                Id = Guid.NewGuid(),
                Name = name,
                Slug = name.ToLowerInvariant().Replace(' ', '-')
            };

            var genres = new[]
            {
                "Action", "Adventure", "Animation", "Comedy", "Crime", "Documentary", "Drama",
                "Family", "Fantasy", "History", "Horror", "Music", "Mystery", "Romance",
                "Science Fiction", "Thriller", "War", "Western"
            };

            // Top up: insert only genres whose Name is not already present (case-insensitive).
            var existing = new HashSet<string>(
                await db.Categories.Select(c => c.Name).ToListAsync(),
                StringComparer.OrdinalIgnoreCase);

            var toAdd = genres.Where(g => !existing.Contains(g)).Select(G).ToList();
            if (toAdd.Count == 0) return;

            db.Categories.AddRange(toAdd);
            await db.SaveChangesAsync();
        }

        /// <summary>
        /// One-time, in-place data corrections for pre-existing rows. Each fix is self-guarding
        /// (it detects whether it still needs to run), so this is safe to invoke on every startup
        /// and does not clobber later valid edits:
        ///   (1) legacy Country rows saved with out-of-range coordinates (a ~10000x scaling bug)
        ///       are reset to their canonical centroids, keeping the same Id/FK references;
        ///   (2) legacy Country rows with non-standard ISO codes (e.g. "ABS", "Fr", "En") are
        ///       corrected to their canonical ISO 3166-1 alpha-2 codes, matched by name;
        ///   (3) the duplicate "Qorxu" genre is merged into "Horror" — any Film/Series links are
        ///       moved to "Horror" (deduping where a link already exists) before "Qorxu" is deleted.
        /// </summary>
        private static async Task ApplyOneTimeFixesAsync(AppDbContext db)
        {
            await FixMalformedCountryCoordinatesAsync(db);
            await FixMalformedCountryCodesAsync(db);
            await MergeQorxuIntoHorrorAsync(db);
        }

        private static async Task FixMalformedCountryCoordinatesAsync(AppDbContext db)
        {
            // Canonical name -> (lat, lng) from the seed set (skip the null-coord microstates).
            var canonical = BuildCountrySeed()
                .Where(c => c.Latitude.HasValue && c.Longitude.HasValue)
                .ToDictionary(c => c.Name, c => (Lat: c.Latitude!.Value, Lng: c.Longitude!.Value),
                    StringComparer.OrdinalIgnoreCase);

            var rows = await db.Countries.ToListAsync();
            var fixedAny = false;

            foreach (var row in rows)
            {
                // Only touch rows whose stored coordinates are outside valid geographic range
                // (that's the scaling-bug signature). Valid rows and null-coord rows are left alone.
                var outOfRange =
                    (row.Latitude.HasValue && Math.Abs(row.Latitude.Value) > 90) ||
                    (row.Longitude.HasValue && Math.Abs(row.Longitude.Value) > 180);

                if (outOfRange && canonical.TryGetValue(row.Name, out var coord))
                {
                    row.Latitude = coord.Lat;
                    row.Longitude = coord.Lng;
                    fixedAny = true;
                }
            }

            if (fixedAny) await db.SaveChangesAsync();
        }

        private static async Task FixMalformedCountryCodesAsync(AppDbContext db)
        {
            // Canonical name -> ISO 3166-1 alpha-2 code from the seed set.
            var canonical = BuildCountrySeed()
                .ToDictionary(c => c.Name, c => c.Code, StringComparer.OrdinalIgnoreCase);

            var rows = await db.Countries.ToListAsync();
            var fixedAny = false;

            foreach (var row in rows)
            {
                // Correct any row whose stored code differs from the canonical ISO code (this also
                // normalises casing, e.g. "Fr" -> "FR"). Once corrected it matches -> future no-op.
                if (canonical.TryGetValue(row.Name, out var code) &&
                    !string.Equals(row.Code, code, StringComparison.Ordinal))
                {
                    row.Code = code;
                    fixedAny = true;
                }
            }

            if (fixedAny) await db.SaveChangesAsync();
        }

        private static async Task MergeQorxuIntoHorrorAsync(AppDbContext db)
        {
            var qorxu = await db.Categories.FirstOrDefaultAsync(c => c.Name == "Qorxu");
            if (qorxu == null) return; // already merged (or never existed) -> nothing to do

            var horror = await db.Categories.FirstOrDefaultAsync(c => c.Name == "Horror");

            // Reassign Film links from Qorxu -> Horror. CategoryId is part of the composite key,
            // so a tracked row's key can't be mutated: delete the old link and add a new one,
            // skipping the add when the film already has a Horror link (would violate the PK).
            var filmLinks = await db.FilmCategories.Where(fc => fc.CategoryId == qorxu.Id).ToListAsync();
            var filmsAlreadyHorror = horror == null
                ? new HashSet<Guid>()
                : (await db.FilmCategories.Where(fc => fc.CategoryId == horror.Id)
                        .Select(fc => fc.FilmId).ToListAsync()).ToHashSet();

            foreach (var link in filmLinks)
            {
                db.FilmCategories.Remove(link);
                if (horror != null && filmsAlreadyHorror.Add(link.FilmId))
                    db.FilmCategories.Add(new FilmCategory { FilmId = link.FilmId, CategoryId = horror.Id });
            }

            var seriesLinks = await db.SeriesCategories.Where(sc => sc.CategoryId == qorxu.Id).ToListAsync();
            var seriesAlreadyHorror = horror == null
                ? new HashSet<Guid>()
                : (await db.SeriesCategories.Where(sc => sc.CategoryId == horror.Id)
                        .Select(sc => sc.SeriesId).ToListAsync()).ToHashSet();

            foreach (var link in seriesLinks)
            {
                db.SeriesCategories.Remove(link);
                if (horror != null && seriesAlreadyHorror.Add(link.SeriesId))
                    db.SeriesCategories.Add(new SeriesCategory { SeriesId = link.SeriesId, CategoryId = horror.Id });
            }

            db.Categories.Remove(qorxu);
            await db.SaveChangesAsync();
        }
    }
}
