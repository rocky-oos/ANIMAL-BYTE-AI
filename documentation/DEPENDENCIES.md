# Dependencies & Environment Variables

## Web & Backend (`package.json`)
- `react`, `react-dom` (^19.0.1)
- `express` (^4.21.2)
- `@google/genai` (latest) — Optional server-side Gemini AI content generation
- `multer` — Multipart media upload storage
- `archiver` — Release ZIP archive packaging
- `lucide-react` — Studio iconography
- `tailwindcss`, `@tailwindcss/vite` — Responsive dark theme UI
- `node:sqlite` (Node 22 built-in) — Persistent SQLite database
- `ffmpeg` / `ffprobe` (system binary) — Video rendering & media inspection

## Windows Desktop (`ANIMAL_BYTE_AI/windows/package.json`)
- `electron`, `electron-builder`, `ffmpeg-static`, `express`, `dotenv`

## Android Mobile (`ANIMAL_BYTE_AI/android/pubspec.yaml`)
- `sqflite`, `path_provider`, `file_picker`, `ffmpeg_kit_flutter_min_gpl`, `flutter_local_notifications`, `http`

## Optional Environment Variables
- `GEMINI_API_KEY`: Enables Gemini (`gemini-4-hydrogen`) AI script/storyboard/SEO generation. Without it, the free Local Offline Wildlife Engine remains fully operational.
- `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REDIRECT_URI`: Enables OAuth 2.0 YouTube uploads, scheduling, and live channel analytics.
