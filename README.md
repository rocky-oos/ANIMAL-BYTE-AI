# ANIMAL BYTE AI — Creator Studio

Complete multi-platform wildlife documentary and short-form video creation studio with cross-network HTTPS cloud sync across **Web**, **Windows Desktop**, and **Android**.

## Multi-Platform Capabilities

- **Cross-Network Cloud Sync (`/api/sync/pull`, `/api/sync/push`)**: Sign in with the same account on your mobile phone (office Wi-Fi / cellular), Windows laptop (home Wi-Fi), and browser anywhere. Syncs projects, scripts, storyboards, timelines, calendar plans, preferences, and conflict-safe versions with offline mutation queueing.
- **AUTO MODE**: Species & topic generator in **English & Hindi**, **15s / 30s / 45s / 60s** durations, **9:16 / 16:9 / 1:1** formats, wildlife facts, documentary script, hook, storyboard, subtitles, SEO metadata, thumbnail concept, voiceover preview, and automatic timeline assembly.
- **MANUAL & HYBRID MODE**: 5-track non-linear editor (`V1` Video, `V2` Overlay, `A1` Voiceover, `A2` Music & SFX, `T1` Subtitles & Titles) with drag-and-drop, trim, split, crop/resize, duplicate, delete, merge, zoom, color grading presets + Brightness/Contrast/Saturation/Exposure, audio volume + fade-in/fade-out, microphone voiceover recording, undo/redo, autosave, `.animalbyte.json` Windows desktop bundle export, and real H.264 MP4 rendering (`ffmpeg`).
- **YOUTUBE CREATOR TOOLS**: Monthly & Weekly release calendar, OAuth 2.0 channel authorization, **MY YOUTUBE VIDEOS** viewer & metadata/thumbnail editor (with explicit confirmation before modifying live videos), and real channel analytics.

## Repository Layout

```text
ANIMAL_BYTE_AI/
  website/                 # Responsive React + Tailwind v4 Web Studio & production dist/
  windows/                 # Electron Desktop App + NSIS Installer config (ANIMAL BYTE AI.exe)
  android/                 # Flutter Android App + Gradle Release Signing (ANIMAL BYTE AI.apk)
  backend/                 # Express API, Auth (scrypt), Sync Engine, FFmpeg Renderer, Gemini AI, YouTube OAuth
  shared/                  # Shared TypeScript presets, wildlife knowledge engine & types
  database/                # SQLite schema & workspace seed utilities
  cloud/                   # Free-first Supabase PostgreSQL schema & RLS policies (supabase_schema.sql)
  assets/                  # Wildlife documentary imagery & starter audio beds
  documentation/           # Installation, Deployment, Architecture/API, Build, Dependency & Troubleshooting docs
  build-scripts/           # Reproducible build scripts for Web, Windows & Android
  .github/workflows/       # GitHub Actions multi-platform CI builder (build-distributables.yml)
```

## Quick Start (Web + Cloud Backend)

1. Copy `.env.example` to `.env` and optionally configure `GEMINI_API_KEY` and `YOUTUBE_CLIENT_ID` / `YOUTUBE_CLIENT_SECRET`.
2. Ensure `ffmpeg` and `ffprobe` are available on `PATH`.
3. Run `npm install` and `npm run dev` (starts Express + Vite on port `3000`).
4. For production single-server deployment, run `npm run build && npm start`.

See `/documentation/INSTALLATION.md`, `/documentation/DEPLOYMENT.md`, `/documentation/ARCHITECTURE_AND_API.md`, and `/documentation/TROUBLESHOOTING.md` for step-by-step guides.
