You are a senior frontend architect and full-stack engineer.

I have a fully built .NET 8 Clean/Onion Architecture backend for a project called **REEL** — a cinematic film & series streaming platform with social and gamification features. Below is the complete, up-to-date Swagger/OpenAPI specification of the backend (it now includes pagination, actor filters, IDOR-safe endpoints, notification preferences, account deactivation, and film video URLs). Your mission is to analyze it completely and generate a production-ready, scalable, enterprise-level frontend application for it.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
PROJECT IDENTITY (READ FIRST)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

**Name:** REEL
**Concept:** A cinematic streaming platform (Films + Series) blended with social features (Groups, Posts, Reactions) and gamification (Streaks, Duels, Store, Points/Tokens, Weekly Movie Vote, Country Unlock Map, Subscription Plans).

**Visual identity — "Red Noir" (must be followed strictly — do NOT default to generic Tailwind demo UI):**
- Pure black base (`#000000` / near-black), with a subtle dark-red ambient gradient wash in places (e.g. `from-[#1a0505] to-black`) rather than flat black everywhere
- Single accent color used with precision: **red** `#ef233c` (with a soft glow variant `rgba(239, 35, 60, 0.5)` for shadows/halos) — this replaces any previous gold/teal palette; red is the ONLY accent color used for CTAs, highlights, active states, underlines, and glows
- Typography: a bold, tight-tracking display font for headings (Manrope-style: weights 700–800, tight letter-spacing, large scale — e.g. 6xl–8xl for hero text) paired with a clean lighter body font (Inter-style, weights 300–500) for paragraph text and UI copy
- Overall feel: premium, cinematic "noir" aesthetic — think a high-end AI/design product landing page crossed with a streaming platform, not a generic SaaS dashboard
- **Signature visual techniques to apply throughout (adapt from the reference below, in red, not to be copied verbatim but used as real structural inspiration):**
  - A floating, pill-shaped glassmorphic navbar (blurred black background, subtle border, rounded-full) fixed at the top with a soft top-of-page gradient blur beneath it
  - A "shiny" animated conic-gradient border effect on primary CTA buttons (rotating gradient ring around a black pill button)
  - Subtle parallax star-field / particle background elements and soft blurred glow orbs behind hero sections
  - Bento-grid feature layouts (asymmetric grid of cards, one large "hero" card plus supporting smaller cards) for feature/module showcases
  - A giant, ultra-low-opacity outlined wordmark ("REEL") as an oversized background text treatment in the footer
  - Fade-up entrance animations on hero content (staggered by a few hundred ms per element)
  - Fine grid-line background texture (very low opacity) with a radial mask so it fades toward the edges
- Motion matters: use Framer Motion throughout — page transitions, hover states (cards lift/scale slightly, borders glow), scroll-triggered reveals for content rows, shimmering skeleton loaders, animated nav underline/indicator, micro-interactions on filter pills and buttons. A static, motionless UI is not acceptable for this brief.
- Every screen should feel like ONE cohesive "red noir" cinematic brand — not a generic template. Apply the navbar, background texture, and glow treatments consistently via shared layout/background components across the whole app, not just on one screen.

**Poster/thumbnail images:** Use real, working poster image URLs (e.g. from TMDB's public image CDN `https://image.tmdb.org/t/p/w500/...` or similar publicly accessible movie poster sources) for any seed/mock film and series data used during development — do not use flat placeholder color blocks or generic gradients as posters. Real poster art is essential to the cinematic feel.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
REFERENCE SCREENS (match this level of polish and this general layout logic — adapt everything into REEL's red-noir identity described above, do not reuse any other brand's name, logo, or copy)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

**Home page reference:** A full-bleed, full-viewport-height hero section at the top featuring one prominently featured film with its backdrop image (or looping trailer/video) filling the screen, the title treatment large and bold, a short synopsis, and a primary "Play" button (using the shiny animated-border CTA style) plus a secondary "More Info" button. Directly below the hero, a "Continue Watching" row with progress bars on each card. Below that, additional horizontally-scrolling shelves: "Trending Now", "Popular", "Recommended For You", "New Releases" — each a distinct row with its own heading, populated with real poster art.

**Duel / Tournament reference:** A full tournament bracket visualization showing upper bracket and lower bracket (or however REEL's bracket is structured) with rounds progressing left to right toward a Grand Final / Champion slot, each matchup shown as a versus card with the two competing sides and their scores/votes. Past completed duels/tournament results should also be viewable (not just the currently active bracket) — include a way to browse previous tournament history and past matchup outcomes, not just the live one.

**Discover / Kəşf Et reference:** A clean grid-based browse experience with tabs to switch between content types ("Movies", "Series", "Actors"), filter pills across the top (genre, popularity, etc. for movies/series; gender, Oscar-winner, alive/deceased, popularity for actors), and a simple poster-grid layout below — for actors specifically, each grid item is just a circular or portrait photo plus the actor's name, clicking through to a full actor detail page.

**Pricing / Subscription page reference:** A three-tier pricing section (adapt the reference's Starter/Pro/Team layout into REEL's own tiers: **Standard**, **Pro**, **Pro Plus**) — three cards side by side, the middle tier (**Pro**) visually emphasized as "Recommended" (slightly scaled up, red border, glow, badge), each card listing its included perks as a checklist, with a bold price display and a CTA button per tier. This is a frontend-only page for now (`/pricing` or `/subscription`, publicly viewable, with a clear "Upgrade" or "Choose Plan" action) — there is no backend payment/subscription endpoint yet, so wire the buttons to a placeholder action (e.g. a "Coming soon" toast or a disabled state with a tooltip) rather than a real checkout flow. Note in your Phase 1 summary that subscription/billing is a planned backend addition, not yet available.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
PHASE 1 — BACKEND ANALYSIS (DO NOT SKIP)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

The full OpenAPI/Swagger specification is provided below in the "BACKEND API SPECIFICATION" section. Using it:

1. Identify all Controllers and group endpoints by feature/tag.
2. List all endpoints with HTTP methods, routes, path/query params, and request/response DTO shapes.
3. Authentication mechanism: JWT Bearer (ASP.NET Core Identity, `IdentityUser<Guid>`). Roles: `Admin`, `Moderator`, `User`.
4. Note protected vs public endpoints, and note that userId is now derived from the JWT for the previously-vulnerable endpoints (purchase, equip, watch history, duel vote, weekly vote) — these DTOs no longer accept a userId field at all; the frontend must never try to send one for these.
5. Note pagination: Films, Series, Groups, Reviews (by film/series/user), and Actors all return `{ items, totalCount, page, pageSize, totalPages }` instead of a bare array — build a reusable pagination hook/component around this shape.
6. Note Actor filtering: `GET /api/Actors` accepts `gender`, `hasWonOscar`, `isAlive`, `sortBy=popular`, `page`, `pageSize` — all combinable simultaneously (AND logic). `GET /api/Actors/{id}` returns full actor detail including a `filmography` array (each with title, type Film/Series, poster, character name, release date, IMDb rating) — age is NOT provided by the API; compute it client-side from `dateOfBirth` (and from `dateOfDeath` if the actor is deceased) rather than assuming an `age` or `isDeceased` field exists.
7. Note the real-time layer: SignalR `NotificationHub` at `/hubs/notifications` (WebSocket, not in the REST spec) — JWT passed via `?access_token=` query string on the hub connection. Server pushes a `ReceiveNotification` event. Note that notification preferences (`GET/PUT /api/Users/me/notification-preferences`) only control whether the *live push* fires — notifications are always written to the database regardless of preference, so the notification list/bell should always be able to show them.
8. Note that subscription/billing has NO backend endpoints yet — the Pricing page (see reference above) is frontend-only for now.
9. Summarize the backend architecture before generating any frontend code.
10. If something is unclear or missing from the spec, ask before proceeding rather than guessing silently.

Do NOT generate frontend code until this analysis is complete and presented.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
PHASE 2 — FRONTEND ARCHITECTURE DESIGN
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Based on the backend analysis, design a complete frontend architecture using:

- React (Vite) + TypeScript
- React Router
- Axios
- Zustand (client/UI + auth + notifications state) + TanStack Query (all server data/caching)
- Tailwind CSS
- Framer Motion (used throughout, not just decoratively — see Visual Identity above)
- `react-globe.gl` (or equivalent Three.js-based globe library) for the Map module specifically
- `@microsoft/signalr` client for the Notifications real-time layer
- Clean, scalable, feature-based folder structure

Explain architecture decisions before coding — especially how the globe component will be isolated (lazy-loaded, since 3D globe libraries are heavy) and how SignalR connection lifecycle will be managed (connect on login, disconnect on logout, reconnect handling).

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
PHASE 3 — GENERATE COMPLETE FRONTEND
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Build a production-ready application with TWO separate areas:

━━━━━━━━━━
1️⃣ CLIENT SIDE (primary focus — full red-noir cinematic treatment, see reference screens above)
━━━━━━━━━━

- **Home**: full-viewport hero with a featured film/trailer, Play (shiny CTA) + More Info buttons, then Continue Watching (with progress), then Trending, Popular, Recommended For You, New Releases shelves — all populated from the real paginated Films/Series endpoints with real poster art
- **Map**: interactive 3D globe — drag to rotate, scroll/pinch to zoom, unlocked countries rendered clearly lit (red) vs locked countries dim/gray, country borders become crisp/highlighted on hover, clicking a country opens a panel showing that country's full catalog (both watched and unwatched titles, sorted sensibly, watched ones clearly marked) with a watched/unwatched filter toggle
- **Duel/Tournament**: live bracket visualization (upper/lower bracket or however structured) progressing to a Grand Final, vote UI on active matchups, PLUS a browsable history of past tournaments and their completed results
- **Discover**: tabbed content-type browser (Movies / Series / Actors) with filter pills per tab and a responsive poster grid; actor cards are photo + name only, linking to a full actor detail page (bio, birth/death dates — compute age client-side, country, filmography grid)
- **Pricing/Subscription**: three-tier plan page (Standard / Pro / Pro Plus) per the reference above — frontend-only, no real checkout
- **Statistics**, **Search** (Films/Series/Users/Groups/Actors), **Groups**, **Streak**, **Store**, **Profile**, **Reviews**, **Watchlist**, **Notifications** (real-time via SignalR, bell shows DB-backed history regardless of live-push preference), **Settings** (password/email change, notification preferences toggles, account deactivation with a clear irreversible-action confirmation)
- Login / Register / Confirm Email / Forgot Password / Reset Password flows
- Protected routes for authenticated users
- Fully responsive, red-noir dark UI, floating pill-shaped navbar with animated active-tab indicator

━━━━━━━━━━
2️⃣ ADMIN PANEL
━━━━━━━━━━

- Separate Admin Layout with sidebar navigation
- Admin Dashboard with basic statistics/charts
- Full CRUD management pages for: Films, Series (+Seasons/Episodes), Categories, Countries, Actors (+Cast assignment, +gender/Oscar/dates fields), Store Items, Tournaments/Duels, Users
- Server-driven pagination, search, and filters on list views (Films, Series, Groups, Reviews, Actors all paginate server-side now — wire the UI to the real `page`/`pageSize` params, don't re-paginate client-side over a full fetched list)
- Create/Edit/Delete modals
- Admin-only protected routes (role === "Admin") — the backend now actually enforces this server-side with `[Authorize(Roles="Admin")]` on these write endpoints, so a 403 from the API is expected and should be handled gracefully

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
TECHNICAL REQUIREMENTS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Implement:

- Role-based route protection, `ProtectedRoute` component, dynamic routing based on roles
- JWT token handling (secure storage; SignalR needs the raw token appended as `?access_token=` on the hub URL, separate from the Axios Authorization header pattern)
- Axios interceptor for auth token + global 401/403 handling
- Centralized API service layer (one typed module per backend feature/tag), built around the paginated response shape where applicable
- SignalR service module (connect/disconnect/reconnect, `ReceiveNotification` listener wired into the notifications store)
- Global error handling, loading states (skeleton loaders, not spinners, for the cinematic feel), toast notifications, form validation, `ErrorBoundary`
- Custom hooks: `useAuth`, `useApi`, `useSignalR`, `usePagination` (or equivalent reusable pattern for the paged endpoints)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
FOLDER STRUCTURE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Use a professional, scalable, feature-based structure, e.g.:

```
src/
  api/
    axiosConfig.ts
    signalr.ts
  components/
    ui/
    common/
  features/
    home/
    map/            <- 3D globe module (isolated/lazy-loaded)
    duel/
    discover/        <- movies/series/actors tabbed browse
    pricing/         <- subscription plans page (frontend-only)
    statistics/
    search/
    groups/
    streak/
    store/
    profile/
    actors/          <- actor detail page
    reviews/
    watchlist/
    notifications/
    settings/
  layouts/
    ClientLayout.tsx
    AdminLayout.tsx
  pages/
    client/
    admin/
  routes/
    ProtectedRoute.tsx
  store/
  hooks/
  types/
  utils/
  App.tsx
  main.tsx
```

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECURITY RULES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

- Admin routes accessible only if role === "Admin" (and the backend now enforces this too — handle real 403s)
- Client routes accessible only if authenticated
- Public routes accessible to everyone
- Redirect unauthorized users properly; handle 401 and 403 globally
- Never send a `userId` field in request bodies for purchase/equip/watch-history/duel-vote/weekly-vote — the backend derives it from the JWT

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
UI REQUIREMENTS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

- Red-noir, premium, cinematic dark design on the client side — pure black backgrounds with dark-red ambient gradients, single red (`#ef233c`) accent used precisely (glows, borders, CTAs, active states), bold tight-tracking display headings, lighter body text
- The 3D globe and the full-viewport Home hero are centerpiece features — both must feel smooth and premium
- Fully responsive
- Consistent spacing and typography
- Reusable UI component system (shiny-CTA button, glass navbar, bento feature cards, pricing cards as shared components)
- Real poster art everywhere posters/thumbnails appear
- Motion and micro-interactions throughout via Framer Motion (see Visual Identity)
- Admin panel: clean, professional, standard dashboard look (lower visual priority than client side)

Do NOT generate basic demo UI. Do NOT default to a generic Tailwind starter look — this must feel like a distinct, intentional red-noir cinematic brand, consistent across every page.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ENVIRONMENT & CONFIGURATION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

- Create a `.env` example (API base URL, SignalR hub URL)
- Explain required npm packages (including the globe library, Framer Motion, and SignalR client)
- Show how to run the project
- Explain how the frontend connects to the backend (REST base URL + SignalR hub URL, both currently `https://localhost:7048` in development)
- Mention required backend CORS configuration (the backend already has a permissive CORS policy enabled for development)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
WORKFLOW
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Work step-by-step:

1. Analyze backend spec and summarize.
2. Propose frontend architecture plan (including the globe library choice, SignalR integration plan, and pagination approach).
3. Generate folder structure.
4. Implement authentication system (including forgot/reset password, change email, and account deactivation flows).
5. Implement routing.
6. Implement Client side (Home → Map/Globe → Duel → Discover → Pricing → Statistics → Search → Groups → Streak → Store → Profile → Actors → Reviews → Watchlist → Notifications → Settings, in that order, one feature at a time).
7. Implement Admin panel.
8. Final optimization and cleanup.

Do not rush everything in one message. Work professionally, like a senior engineer building a real production system, confirming direction at each major phase before continuing. Pause after each major module for review before moving to the next.


━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
BACKEND API SPECIFICATION (OpenAPI/Swagger JSON)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

```json
{
  "openapi": "3.0.1",
  "info": {
    "title": "Apa104 API",
    "version": "v1"
  },
  "paths": {
    "/api/Actors": {
      "get": {
        "tags": ["Actors"],
        "parameters": [
          { "name": "gender", "in": "query", "schema": { "$ref": "#/components/schemas/Gender" } },
          { "name": "hasWonOscar", "in": "query", "schema": { "type": "boolean" } },
          { "name": "isAlive", "in": "query", "schema": { "type": "boolean" } },
          { "name": "sortBy", "in": "query", "schema": { "type": "string" } },
          { "name": "page", "in": "query", "schema": { "type": "integer", "format": "int32", "default": 1 } },
          { "name": "pageSize", "in": "query", "schema": { "type": "integer", "format": "int32", "default": 20 } }
        ],
        "responses": { "200": { "description": "OK" } }
      },
      "post": {
        "tags": ["Actors"],
        "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/CreateActorDto" } } } },
        "responses": { "200": { "description": "OK" } }
      }
    },
    "/api/Actors/{id}": {
      "get": { "tags": ["Actors"], "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } },
      "put": { "tags": ["Actors"], "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/UpdateActorDto" } } } }, "responses": { "200": { "description": "OK" } } },
      "delete": { "tags": ["Actors"], "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } }
    },
    "/api/films/{filmId}/cast": {
      "post": { "tags": ["Actors"], "parameters": [{ "name": "filmId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/AddCastDto" } } } }, "responses": { "200": { "description": "OK" } } },
      "get": { "tags": ["Actors"], "parameters": [{ "name": "filmId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } }
    },
    "/api/films/{filmId}/cast/{actorId}": {
      "delete": { "tags": ["Actors"], "parameters": [{ "name": "filmId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }, { "name": "actorId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } }
    },
    "/api/series/{seriesId}/cast": {
      "post": { "tags": ["Actors"], "parameters": [{ "name": "seriesId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/AddCastDto" } } } }, "responses": { "200": { "description": "OK" } } },
      "get": { "tags": ["Actors"], "parameters": [{ "name": "seriesId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } }
    },
    "/api/series/{seriesId}/cast/{actorId}": {
      "delete": { "tags": ["Actors"], "parameters": [{ "name": "seriesId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }, { "name": "actorId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } }
    },
    "/api/Auth/register": { "post": { "tags": ["Auth"], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/RegisterDto" } } } }, "responses": { "200": { "description": "OK" } } } },
    "/api/Auth/confirm-email": { "post": { "tags": ["Auth"], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/ConfirmEmailDto" } } } }, "responses": { "200": { "description": "OK" } } } },
    "/api/Auth/login": { "post": { "tags": ["Auth"], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/LoginDto" } } } }, "responses": { "200": { "description": "OK" } } } },
    "/api/Auth/change-password": { "put": { "tags": ["Auth"], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/ChangePasswordDto" } } } }, "responses": { "200": { "description": "OK" } } } },
    "/api/Auth/forgot-password": { "post": { "tags": ["Auth"], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/ForgotPasswordDto" } } } }, "responses": { "200": { "description": "OK" } } } },
    "/api/Auth/reset-password": { "post": { "tags": ["Auth"], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/ResetPasswordDto" } } } }, "responses": { "200": { "description": "OK" } } } },
    "/api/Auth/change-email/request": { "put": { "tags": ["Auth"], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/ChangeEmailRequestDto" } } } }, "responses": { "200": { "description": "OK" } } } },
    "/api/Auth/change-email/confirm": { "put": { "tags": ["Auth"], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/ChangeEmailConfirmDto" } } } }, "responses": { "200": { "description": "OK" } } } },
    "/api/Auth/deactivate": { "post": { "tags": ["Auth"], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/DeactivateAccountDto" } } } }, "responses": { "200": { "description": "OK" } } } },
    "/api/Categories": {
      "get": { "tags": ["Categories"], "responses": { "200": { "description": "OK" } } },
      "post": { "tags": ["Categories"], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/CreateCategoryDto" } } } }, "responses": { "200": { "description": "OK" } } }
    },
    "/api/Categories/{id}": {
      "get": { "tags": ["Categories"], "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } },
      "put": { "tags": ["Categories"], "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/UpdateCategoryDto" } } } }, "responses": { "200": { "description": "OK" } } },
      "delete": { "tags": ["Categories"], "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } }
    },
    "/api/Countries": {
      "get": { "tags": ["Countries"], "responses": { "200": { "description": "OK" } } },
      "post": { "tags": ["Countries"], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/CreateCountryDto" } } } }, "responses": { "200": { "description": "OK" } } }
    },
    "/api/Countries/{id}": {
      "get": { "tags": ["Countries"], "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } },
      "put": { "tags": ["Countries"], "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/UpdateCountryDto" } } } }, "responses": { "200": { "description": "OK" } } },
      "delete": { "tags": ["Countries"], "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } }
    },
    "/api/Countries/with-unlock-status/{userId}": { "get": { "tags": ["Countries"], "parameters": [{ "name": "userId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } } },
    "/api/Countries/map-stats/{userId}": { "get": { "tags": ["Countries"], "parameters": [{ "name": "userId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } } },
    "/api/Duels/tournament/{tournamentId}": { "get": { "tags": ["Duels"], "parameters": [{ "name": "tournamentId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } } },
    "/api/Duels/tournament/{tournamentId}/active-today": { "get": { "tags": ["Duels"], "parameters": [{ "name": "tournamentId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } } },
    "/api/Duels": { "post": { "tags": ["Duels"], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/CreateDuelDto" } } } }, "responses": { "200": { "description": "OK" } } } },
    "/api/Duels/vote": { "post": { "tags": ["Duels"], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/CreateDuelVoteDto" } } } }, "responses": { "200": { "description": "OK" } } } },
    "/api/seasons/{seasonId}/episodes": {
      "get": { "tags": ["Episodes"], "parameters": [{ "name": "seasonId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } },
      "post": { "tags": ["Episodes"], "parameters": [{ "name": "seasonId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/CreateEpisodeDto" } } } }, "responses": { "200": { "description": "OK" } } }
    },
    "/api/episodes/{id}": {
      "get": { "tags": ["Episodes"], "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } },
      "put": { "tags": ["Episodes"], "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/UpdateEpisodeDto" } } } }, "responses": { "200": { "description": "OK" } } },
      "delete": { "tags": ["Episodes"], "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } }
    },
    "/api/Films": {
      "get": {
        "tags": ["Films"],
        "parameters": [
          { "name": "categoryId", "in": "query", "schema": { "type": "string", "format": "uuid" } },
          { "name": "sortBy", "in": "query", "schema": { "type": "string" } },
          { "name": "page", "in": "query", "schema": { "type": "integer", "format": "int32", "default": 1 } },
          { "name": "pageSize", "in": "query", "schema": { "type": "integer", "format": "int32", "default": 50 } }
        ],
        "responses": { "200": { "description": "OK" } }
      },
      "post": { "tags": ["Films"], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/CreateFilmDto" } } } }, "responses": { "200": { "description": "OK" } } }
    },
    "/api/Films/{id}": {
      "get": { "tags": ["Films"], "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } },
      "put": { "tags": ["Films"], "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/UpdateFilmDto" } } } }, "responses": { "200": { "description": "OK" } } },
      "delete": { "tags": ["Films"], "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } }
    },
    "/api/Films/{filmId}/similar": { "get": { "tags": ["Films"], "parameters": [{ "name": "filmId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } } },
    "/api/posts/{postId}/comments": {
      "get": { "tags": ["GroupComments"], "parameters": [{ "name": "postId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } },
      "post": { "tags": ["GroupComments"], "parameters": [{ "name": "postId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/CreateGroupCommentDto" } } } }, "responses": { "200": { "description": "OK" } } }
    },
    "/api/posts/{postId}/comments/{commentId}": { "delete": { "tags": ["GroupComments"], "parameters": [{ "name": "postId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }, { "name": "commentId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } } },
    "/api/GroupMembers": { "get": { "tags": ["GroupMembers"], "parameters": [{ "name": "groupId", "in": "query", "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } } },
    "/api/GroupMembers/join": { "post": { "tags": ["GroupMembers"], "parameters": [{ "name": "groupId", "in": "query", "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } } },
    "/api/GroupMembers/leave": { "delete": { "tags": ["GroupMembers"], "parameters": [{ "name": "groupId", "in": "query", "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } } },
    "/api/GroupMembers/{targetUserId}/role": { "put": { "tags": ["GroupMembers"], "parameters": [{ "name": "groupId", "in": "query", "schema": { "type": "string", "format": "uuid" } }, { "name": "targetUserId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/UpdateGroupMemberRoleDto" } } } }, "responses": { "200": { "description": "OK" } } } },
    "/api/groups/{groupId}/posts": {
      "get": { "tags": ["GroupPosts"], "parameters": [{ "name": "groupId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } },
      "post": { "tags": ["GroupPosts"], "parameters": [{ "name": "groupId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/CreateGroupPostDto" } } } }, "responses": { "200": { "description": "OK" } } }
    },
    "/api/groups/{groupId}/posts/{postId}": {
      "get": { "tags": ["GroupPosts"], "parameters": [{ "name": "groupId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }, { "name": "postId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } },
      "put": { "tags": ["GroupPosts"], "parameters": [{ "name": "groupId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }, { "name": "postId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/UpdateGroupPostDto" } } } }, "responses": { "200": { "description": "OK" } } },
      "delete": { "tags": ["GroupPosts"], "parameters": [{ "name": "groupId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }, { "name": "postId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } }
    },
    "/api/Groups": {
      "get": { "tags": ["Groups"], "parameters": [{ "name": "page", "in": "query", "schema": { "type": "integer", "format": "int32", "default": 1 } }, { "name": "pageSize", "in": "query", "schema": { "type": "integer", "format": "int32", "default": 20 } }], "responses": { "200": { "description": "OK" } } },
      "post": { "tags": ["Groups"], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/CreateGroupDto" } } } }, "responses": { "200": { "description": "OK" } } }
    },
    "/api/Groups/{id}": {
      "get": { "tags": ["Groups"], "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } },
      "put": { "tags": ["Groups"], "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/UpdateGroupDto" } } } }, "responses": { "200": { "description": "OK" } } },
      "delete": { "tags": ["Groups"], "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } }
    },
    "/api/Notifications": { "get": { "tags": ["Notifications"], "responses": { "200": { "description": "OK" } } } },
    "/api/Notifications/unread-count": { "get": { "tags": ["Notifications"], "responses": { "200": { "description": "OK" } } } },
    "/api/Notifications/{id}/read": { "put": { "tags": ["Notifications"], "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } } },
    "/api/Notifications/read-all": { "put": { "tags": ["Notifications"], "responses": { "200": { "description": "OK" } } } },
    "/api/posts/{postId}/reactions": {
      "get": { "tags": ["Reactions"], "parameters": [{ "name": "postId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } },
      "post": { "tags": ["Reactions"], "parameters": [{ "name": "postId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/AddReactionDto" } } } }, "responses": { "200": { "description": "OK" } } },
      "delete": { "tags": ["Reactions"], "parameters": [{ "name": "postId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } }
    },
    "/api/comments/{commentId}/reactions": {
      "get": { "tags": ["Reactions"], "parameters": [{ "name": "commentId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } },
      "post": { "tags": ["Reactions"], "parameters": [{ "name": "commentId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/AddReactionDto" } } } }, "responses": { "200": { "description": "OK" } } },
      "delete": { "tags": ["Reactions"], "parameters": [{ "name": "commentId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } }
    },
    "/api/Reviews": { "post": { "tags": ["Reviews"], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/CreateReviewDto" } } } }, "responses": { "200": { "description": "OK" } } } },
    "/api/Reviews/{id}": { "delete": { "tags": ["Reviews"], "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } } },
    "/api/films/{filmId}/reviews": { "get": { "tags": ["Reviews"], "parameters": [{ "name": "filmId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }, { "name": "page", "in": "query", "schema": { "type": "integer", "format": "int32", "default": 1 } }, { "name": "pageSize", "in": "query", "schema": { "type": "integer", "format": "int32", "default": 10 } }], "responses": { "200": { "description": "OK" } } } },
    "/api/series/{seriesId}/reviews": { "get": { "tags": ["Reviews"], "parameters": [{ "name": "seriesId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }, { "name": "page", "in": "query", "schema": { "type": "integer", "format": "int32", "default": 1 } }, { "name": "pageSize", "in": "query", "schema": { "type": "integer", "format": "int32", "default": 10 } }], "responses": { "200": { "description": "OK" } } } },
    "/api/users/me/reviews": { "get": { "tags": ["Reviews"], "parameters": [{ "name": "page", "in": "query", "schema": { "type": "integer", "format": "int32", "default": 1 } }, { "name": "pageSize", "in": "query", "schema": { "type": "integer", "format": "int32", "default": 10 } }], "responses": { "200": { "description": "OK" } } } },
    "/api/Search": { "get": { "tags": ["Search"], "parameters": [{ "name": "query", "in": "query", "schema": { "type": "string" } }], "responses": { "200": { "description": "OK" } } } },
    "/api/series/{seriesId}/seasons": {
      "get": { "tags": ["Seasons"], "parameters": [{ "name": "seriesId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } },
      "post": { "tags": ["Seasons"], "parameters": [{ "name": "seriesId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/CreateSeasonRequestDto" } } } }, "responses": { "200": { "description": "OK" } } }
    },
    "/api/seasons/{id}": {
      "get": { "tags": ["Seasons"], "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } },
      "delete": { "tags": ["Seasons"], "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } }
    },
    "/api/Series": {
      "get": {
        "tags": ["Series"],
        "parameters": [
          { "name": "categoryId", "in": "query", "schema": { "type": "string", "format": "uuid" } },
          { "name": "sortBy", "in": "query", "schema": { "type": "string" } },
          { "name": "page", "in": "query", "schema": { "type": "integer", "format": "int32", "default": 1 } },
          { "name": "pageSize", "in": "query", "schema": { "type": "integer", "format": "int32", "default": 50 } }
        ],
        "responses": { "200": { "description": "OK" } }
      },
      "post": { "tags": ["Series"], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/CreateSeriesDto" } } } }, "responses": { "200": { "description": "OK" } } }
    },
    "/api/Series/{id}": {
      "get": { "tags": ["Series"], "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } },
      "put": { "tags": ["Series"], "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/UpdateSeriesDto" } } } }, "responses": { "200": { "description": "OK" } } },
      "delete": { "tags": ["Series"], "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } }
    },
    "/api/Series/{seriesId}/similar": { "get": { "tags": ["Series"], "parameters": [{ "name": "seriesId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } } },
    "/api/StoreItems": {
      "get": { "tags": ["StoreItems"], "responses": { "200": { "description": "OK" } } },
      "post": { "tags": ["StoreItems"], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/CreateStoreItemDto" } } } }, "responses": { "200": { "description": "OK" } } }
    },
    "/api/StoreItems/{id}": {
      "get": { "tags": ["StoreItems"], "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } },
      "put": { "tags": ["StoreItems"], "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/UpdateStoreItemDto" } } } }, "responses": { "200": { "description": "OK" } } },
      "delete": { "tags": ["StoreItems"], "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } }
    },
    "/api/Tournaments": {
      "get": { "tags": ["Tournaments"], "responses": { "200": { "description": "OK" } } },
      "post": { "tags": ["Tournaments"], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/CreateTournamentDto" } } } }, "responses": { "200": { "description": "OK" } } }
    },
    "/api/Tournaments/active": { "get": { "tags": ["Tournaments"], "responses": { "200": { "description": "OK" } } } },
    "/api/UserInventories/user/{userId}": { "get": { "tags": ["UserInventories"], "parameters": [{ "name": "userId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } } },
    "/api/UserInventories/purchase": { "post": { "tags": ["UserInventories"], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/PurchaseItemDto" } } } }, "responses": { "200": { "description": "OK" } } } },
    "/api/UserInventories/equip": { "post": { "tags": ["UserInventories"], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/EquipItemDto" } } } }, "responses": { "200": { "description": "OK" } } } },
    "/api/Users/me": {
      "get": { "tags": ["Users"], "responses": { "200": { "description": "OK" } } },
      "put": { "tags": ["Users"], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/UpdateProfileDto" } } } }, "responses": { "200": { "description": "OK" } } }
    },
    "/api/Users/me/notification-preferences": {
      "get": { "tags": ["Users"], "responses": { "200": { "description": "OK" } } },
      "put": { "tags": ["Users"], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/UpdateNotificationPreferencesDto" } } } }, "responses": { "200": { "description": "OK" } } }
    },
    "/api/WatchHistories/user/{userId}": { "get": { "tags": ["WatchHistories"], "parameters": [{ "name": "userId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } } },
    "/api/WatchHistories/user/{userId}/total-minutes": { "get": { "tags": ["WatchHistories"], "parameters": [{ "name": "userId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } } },
    "/api/WatchHistories": { "post": { "tags": ["WatchHistories"], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/CreateWatchHistoryDto" } } } }, "responses": { "200": { "description": "OK" } } } },
    "/api/WatchHistories/user/{userId}/genre-stats": { "get": { "tags": ["WatchHistories"], "parameters": [{ "name": "userId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } } },
    "/api/WatchHistories/user/{userId}/summary": { "get": { "tags": ["WatchHistories"], "parameters": [{ "name": "userId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } } },
    "/api/WatchHistories/user/{userId}/continue-watching": { "get": { "tags": ["WatchHistories"], "parameters": [{ "name": "userId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }, { "name": "take", "in": "query", "schema": { "type": "integer", "format": "int32", "default": 20 } }], "responses": { "200": { "description": "OK" } } } },
    "/api/users/me/film-watchlist": { "get": { "tags": ["Watchlist"], "responses": { "200": { "description": "OK" } } } },
    "/api/users/me/film-watchlist/{filmId}": {
      "post": { "tags": ["Watchlist"], "parameters": [{ "name": "filmId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } },
      "delete": { "tags": ["Watchlist"], "parameters": [{ "name": "filmId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } }
    },
    "/api/users/me/series-watchlist": { "get": { "tags": ["Watchlist"], "responses": { "200": { "description": "OK" } } } },
    "/api/users/me/series-watchlist/{seriesId}": {
      "post": { "tags": ["Watchlist"], "parameters": [{ "name": "seriesId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } },
      "delete": { "tags": ["Watchlist"], "parameters": [{ "name": "seriesId", "in": "path", "required": true, "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } }
    },
    "/api/WeeklyMovieVotes": { "post": { "tags": ["WeeklyMovieVotes"], "requestBody": { "content": { "application/json": { "schema": { "$ref": "#/components/schemas/CreateWeeklyMovieVoteDto" } } } }, "responses": { "200": { "description": "OK" } } } },
    "/api/WeeklyMovieVotes/results": { "get": { "tags": ["WeeklyMovieVotes"], "responses": { "200": { "description": "OK" } } } },
    "/api/WeeklyMovieVotes/results/current": { "get": { "tags": ["WeeklyMovieVotes"], "responses": { "200": { "description": "OK" } } } },
    "/api/WeeklyMovieVotes/candidates": { "get": { "tags": ["WeeklyMovieVotes"], "parameters": [{ "name": "userId", "in": "query", "schema": { "type": "string", "format": "uuid" } }], "responses": { "200": { "description": "OK" } } } }
  },
  "components": {
    "schemas": {
      "AddCastDto": { "type": "object", "properties": { "actorId": { "type": "string", "format": "uuid" }, "characterName": { "type": "string", "nullable": true }, "order": { "type": "integer", "format": "int32" } } },
      "AddReactionDto": { "type": "object", "properties": { "type": { "$ref": "#/components/schemas/ReactionType" } } },
      "ChangeEmailConfirmDto": { "type": "object", "properties": { "code": { "type": "string", "nullable": true } } },
      "ChangeEmailRequestDto": { "type": "object", "properties": { "newEmail": { "type": "string", "nullable": true } } },
      "ChangePasswordDto": { "type": "object", "properties": { "currentPassword": { "type": "string", "nullable": true }, "newPassword": { "type": "string", "nullable": true } } },
      "ConfirmEmailDto": { "type": "object", "properties": { "email": { "type": "string", "nullable": true }, "code": { "type": "string", "nullable": true } } },
      "CreateActorDto": { "type": "object", "properties": { "fullName": { "type": "string", "nullable": true }, "photoUrl": { "type": "string", "nullable": true }, "bio": { "type": "string", "nullable": true }, "dateOfBirth": { "type": "string", "format": "date-time", "nullable": true }, "dateOfDeath": { "type": "string", "format": "date-time", "nullable": true }, "countryName": { "type": "string", "nullable": true }, "gender": { "$ref": "#/components/schemas/Gender" }, "hasWonOscar": { "type": "boolean" } } },
      "CreateCategoryDto": { "type": "object", "properties": { "name": { "type": "string", "nullable": true }, "description": { "type": "string", "nullable": true }, "slug": { "type": "string", "nullable": true } } },
      "CreateCountryDto": { "type": "object", "properties": { "name": { "type": "string", "nullable": true }, "code": { "type": "string", "nullable": true }, "flagUrl": { "type": "string", "nullable": true }, "latitude": { "type": "number", "format": "double", "nullable": true }, "longitude": { "type": "number", "format": "double", "nullable": true } } },
      "CreateDuelDto": { "type": "object", "properties": { "tournamentId": { "type": "string", "format": "uuid" }, "filmAId": { "type": "string", "format": "uuid" }, "filmBId": { "type": "string", "format": "uuid" }, "roundNumber": { "type": "integer", "format": "int32" }, "positionInRound": { "type": "integer", "format": "int32" }, "startDate": { "type": "string", "format": "date-time" }, "endDate": { "type": "string", "format": "date-time" } } },
      "CreateDuelVoteDto": { "type": "object", "properties": { "duelId": { "type": "string", "format": "uuid" }, "votedFilmId": { "type": "string", "format": "uuid" } } },
      "CreateEpisodeDto": { "type": "object", "properties": { "episodeNumber": { "type": "integer", "format": "int32" }, "title": { "type": "string", "nullable": true }, "durationMinutes": { "type": "integer", "format": "int32" }, "videoUrl": { "type": "string", "nullable": true }, "seasonId": { "type": "string", "format": "uuid" } } },
      "CreateFilmDto": { "type": "object", "properties": { "title": { "type": "string", "nullable": true }, "description": { "type": "string", "nullable": true }, "releaseDate": { "type": "string", "format": "date-time" }, "durationMinutes": { "type": "integer", "format": "int32" }, "imdbRating": { "type": "number", "format": "double", "nullable": true }, "posterUrl": { "type": "string", "nullable": true }, "trailerUrl": { "type": "string", "nullable": true }, "videoUrl": { "type": "string", "nullable": true }, "countryId": { "type": "string", "format": "uuid" }, "categoryIds": { "type": "array", "items": { "type": "string", "format": "uuid" }, "nullable": true } } },
      "CreateGroupCommentDto": { "type": "object", "properties": { "content": { "type": "string", "nullable": true } } },
      "CreateGroupDto": { "type": "object", "properties": { "name": { "type": "string", "nullable": true }, "description": { "type": "string", "nullable": true }, "iconUrl": { "type": "string", "nullable": true }, "createdByUserId": { "type": "string", "format": "uuid" } } },
      "CreateGroupPostDto": { "type": "object", "properties": { "content": { "type": "string", "nullable": true }, "mediaUrl": { "type": "string", "nullable": true }, "mediaType": { "$ref": "#/components/schemas/MediaType" } } },
      "CreateReviewDto": { "type": "object", "properties": { "filmId": { "type": "string", "format": "uuid", "nullable": true }, "seriesId": { "type": "string", "format": "uuid", "nullable": true }, "rating": { "type": "integer", "format": "int32", "nullable": true }, "comment": { "type": "string", "nullable": true } } },
      "CreateSeasonRequestDto": { "type": "object", "properties": { "seasonNumber": { "type": "integer", "format": "int32" } } },
      "CreateSeriesDto": { "type": "object", "properties": { "title": { "type": "string", "nullable": true }, "description": { "type": "string", "nullable": true }, "releaseDate": { "type": "string", "format": "date-time" }, "imdbRating": { "type": "number", "format": "double", "nullable": true }, "posterUrl": { "type": "string", "nullable": true }, "trailerUrl": { "type": "string", "nullable": true }, "countryId": { "type": "string", "format": "uuid" }, "categoryIds": { "type": "array", "items": { "type": "string", "format": "uuid" }, "nullable": true } } },
      "CreateStoreItemDto": { "type": "object", "properties": { "name": { "type": "string", "nullable": true }, "description": { "type": "string", "nullable": true }, "iconUrl": { "type": "string", "nullable": true }, "price": { "type": "integer", "format": "int32" }, "type": { "$ref": "#/components/schemas/StoreItemType" }, "isLimited": { "type": "boolean" }, "availableFrom": { "type": "string", "format": "date-time", "nullable": true }, "availableUntil": { "type": "string", "format": "date-time", "nullable": true } } },
      "CreateTournamentDto": { "type": "object", "properties": { "name": { "type": "string", "nullable": true }, "startDate": { "type": "string", "format": "date-time" }, "endDate": { "type": "string", "format": "date-time" }, "totalFilms": { "type": "integer", "format": "int32" } } },
      "CreateWatchHistoryDto": { "type": "object", "properties": { "filmId": { "type": "string", "format": "uuid", "nullable": true }, "episodeId": { "type": "string", "format": "uuid", "nullable": true }, "progressMinutes": { "type": "integer", "format": "int32" }, "isCompleted": { "type": "boolean" } } },
      "CreateWeeklyMovieVoteDto": { "type": "object", "properties": { "filmId": { "type": "string", "format": "uuid" } } },
      "DeactivateAccountDto": { "type": "object", "properties": { "currentPassword": { "type": "string", "nullable": true } } },
      "EquipItemDto": { "type": "object", "properties": { "userInventoryId": { "type": "string", "format": "uuid" } } },
      "ForgotPasswordDto": { "type": "object", "properties": { "email": { "type": "string", "nullable": true } } },
      "Gender": { "enum": [0, 1], "type": "integer", "format": "int32" },
      "GroupMemberRole": { "enum": [0, 1, 2], "type": "integer", "format": "int32" },
      "LoginDto": { "type": "object", "properties": { "usernameOrEmail": { "type": "string", "nullable": true }, "password": { "type": "string", "nullable": true } } },
      "MediaType": { "enum": [0, 1], "type": "integer", "format": "int32" },
      "PurchaseItemDto": { "type": "object", "properties": { "storeItemId": { "type": "string", "format": "uuid" } } },
      "ReactionType": { "enum": [0, 1, 2, 3, 4, 5], "type": "integer", "format": "int32" },
      "RegisterDto": { "type": "object", "properties": { "username": { "type": "string", "nullable": true }, "email": { "type": "string", "nullable": true }, "password": { "type": "string", "nullable": true } } },
      "ResetPasswordDto": { "type": "object", "properties": { "email": { "type": "string", "nullable": true }, "code": { "type": "string", "nullable": true }, "newPassword": { "type": "string", "nullable": true } } },
      "StoreItemType": { "enum": [0, 1, 2, 3, 4], "type": "integer", "format": "int32" },
      "UpdateActorDto": { "type": "object", "properties": { "fullName": { "type": "string", "nullable": true }, "photoUrl": { "type": "string", "nullable": true }, "bio": { "type": "string", "nullable": true }, "dateOfBirth": { "type": "string", "format": "date-time", "nullable": true }, "dateOfDeath": { "type": "string", "format": "date-time", "nullable": true }, "countryName": { "type": "string", "nullable": true }, "gender": { "$ref": "#/components/schemas/Gender" }, "hasWonOscar": { "type": "boolean", "nullable": true } } },
      "UpdateCategoryDto": { "type": "object", "properties": { "name": { "type": "string", "nullable": true }, "description": { "type": "string", "nullable": true }, "slug": { "type": "string", "nullable": true } } },
      "UpdateCountryDto": { "type": "object", "properties": { "name": { "type": "string", "nullable": true }, "code": { "type": "string", "nullable": true }, "flagUrl": { "type": "string", "nullable": true }, "latitude": { "type": "number", "format": "double", "nullable": true }, "longitude": { "type": "number", "format": "double", "nullable": true } } },
      "UpdateEpisodeDto": { "type": "object", "properties": { "episodeNumber": { "type": "integer", "format": "int32", "nullable": true }, "title": { "type": "string", "nullable": true }, "durationMinutes": { "type": "integer", "format": "int32", "nullable": true }, "videoUrl": { "type": "string", "nullable": true } } },
      "UpdateFilmDto": { "type": "object", "properties": { "title": { "type": "string", "nullable": true }, "description": { "type": "string", "nullable": true }, "releaseDate": { "type": "string", "format": "date-time", "nullable": true }, "durationMinutes": { "type": "integer", "format": "int32", "nullable": true }, "imdbRating": { "type": "number", "format": "double", "nullable": true }, "posterUrl": { "type": "string", "nullable": true }, "trailerUrl": { "type": "string", "nullable": true }, "videoUrl": { "type": "string", "nullable": true }, "countryId": { "type": "string", "format": "uuid", "nullable": true }, "categoryIds": { "type": "array", "items": { "type": "string", "format": "uuid" }, "nullable": true } } },
      "UpdateGroupDto": { "type": "object", "properties": { "name": { "type": "string", "nullable": true }, "description": { "type": "string", "nullable": true }, "iconUrl": { "type": "string", "nullable": true } } },
      "UpdateGroupMemberRoleDto": { "type": "object", "properties": { "newRole": { "$ref": "#/components/schemas/GroupMemberRole" } } },
      "UpdateGroupPostDto": { "type": "object", "properties": { "content": { "type": "string", "nullable": true }, "mediaUrl": { "type": "string", "nullable": true }, "mediaType": { "$ref": "#/components/schemas/MediaType" } } },
      "UpdateNotificationPreferencesDto": { "type": "object", "properties": { "notifyStreakReminder": { "type": "boolean", "nullable": true }, "notifyStreakLost": { "type": "boolean", "nullable": true }, "notifyGroupPost": { "type": "boolean", "nullable": true }, "notifyGroupComment": { "type": "boolean", "nullable": true }, "notifyDuelResult": { "type": "boolean", "nullable": true }, "notifyWeeklyMovieResult": { "type": "boolean", "nullable": true }, "notifyCountryUnlocked": { "type": "boolean", "nullable": true } } },
      "UpdateProfileDto": { "type": "object", "properties": { "profilePictureUrl": { "type": "string", "nullable": true }, "bio": { "type": "string", "nullable": true } } },
      "UpdateSeriesDto": { "type": "object", "properties": { "title": { "type": "string", "nullable": true }, "description": { "type": "string", "nullable": true }, "releaseDate": { "type": "string", "format": "date-time", "nullable": true }, "imdbRating": { "type": "number", "format": "double", "nullable": true }, "posterUrl": { "type": "string", "nullable": true }, "trailerUrl": { "type": "string", "nullable": true }, "countryId": { "type": "string", "format": "uuid", "nullable": true }, "categoryIds": { "type": "array", "items": { "type": "string", "format": "uuid" }, "nullable": true } } },
      "UpdateStoreItemDto": { "type": "object", "properties": { "name": { "type": "string", "nullable": true }, "description": { "type": "string", "nullable": true }, "iconUrl": { "type": "string", "nullable": true }, "price": { "type": "integer", "format": "int32", "nullable": true }, "isActive": { "type": "boolean", "nullable": true }, "isLimited": { "type": "boolean", "nullable": true }, "availableFrom": { "type": "string", "format": "date-time", "nullable": true }, "availableUntil": { "type": "string", "format": "date-time", "nullable": true } } }
    },
    "securitySchemes": {
      "Bearer": { "type": "http", "description": "JWT Authorization header istifadə edərək giriş et. Nümunə: 'Bearer {token}'", "scheme": "Bearer" }
    }
  },
  "security": [{ "Bearer": [] }]
}
```
