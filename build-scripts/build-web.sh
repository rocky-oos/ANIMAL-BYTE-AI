#!/usr/bin/env bash
set -euo pipefail

echo "[ANIMAL BYTE AI] Building Website & Backend bundle..."
npm install
npm run build
echo "[ANIMAL BYTE AI] Website & Backend build complete in dist/"
