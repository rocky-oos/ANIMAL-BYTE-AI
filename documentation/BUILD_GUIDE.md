# ANIMAL BYTE AI — Build & Installation Guide

## 1. Prerequisites
- **Node.js** `>= 22.13` (includes built-in `node:sqlite`)
- **FFmpeg & FFprobe** installed on system PATH (required for MP4 export & media probing)
- **Windows Desktop EXE Build**: Windows 10/11 (or Linux + Wine), Node.js 22+, `electron-builder`
- **Android APK Build**: Flutter SDK `>= 3.24`, Android SDK Platform 35, Java 17

## 2. Website & Backend Build
```bash
npm install
npm run build
NODE_ENV=production npm start
```

## 3. Windows EXE Installer Build
```powershell
cd ANIMAL_BYTE_AI/build-scripts
.\build-windows.ps1
```
Output: `ANIMAL_BYTE_AI/windows/release/ANIMAL BYTE AI.exe` (includes desktop shortcut, start menu shortcut, bundled `ffmpeg-static`, cloud sync, local SQLite storage, and uninstaller).

## 4. Signed Android Release APK Build
1. Generate a release keystore:
```bash
keytool -genkey -v -keystore ANIMAL_BYTE_AI/android/keystore/animal-byte-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias animal_byte_release
```
2. Copy `ANIMAL_BYTE_AI/android/android/key.properties.example` to `ANIMAL_BYTE_AI/android/android/key.properties` and enter your keystore passwords.
3. Run:
```bash
./ANIMAL_BYTE_AI/build-scripts/build-android.sh
```
Output: `ANIMAL_BYTE_AI/android/build/app/outputs/flutter-apk/ANIMAL BYTE AI.apk` (and `app-release.apk`).
