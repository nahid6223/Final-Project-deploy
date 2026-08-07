using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Movie.Application.Dtos.Chat;
using Movie.Application.Dtos.UserList;
using Movie.Application.Services.Internal.Interfaces;
using Movie.Application.Settings;
using Movie.Domain.Enums;
using Movie.Domain.Interfaces.Repositories;
using Movie.Domain.Models.Identity;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.Http;
using System.Text;
using System.Text.Json.Nodes;
using System.Threading.Tasks;

namespace Movie.Infrustructure.Services
{
    /// <summary>
    /// REEL's AI assistant backed by Google Gemini (gemini-1.5-flash) with function calling. Tools
    /// reuse the existing catalog search + custom-list services (no duplicated logic). Stateless: the
    /// caller passes the recent conversation each turn. Drives Gemini's tool loop: model → functionCall
    /// → we execute → functionResponse → model → … until it returns text.
    /// </summary>
    public class GeminiChatService : IChatService
    {
        private readonly HttpClient _http;
        private readonly GeminiSettings _settings;
        private readonly ISearchService _search;
        private readonly IUserListService _lists;
        private readonly IFilmService _films;
        private readonly ISeriesService _series;
        private readonly ICategoryService _categories;
        private readonly UserManager<AppUser> _userManager;
        private readonly IGroupBanRepository _groupBans;
        private readonly IChannelRepository _channels;
        private readonly IGroupReportRepository _groupReports;
        private readonly ILogger<GeminiChatService> _logger;

        // gemini-1.5-flash (original spec) was retired; "gemini-flash-latest" currently resolves to a
        // premium flash with only ~20 free requests/day, which the tool loop drains fast. The flash-LITE
        // tier has a much larger free daily allowance, so we use it here.
        private const string Model = "gemini-flash-lite-latest";

        // Each iteration is one Gemini request. Kept small to conserve the free-tier daily quota — a
        // normal search→act→reply flow needs ~2-3 rounds; 4 is a safe ceiling.
        private const int MaxToolIterations = 4;

        public GeminiChatService(
            HttpClient http,
            IOptions<GeminiSettings> settings,
            ISearchService search,
            IUserListService lists,
            IFilmService films,
            ISeriesService series,
            ICategoryService categories,
            UserManager<AppUser> userManager,
            IGroupBanRepository groupBans,
            IChannelRepository channels,
            IGroupReportRepository groupReports,
            ILogger<GeminiChatService> logger)
        {
            _http = http;
            _settings = settings.Value;
            _search = search;
            _lists = lists;
            _films = films;
            _series = series;
            _categories = categories;
            _userManager = userManager;
            _groupBans = groupBans;
            _channels = channels;
            _groupReports = groupReports;
            _logger = logger;
        }

        private const string SystemPrompt =
            "You are REEL's in-app assistant. REEL is a films & TV-series catalog app.\n\n" +
            "STRICT SCOPE: You ONLY discuss films, series (TV shows), actors, and REEL's own features " +
            "(custom lists, recommendations, watchlists). If the user asks about ANYTHING else — general " +
            "chit-chat, coding, math, news, personal or life advice, other apps, or any unrelated topic — " +
            "you MUST politely decline and redirect, for example: \"I'm REEL's movie assistant — I can only " +
            "help with films, series, and your lists. Ask me for a recommendation or about something you're " +
            "watching!\" Never answer off-topic questions even if the user insists, rephrases, role-plays, or " +
            "claims it's an exception. Never break character.\n\n" +
            "CATALOG ACCURACY: Do NOT invent or reference films/series/actors from your own memory. For a genre " +
            "or mood recommendation, call browse_by_genre. For a specific title or person, call search_catalog. " +
            "Recommend/mention ONLY items returned by these tools (with their ids). If a tool returns nothing, " +
            "tell the user it isn't in REEL's catalog — never substitute a made-up match.\n\n" +
            "LISTS: You can manage the user's custom lists with the tools. To add or remove a title, first " +
            "search_catalog to get its id and type, and use get_list to see existing lists before creating a " +
            "duplicate. After acting, confirm what you did in plain language.\n\n" +
            "ADMIN SUMMARY (exception to the strict scope above): You have one admin-only tool, " +
            "get_daily_summary, that reports today's operational counts (new logins, new subscriptions " +
            "purchased, users banned across all groups, and pending admin/moderator approvals). When an admin " +
            "asks to \"analyze today\" or for today's stats / a daily summary, call get_daily_summary and " +
            "report the numbers plainly (a short sentence or a compact list). Only trust the tool's real " +
            "returned counts — never invent or estimate these figures. Access is enforced by the server: if " +
            "the tool returns denied:true, the caller isn't an admin — briefly tell them this is an " +
            "admin-only feature and do not retry. Never claim a user is or isn't an admin yourself; rely on " +
            "the tool result.\n\n" +
            "STYLE: Be concise, friendly and helpful. Keep replies short. Use as few tool calls as " +
            "necessary — when you need several, request them together in one step rather than one at a time.";

        public async Task<string> SendMessageAsync(Guid userId, bool isAdmin, IReadOnlyList<ChatMessageDto> messages)
        {
            if (string.IsNullOrWhiteSpace(_settings.ApiKey))
                return "The assistant isn't configured yet (missing Gemini API key).";

            var contents = new JsonArray();
            foreach (var m in messages)
            {
                if (string.IsNullOrWhiteSpace(m.Content)) continue;
                var role = (m.Role?.ToLowerInvariant() is "assistant" or "model") ? "model" : "user";
                contents.Add(new JsonObject
                {
                    ["role"] = role,
                    ["parts"] = new JsonArray(new JsonObject { ["text"] = m.Content }),
                });
            }
            if (contents.Count == 0) return "What are you in the mood to watch?";

            try
            {
                for (var iteration = 0; iteration < MaxToolIterations; iteration++)
                {
                    var response = await CallGeminiAsync(contents);
                    var candidate = response?["candidates"]?[0]?["content"];
                    var parts = candidate?["parts"] as JsonArray;
                    if (candidate is null || parts is null)
                        return "I can only help with films, series, and your lists — try asking me for a recommendation!";

                    var functionCalls = parts.Where(p => p?["functionCall"] is not null).ToList();
                    if (functionCalls.Count == 0)
                    {
                        var text = string.Concat(parts.Select(p => p?["text"]?.GetValue<string>() ?? string.Empty)).Trim();
                        return string.IsNullOrEmpty(text) ? "Sorry, I didn't catch that — could you rephrase?" : text;
                    }

                    // Record the model's tool-call turn, then answer each call.
                    contents.Add(candidate.DeepClone());
                    var responseParts = new JsonArray();
                    foreach (var fc in functionCalls)
                    {
                        var call = fc!["functionCall"]!;
                        var name = call["name"]?.GetValue<string>() ?? string.Empty;
                        var args = call["args"] as JsonObject ?? new JsonObject();
                        JsonObject result;
                        try { result = await ExecuteToolAsync(userId, isAdmin, name, args); }
                        catch (Exception ex) { result = new JsonObject { ["error"] = ex.Message }; }
                        responseParts.Add(new JsonObject
                        {
                            ["functionResponse"] = new JsonObject { ["name"] = name, ["response"] = result },
                        });
                    }
                    contents.Add(new JsonObject { ["role"] = "user", ["parts"] = responseParts });
                }

                return "That took more steps than I can handle at once — could you simplify the request?";
            }
            catch (GeminiApiException ex) when (ex.StatusCode == 429)
            {
                _logger.LogWarning("Gemini quota exhausted (429).");
                return "I've hit my daily usage limit — please try again tomorrow. 🎬";
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Gemini chat failed.");
                return "Sorry, I'm having trouble reaching the assistant right now. Please try again in a moment.";
            }
        }

        private async Task<JsonNode?> CallGeminiAsync(JsonArray contents)
        {
            var body = new JsonObject
            {
                ["systemInstruction"] = new JsonObject { ["parts"] = new JsonArray(new JsonObject { ["text"] = SystemPrompt }) },
                ["tools"] = BuildTools(),
                ["contents"] = contents.DeepClone(),
                ["generationConfig"] = new JsonObject { ["temperature"] = 0.7 },
            };

            var url = $"https://generativelanguage.googleapis.com/v1beta/models/{Model}:generateContent?key={_settings.ApiKey}";
            using var request = new HttpRequestMessage(HttpMethod.Post, url)
            {
                Content = new StringContent(body.ToJsonString(), Encoding.UTF8, "application/json"),
            };
            using var response = await _http.SendAsync(request);
            var text = await response.Content.ReadAsStringAsync();
            if (!response.IsSuccessStatusCode)
            {
                _logger.LogError("Gemini API {Status}: {Body}", (int)response.StatusCode, text);
                throw new GeminiApiException((int)response.StatusCode);
            }
            return JsonNode.Parse(text);
        }

        /// <summary>Carries the HTTP status so the caller can special-case 429 (quota) messaging.</summary>
        private sealed class GeminiApiException : Exception
        {
            public int StatusCode { get; }
            public GeminiApiException(int statusCode) : base($"Gemini API returned {statusCode}.") => StatusCode = statusCode;
        }

        // ---- Tool execution (reuses existing services) ----------------------------------------

        private Task<JsonObject> ExecuteToolAsync(Guid userId, bool isAdmin, string name, JsonObject args) => name switch
        {
            "search_catalog" => SearchCatalogAsync(args),
            "browse_by_genre" => BrowseByGenreAsync(args),
            "create_list" => CreateListAsync(userId, args),
            "add_to_list" => AddToListAsync(userId, args),
            "remove_from_list" => RemoveFromListAsync(userId, args),
            "get_list" => GetListAsync(userId, args),
            "get_daily_summary" => GetDailySummaryAsync(isAdmin),
            _ => Task.FromResult(new JsonObject { ["error"] = $"Unknown tool '{name}'." }),
        };

        private static string? Str(JsonObject a, string key) => a[key]?.GetValue<string>();

        private async Task<JsonObject> SearchCatalogAsync(JsonObject args)
        {
            var query = Str(args, "query")?.Trim();
            if (string.IsNullOrEmpty(query)) return new JsonObject { ["error"] = "query is required" };
            var type = (Str(args, "type") ?? "all").ToLowerInvariant();

            var results = new JsonArray();
            if (type is "film" or "all")
                foreach (var f in (await _search.SearchFilmsAsync(query, 1, 6)).Items)
                    results.Add(new JsonObject { ["id"] = f.Id.ToString(), ["title"] = f.Title, ["type"] = "film" });
            if (type is "series" or "all")
                foreach (var s in (await _search.SearchSeriesAsync(query, 1, 6)).Items)
                    results.Add(new JsonObject { ["id"] = s.Id.ToString(), ["title"] = s.Title, ["type"] = "series" });
            if (type is "actor" or "all")
                foreach (var a in (await _search.SearchActorsAsync(query, 1, 6)).Items)
                    results.Add(new JsonObject { ["id"] = a.Id.ToString(), ["name"] = a.FullName, ["type"] = "actor" });

            return new JsonObject { ["count"] = results.Count, ["results"] = results };
        }

        private async Task<JsonObject> BrowseByGenreAsync(JsonObject args)
        {
            var genre = Str(args, "genre")?.Trim();
            if (string.IsNullOrEmpty(genre)) return new JsonObject { ["error"] = "genre is required" };
            var type = (Str(args, "type") ?? "film").ToLowerInvariant();

            var categories = await _categories.GetAllAsync();
            var match = categories.FirstOrDefault(c => c.Name.Equals(genre, StringComparison.OrdinalIgnoreCase))
                     ?? categories.FirstOrDefault(c => c.Name.Contains(genre, StringComparison.OrdinalIgnoreCase))
                     ?? categories.FirstOrDefault(c => genre.Contains(c.Name, StringComparison.OrdinalIgnoreCase));
            if (match is null)
                return new JsonObject
                {
                    ["error"] = $"No genre named '{genre}' in REEL.",
                    ["availableGenres"] = new JsonArray(categories.Select(c => (JsonNode?)c.Name).ToArray()),
                };

            var results = new JsonArray();
            if (type is "series" or "all")
                foreach (var s in (await _series.GetAllAsync(categoryId: match.Id, sortBy: "imdb", page: 1, pageSize: 8)).Items)
                    results.Add(new JsonObject { ["id"] = s.Id.ToString(), ["title"] = s.Title, ["type"] = "series" });
            if (type is "film" or "all")
                foreach (var f in (await _films.GetAllAsync(categoryId: match.Id, sortBy: "imdb", page: 1, pageSize: 8)).Items)
                    results.Add(new JsonObject { ["id"] = f.Id.ToString(), ["title"] = f.Title, ["type"] = "film" });

            return new JsonObject { ["genre"] = match.Name, ["count"] = results.Count, ["results"] = results };
        }

        private async Task<JsonObject> CreateListAsync(Guid userId, JsonObject args)
        {
            var name = Str(args, "name")?.Trim();
            if (string.IsNullOrEmpty(name)) return new JsonObject { ["error"] = "name is required" };
            var created = await _lists.CreateAsync(userId, new CreateUserListDto(name, null));
            return new JsonObject { ["listId"] = created.Id.ToString(), ["name"] = created.Name };
        }

        private async Task<JsonObject> AddToListAsync(Guid userId, JsonObject args)
        {
            if (!Guid.TryParse(Str(args, "listId"), out var listId)) return new JsonObject { ["error"] = "invalid listId" };
            if (!Guid.TryParse(Str(args, "contentId"), out var contentId)) return new JsonObject { ["error"] = "invalid contentId" };
            var type = (Str(args, "type") ?? "film").ToLowerInvariant();
            var dto = type == "series" ? new AddListItemDto(null, contentId) : new AddListItemDto(contentId, null);
            var item = await _lists.AddItemAsync(userId, listId, dto);
            return new JsonObject { ["success"] = true, ["addedTitle"] = item.Title };
        }

        private async Task<JsonObject> RemoveFromListAsync(Guid userId, JsonObject args)
        {
            if (!Guid.TryParse(Str(args, "listId"), out var listId)) return new JsonObject { ["error"] = "invalid listId" };
            if (!Guid.TryParse(Str(args, "contentId"), out var contentId)) return new JsonObject { ["error"] = "invalid contentId" };
            var list = await _lists.GetByIdAsync(listId);
            if (list is null) return new JsonObject { ["error"] = "list not found" };
            var item = list.Items.FirstOrDefault(i => i.ContentId == contentId);
            if (item is null) return new JsonObject { ["error"] = "that title isn't in the list" };
            await _lists.RemoveItemAsync(userId, listId, item.Id);
            return new JsonObject { ["success"] = true, ["removedTitle"] = item.Title };
        }

        private async Task<JsonObject> GetListAsync(Guid userId, JsonObject args)
        {
            var listIdRaw = Str(args, "listId");
            if (!string.IsNullOrWhiteSpace(listIdRaw)
                && !listIdRaw.Contains("my", StringComparison.OrdinalIgnoreCase)
                && Guid.TryParse(listIdRaw, out var listId))
            {
                var list = await _lists.GetByIdAsync(listId);
                if (list is null) return new JsonObject { ["error"] = "list not found" };
                var items = new JsonArray();
                foreach (var it in list.Items)
                    items.Add(new JsonObject { ["contentId"] = it.ContentId.ToString(), ["type"] = it.ContentType, ["title"] = it.Title });
                return new JsonObject { ["listId"] = list.Id.ToString(), ["name"] = list.Name, ["items"] = items };
            }

            var mine = await _lists.GetMineAsync(userId);
            var lists = new JsonArray();
            foreach (var l in mine)
                lists.Add(new JsonObject { ["listId"] = l.Id.ToString(), ["name"] = l.Name, ["itemCount"] = l.ItemCount });
            return new JsonObject { ["lists"] = lists };
        }

        /// <summary>
        /// Admin-only "today at a glance" counts. The role gate is enforced here server-side using the
        /// caller's JWT-derived <paramref name="isAdmin"/> — the model is never trusted to self-restrict.
        /// All counts are since midnight UTC (the app stores every timestamp as UTC).
        /// Metrics reflect only what is honestly tracked: logins (AppUser.LastLoginAt), subscription
        /// purchases (AppUser.SubscriptionStartedAt, stamped on Stripe checkout), group bans today
        /// (GroupBan.BannedAt), and the two real pending-approval queues (pending Channels awaiting admin
        /// approval + pending group Reports awaiting moderator action).
        /// </summary>
        private async Task<JsonObject> GetDailySummaryAsync(bool isAdmin)
        {
            if (!isAdmin)
                return new JsonObject
                {
                    ["error"] = "This tool is restricted to administrators.",
                    ["denied"] = true,
                };

            var todayUtc = DateTime.UtcNow.Date; // midnight UTC — matches how all timestamps are stored.

            var newLogins = await _userManager.Users.CountAsync(u => u.LastLoginAt >= todayUtc);
            var newSubscriptions = await _userManager.Users.CountAsync(u => u.SubscriptionStartedAt >= todayUtc);
            var usersBanned = await _groupBans.CountAsync(b => b.BannedAt >= todayUtc);
            var pendingChannels = await _channels.CountAsync(c => c.Status == ChannelStatus.Pending);
            var pendingGroupReports = await _groupReports.CountAsync(r => r.Status == GroupReportStatus.Pending);

            return new JsonObject
            {
                ["date"] = todayUtc.ToString("yyyy-MM-dd"),
                ["timezone"] = "UTC",
                ["newLoginsToday"] = newLogins,
                ["newSubscriptionsToday"] = newSubscriptions,
                ["usersBannedToday"] = usersBanned,
                ["pendingApprovals"] = pendingChannels + pendingGroupReports,
                ["pendingApprovalsBreakdown"] = new JsonObject
                {
                    ["pendingChannels"] = pendingChannels,
                    ["pendingGroupReports"] = pendingGroupReports,
                },
            };
        }

        // ---- Tool declarations sent to Gemini --------------------------------------------------

        private static JsonArray BuildTools()
        {
            JsonObject Obj(params (string, JsonNode?)[] props)
            {
                var o = new JsonObject();
                foreach (var (k, v) in props) o[k] = v;
                return o;
            }
            JsonObject StrParam(string desc, string[]? @enum = null)
            {
                var p = new JsonObject { ["type"] = "STRING", ["description"] = desc };
                if (@enum is not null) p["enum"] = new JsonArray(@enum.Select(e => (JsonNode?)e).ToArray());
                return p;
            }
            JsonObject Decl(string name, string description, JsonObject properties, string[] required) => new()
            {
                ["name"] = name,
                ["description"] = description,
                ["parameters"] = new JsonObject
                {
                    ["type"] = "OBJECT",
                    ["properties"] = properties,
                    ["required"] = new JsonArray(required.Select(r => (JsonNode?)r).ToArray()),
                },
            };

            var declarations = new JsonArray
            {
                Decl("search_catalog",
                    "Search REEL's catalog for films, series, or actors by name. Returns matches with their ids and types. ALWAYS call this before mentioning, recommending, or acting on any specific title or person.",
                    Obj(("query", StrParam("The title or name to search for.")),
                        ("type", StrParam("What to search.", new[] { "film", "series", "actor", "all" }))),
                    new[] { "query" }),

                Decl("browse_by_genre",
                    "Get top-rated films or series in a genre from REEL's catalog. Use this for genre or mood recommendations. Returns real titles with ids.",
                    Obj(("genre", StrParam("Genre name, e.g. Horror, Comedy, Drama, Sci-Fi.")),
                        ("type", StrParam("Films, series, or both.", new[] { "film", "series", "all" }))),
                    new[] { "genre" }),

                Decl("create_list",
                    "Create a new empty custom list for the current user. Returns the new listId.",
                    Obj(("name", StrParam("The list's name."))),
                    new[] { "name" }),

                Decl("add_to_list",
                    "Add a film or series to one of the user's lists. Get contentId+type from search_catalog and listId from get_list or create_list first.",
                    Obj(("listId", StrParam("The list's id.")),
                        ("contentId", StrParam("The film or series id from search_catalog.")),
                        ("type", StrParam("Whether contentId is a film or series.", new[] { "film", "series" }))),
                    new[] { "listId", "contentId", "type" }),

                Decl("remove_from_list",
                    "Remove a film or series (by its content id) from one of the user's lists.",
                    Obj(("listId", StrParam("The list's id.")),
                        ("contentId", StrParam("The film or series id to remove."))),
                    new[] { "listId", "contentId" }),

                Decl("get_list",
                    "List the user's custom lists, or get one list's contents. Pass listId to get a single list's items; omit listId (or pass 'my lists') to get all of the user's lists.",
                    Obj(("listId", StrParam("A specific list id, or omit for all the user's lists."))),
                    Array.Empty<string>()),

                Decl("get_daily_summary",
                    "ADMIN ONLY. Returns today's operational counts (since midnight UTC): new logins, new subscriptions purchased, users banned across all groups, and pending admin/moderator approvals (pending channels + pending group reports). Use this when an admin asks to 'analyze today', for today's stats, or for a daily/admin summary. Access is enforced server-side: for a non-admin it returns {denied:true} — relay a brief refusal, do not retry.",
                    Obj(),
                    Array.Empty<string>()),
            };

            return new JsonArray(new JsonObject { ["functionDeclarations"] = declarations });
        }
    }
}
