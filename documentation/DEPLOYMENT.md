# ANIMAL BYTE AI — Cloud Deployment & Free-Tier Setup Guide

This architecture is designed to work across completely separate Wi-Fi / cellular networks (phone at office, laptop at home, browser anywhere) with **zero localhost or same-LAN requirements**.

---

## 1. Free-First Hosting Options

### Option A: Single-Service Public HTTPS Backend + Frontend (Cloud Run / Render / Fly.io)
The Express server (`server.ts` / `dist/server.js`) serves both the compiled React SPA (`dist/`) and the REST + Sync + FFmpeg API (`/api/*`) on one HTTPS origin.
- Simply deploy the repository and set environment variables (never committed to Git):
  - `APP_URL` — Public HTTPS URL of your deployment.
  - `GEMINI_API_KEY` — Optional free Google AI Studio key (otherwise the built-in Offline Wildlife Engine runs free with 0 API usage).
  - `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REDIRECT_URI` — Optional Google Cloud OAuth credentials for live YouTube uploads & channel management.

### Option B: Cloudflare Pages (Frontend) + Supabase PostgreSQL/Auth/Storage (Cloud Metadata) + FFmpeg Worker
1. **Cloudflare Pages** (Free tier: unlimited static bandwidth, automatic HTTPS):
   - Build command: `npm install && npm run build`
   - Output directory: `dist`
   - Environment variable: `VITE_API_BASE_URL=https://<your-https-backend>`
2. **Supabase** (Free tier):
   - Run `/cloud/supabase_schema.sql` inside the Supabase **SQL Editor**.
   - Limits on Supabase Free Tier:
     - **Database**: 500 MB PostgreSQL storage (sufficient for tens of thousands of scripts, storyboards, timelines & calendar items).
     - **File Storage**: 1 GB storage + 5 GB/month egress (store lightweight thumbnails/backups in the cloud while raw heavy 4K MP4 videos stay local on Windows/Android).
     - **Inactivity Pause**: Free Supabase projects pause after 7 days of zero traffic and resume within ~30s on dashboard wake.

---

## 2. One-Time GitHub Actions Setup for Windows EXE & Android APK

Because Windows installers (`ANIMAL BYTE AI.exe`) require Windows + NSIS and Android builds (`ANIMAL BYTE AI.apk`) require Flutter + Android SDK + Java 17, GitHub Actions builds both automatically on GitHub's hosted runners (`windows-latest` & `ubuntu-latest`):

1. Create a free GitHub repository and push this project (`ANIMAL_BYTE_AI`).
2. Open the **Actions** tab -> select **Build ANIMAL BYTE AI Distributables** -> click **Run workflow**.
3. Wait ~5–8 minutes for all 4 jobs (`build-web`, `build-windows-exe`, `build-android-apk`, `package-release`) to complete.
4. Download:
   - `ANIMAL_BYTE_AI_Windows_EXE` -> `ANIMAL BYTE AI.exe`
   - `ANIMAL_BYTE_AI_Android_APK` -> `ANIMAL BYTE AI.apk`
   - `ANIMAL_BYTE_AI_Compiled_Release` -> Combined ZIP with compiled installers.

### Optional Release Android Keystore Secrets
For Google Play or fixed upgrade signatures across future versions, add these GitHub Repository Secrets:
- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_STORE_PASSWORD`
- `ANDROID_KEY_PASSWORD`
- `ANDROID_KEY_ALIAS`
(If omitted, the workflow safely generates an ephemeral signing keystore for installable CI test APKs without failing.)

---

## 3. One-Time YouTube OAuth Setup

1. In [Google Cloud Console](https://console.cloud.google.com/), enable **YouTube Data API v3**.
2. Create an **OAuth 2.0 Client ID** (Web application).
3. Add Authorized Redirect URI: `https://<YOUR-PUBLIC-HTTPS-URL>/api/youtube/callback`.
4. Add `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, and `YOUTUBE_REDIRECT_URI` to your server Secrets/environment.
5. In the web app (**YouTube & Calendar -> Authorize YouTube OAuth**), grant permission once. Tokens are encrypted/stored server-side and auto-refreshed cleanly.
