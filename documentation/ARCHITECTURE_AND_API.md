# ANIMAL BYTE AI — Architecture & API Reference

## 1. Cross-Platform Architecture

```text
  +--------------------+        +-------------------------+        +----------------------+
  |   Web Studio       |        |  Windows Desktop (EXE)  |        |  Android Mobile (APK)|
  |  React 19 + Vite   |        |  Electron + Local SQLite|        |  Flutter + sqflite   |
  |  Offline Queue     |        |  + Bundled ffmpeg-static|        |  + FFmpegKit Local   |
  +---------+----------+        +------------+------------+        +-----------+----------+
            |                                |                                 |
            +----------------------- HTTPS + Bearer Token ---------------------+
                                             |
                                             v
                      +----------------------------------------------+
                      |    Public HTTPS Cloud Backend (Express.js)   |
                      |  Auth (scrypt) | Sync Engine | AI | YouTube  |
                      |  SQLite / Supabase PostgreSQL | FFmpeg MP4   |
                      +----------------------------------------------+
```

## 2. Core REST & Sync Endpoints (`/api`)

### Authentication
- `GET /api/auth/status` — Check first-run user presence, Gemini status, and YouTube OAuth configuration.
- `POST /api/auth/register` — Create account (salted `scrypt` password hash + starter wildlife assets).
- `POST /api/auth/login` — Authenticate and receive a 7-day Bearer session token.
- `POST /api/auth/logout` — Revoke current session token.
- `GET /api/auth/me` — Fetch active authenticated user profile.
- `PATCH /api/auth/profile` — Update name, preferred language (`en`/`hi`), and default format (`9:16`/`16:9`/`1:1`).

### Cross-Device Sync Engine
- `GET /api/sync/status` — Inspect last sync timestamp, project/calendar counts, and version clock.
- `GET /api/sync/pull?since=<ISO>` — Pull user projects, calendar entries, profile, and studio metadata updated after `since`.
- `POST /api/sync/push` — Submit batched offline mutations (`mutationId`, `entityType`, `action`, `clientUpdatedAt`, `payload`) with:
  - **Idempotent deduplication** via `processed_sync_mutations`.
  - **Last-write-wins & stale-conflict detection** (`conflicts[]` returned when server timestamp is newer).

### Wildlife AI & Studio Projects
- `POST /api/ai/generate` — Generate species facts, hook, script, storyboard scenes (`15s`/`30s`/`45s`/`60s`), subtitles, and SEO metadata in English (`en`) or Hindi (`hi`).
- `GET /api/projects` / `POST /api/projects` / `PUT /api/projects/:id` / `DELETE /api/projects/:id`
- `GET /api/projects/:id/package` — Export portable `.animalbyte.json` bundle for Windows Desktop offline editing.

### Media, Rendering & Deliverables
- `GET /api/media` / `POST /api/media/upload` / `DELETE /api/media/:id`
- `GET /api/renders` / `POST /api/renders` / `POST /api/renders/:id/retry` / `DELETE /api/renders/:id`
- `GET /api/deliverables/status` / `POST /api/deliverables/build-zip` / `GET /api/deliverables/download-zip`

### Calendar & Official YouTube Channel Management
- `GET /api/calendar` / `POST /api/calendar` / `PATCH /api/calendar/:id` / `DELETE /api/calendar/:id`
- `GET /api/youtube/status` / `GET /api/youtube/auth-url` / `GET /api/youtube/callback` / `POST /api/youtube/disconnect`
- `POST /api/youtube/upload` — Upload completed MP4 with explicit consent (`userAuthorizedConfirmation: true`).
- `GET /api/youtube/videos` — List channel's existing YouTube videos, privacy status, publish date, and live statistics.
- `PATCH /api/youtube/videos/:videoId` — Update video title/description/tags/privacy/schedule (requires `userConfirmedUpdate: true`).
- `POST /api/youtube/videos/:videoId/thumbnail` — Upload custom video thumbnail (requires `userConfirmedUpdate: true`).
