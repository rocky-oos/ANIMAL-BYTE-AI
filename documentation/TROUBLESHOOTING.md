# ANIMAL BYTE AI — Troubleshooting Guide

## 1. Sync & Connectivity

- **Status shows `Offline` or `Sync Pending`**:
  - Edits are safely saved locally (Browser queue / Windows SQLite / Android SQLite).
  - Verify your device has internet access and the **Cloud Backend URL** in **Builds & Settings** uses `https://` (not `http://localhost` when outside your machine).
  - Click **Sync Now** once reconnected to flush pending mutations.
- **Status shows `Sync Error`**:
  - Your session token may have expired or a newer edit occurred on another device (`409 Conflict`).
  - Click **Sync Now** to pull the latest cloud state, or sign out and sign back in with your email and password.

## 2. Auto Mode & AI Generation

- **`Gemini API not configured` notice**:
  - Set `GEMINI_API_KEY` in the server environment (Secrets panel) or switch **Generation Engine** to **Local Offline Wildlife Engine (Free)** which generates structured scripts, storyboards, hooks, subtitles, and SEO packages locally with no API limits.
- **AI quota limit reached**:
  - Free-tier Gemini keys enforce requests-per-minute/day quotas. The studio automatically falls back or allows switching to **Local Offline Wildlife Engine**.

## 3. Video Rendering & Media

- **FFmpeg render fails in Web/Desktop**:
  - Verify `ffmpeg` and `ffprobe` are installed and accessible on PATH (Windows Electron bundles `ffmpeg-static` automatically).
  - Check that timeline clips do not reference deleted media assets.
- **Android APK fails to install ("App not installed" / Parse error)**:
  - Uninstall any older build signed with a different ephemeral CI keystore before installing a new build, or configure permanent `ANDROID_KEYSTORE_*` secrets in GitHub Actions.

## 4. YouTube Authorization & Video Editing

- **"You must authorize YouTube OAuth"**:
  - Confirm `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, and `YOUTUBE_REDIRECT_URI` are set on the backend and click **Authorize YouTube OAuth**.
- **Editing a live YouTube video fails (`400 Confirmation Required`)**:
  - Modifying live published YouTube metadata requires checking the explicit confirmation box before saving changes.
