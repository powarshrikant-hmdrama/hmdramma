# HM Drama AI Growth Bot

A full-stack YouTube growth studio and channel management workspace for **HM Drama** (Hindi, Marathi, and English original dramas), built with React, TypeScript, Tailwind CSS, Express, SQLite, Gemini AI (`@google/genai`), and official Google OAuth 2.0 + YouTube Data API v3 + YouTube Analytics API.

## Key Modules

1. **Main Dashboard**: Real YouTube channel metrics (subscribers, total views, videos, 7-day & 28-day views, subscriber growth, watch time, top videos, and recent uploads). Displays a clear disconnected state until YouTube OAuth is authorized.
2. **AI Drama Story Studio**: Generates original drama concepts, multi-language Hindi/Marathi/English scripts (30s, 50s, 60s, 90s, and long-form), character consistency sheets, scene-by-scene breakdowns, camera directions, and Google Flow video prompts.
3. **YouTube Title & SEO Assistant**: Produces 10 clickable title options, clarity & curiosity evaluations, A/B alternatives, SEO descriptions, tags, hashtags, and thumbnail text suggestions (framed transparently as recommendations, never guaranteed rankings).
4. **Thumbnail Studio**: Plans 16:9 standard and 9:16 Shorts thumbnails with AI image prompts, overlay typography, facial expression direction, color palettes, and interactive visual composition previews.
5. **Video Upload & Publishing Manager**: Multipart video + thumbnail upload to YouTube via Data API v3, strictly defaulting every upload to **Private** and requiring explicit confirmation before uploading, plus a Publishing Calendar and YouTube scheduled `publishAt` support.
6. **YouTube Analytics & Growth Insights**: Separates real YouTube Data/Analytics API metrics (views over time, subscriber growth, watch time, average view duration, retention percentage, Shorts vs. Long-form comparison) from AI-generated strategic interpretations.
7. **AI Content Strategy**: Weekly drama content planner with Approve, Edit, Reject, and Complete controls.
8. **Comment Management**: Fetches real video comments, clusters audience questions/feedback via AI, and drafts Hindi/Marathi/English replies requiring manual edit and approval before posting.
9. **Automation Center**: 7 configurable workflows (ideas, scripts, production prompts, SEO metadata, staging to planner, performance review, and weekly growth reports) with approval gates.
10. **Settings**: Channel preferences, OAuth status, redirect URI reference, and local data management.

## Environment Variables

Copy `.env.example` to `.env` (or configure secrets in your hosting environment):

- `GEMINI_API_KEY`: Server-side Gemini API key (never exposed to browser).
- `APP_URL`: Public URL of the app (used for OAuth redirect URI construction).
- `GOOGLE_CLIENT_ID`: Google Cloud OAuth 2.0 Web Client ID.
- `GOOGLE_CLIENT_SECRET`: Google Cloud OAuth 2.0 Web Client Secret.
- `SQLITE_DB_PATH`: Optional SQLite database file path (defaults to `./data/hm_drama.db`).

## Google OAuth 2.0 & YouTube API Setup

1. Open [Google Cloud Console](https://console.cloud.google.com/).
2. Create or select a project.
3. Navigate to **APIs & Services > Library** and enable:
   - **YouTube Data API v3**
   - **YouTube Analytics API**
4. Navigate to **APIs & Services > OAuth consent screen**:
   - Choose **External** (or Internal for Workspace), fill in app details (`HM Drama AI Growth Bot`).
   - Add scopes: `youtube.readonly`, `youtube.upload`, `youtube.force-ssl`, `yt-analytics.readonly`.
   - While in Testing mode, add your YouTube channel Google account under **Test users**.
5. Navigate to **APIs & Services > Credentials > Create Credentials > OAuth client ID**:
   - Application type: **Web application**.
   - Authorized Redirect URIs: add `<YOUR_APP_URL>/api/auth/youtube/callback` (exact URL is also displayed in the app's **Settings** page).
6. Copy the **Client ID** and **Client Secret** into `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.

## Local Development & Testing

```bash
npm install
npm run dev      # Starts Express + Vite dev server on port 3000
npm test         # Runs backend SQLite & API unit tests
npm run lint     # TypeScript type-check
npm run build    # Builds frontend into dist/
npm start        # Runs production server on port 3000
```

## Database Migration Path

The MVP uses `better-sqlite3` with WAL mode (`server/db.ts`). To migrate to PostgreSQL / Cloud SQL in production, replace the repository helper functions in `server/db.ts` with `pg` or Drizzle ORM parameterized queries preserving the exact TypeScript interfaces in `src/types.ts`.
