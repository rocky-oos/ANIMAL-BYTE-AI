#!/usr/bin/env bash
set -euo pipefail

echo "[ANIMAL BYTE AI] Building Signed Release Android APK..."
cd "$(dirname "$0")/../android"

if ! command -v flutter >/dev/null 2>&1; then
  echo "Error: Flutter SDK is not installed in PATH."
  exit 1
fi

if [ ! -f "android/gradlew" ]; then
  echo "Bootstrapping Gradle wrapper for ANIMAL BYTE AI Android..."
  rm -rf /tmp/animal_byte_flutter_tpl
  flutter create /tmp/animal_byte_flutter_tpl --platforms=android --org com.animalbyteai --project-name animal_byte_ai
  cp /tmp/animal_byte_flutter_tpl/android/gradlew android/gradlew
  cp /tmp/animal_byte_flutter_tpl/android/gradlew.bat android/gradlew.bat
  mkdir -p android/gradle/wrapper
  cp -r /tmp/animal_byte_flutter_tpl/android/gradle/wrapper/* android/gradle/wrapper/
  chmod +x android/gradlew
  rm -rf /tmp/animal_byte_flutter_tpl
fi

flutter pub get
flutter analyze --no-fatal-infos

if [ ! -f "android/key.properties" ]; then
  echo "Notice: android/key.properties not found. Building unsigned release APK (configure android/key.properties for release signing)."
fi

flutter build apk --release
cp build/app/outputs/flutter-apk/app-release.apk "build/app/outputs/flutter-apk/ANIMAL BYTE AI.apk"

echo "[ANIMAL BYTE AI] APK output located at android/build/app/outputs/flutter-apk/ANIMAL BYTE AI.apk"
