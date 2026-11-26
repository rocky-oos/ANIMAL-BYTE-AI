# ANIMAL BYTE AI — Installation Guide

This guide covers installing and running **ANIMAL BYTE AI — Creator Studio** on Web, Windows Desktop, and Android.

---

## 1. Website (Any Browser, Any Network)

1. Open the hosted HTTPS Web Studio URL in Chrome, Edge, Safari, or Firefox.
2. On first visit, register your studio account (email + name + password). Your password is salted and hashed with `scrypt`.
3. All projects, scripts, storyboards, and calendar entries saved in your workspace are immediately available for Windows Desktop and Android Sync over HTTPS.

---

## 2. Windows Desktop Application (`ANIMAL BYTE AI.exe`)

### Installing from GitHub Actions Build Artifacts
1. Run the GitHub Actions workflow `.github/workflows/build-distributables.yml` (push to `main` or trigger **workflow_dispatch**).
2. Download the **`ANIMAL_BYTE_AI_Windows_EXE`** artifact (`ANIMAL BYTE AI.exe`).
3. Double-click `ANIMAL BYTE AI.exe` to run the NSIS Setup wizard:
   - Choose an installation folder (or keep the default `Program Files\ANIMAL BYTE AI`).
   - Allow desktop and Start Menu shortcut creation.
4. Launch **ANIMAL BYTE AI Creator Studio**.
   - Media files and renders are processed locally via bundled `ffmpeg-static` and stored under `%APPDATA%\ANIMAL BYTE AI\ANIMAL_BYTE_AI_Data`.
   - Use **Builds & Settings -> Cloud Sync** to connect to your hosted HTTPS backend URL (`CLOUD_SYNC_URL`) with the same email & password so your home laptop stays synced with your phone at the office.

### Building `ANIMAL BYTE AI.exe` Locally on Windows 10/11
```powershell
npm install
npm run build
.\ANIMAL_BYTE_AI\build-scripts\build-windows.ps1
```
Output installer: `ANIMAL_BYTE_AI\windows\release\ANIMAL BYTE AI.exe`.

---

## 3. Android Mobile Application (`ANIMAL BYTE AI.apk`)

### Installing on an Android Phone
1. Download `ANIMAL BYTE AI.apk` (built from `ANIMAL_BYTE_AI_Android_APK` artifact in GitHub Actions).
2. On your Android device, open **Settings -> Security / Apps -> Install unknown apps** and permit your browser or Files app.
3. Tap `ANIMAL BYTE AI.apk` -> **Install**.
4. Open **ANIMAL BYTE AI**:
   - Sign in with the same Cloud Account email, password, and hosted HTTPS Backend URL.
   - Create projects offline or online; edits queue in local SQLite (`sqflite`) and sync automatically when internet returns.
   - Tap **Export MP4** in the Editor tab to render H.264 MP4 directly on your phone using local `FFmpegKit`.

### Building `ANIMAL BYTE AI.apk` Locally (macOS/Linux/Windows with Flutter & Android SDK)
```bash
cd ANIMAL_BYTE_AI/android
flutter pub get
flutter build apk --release
```
Output APK: `ANIMAL_BYTE_AI/android/build/app/outputs/flutter-apk/app-release.apk`.

---

## 4. Complete Release ZIP (`ANIMAL_BYTE_AI_COMPLETE_RELEASE.zip`)

Download `ANIMAL_BYTE_AI_COMPLETE_RELEASE.zip` directly from **Builds & Settings -> Download Complete ZIP** inside the web app or via `/api/deliverables/download-zip`.
No `.env` secrets, private keys, Android `.jks` keystores, or user `.db` databases are ever included inside the ZIP.
