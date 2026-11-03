#!/usr/bin/env bash
# Windows TEST installer on a Windows build machine (Git Bash), the path proven in process.md Entry 42 (2026-11-03).
# Unsigned, no update feed, release-check with --allow-placeholders: for QA only, never ship it.
# Needs: Node 22 on PATH, VS Build Tools (C++), resources/bin-win32-x64 (FFmpeg LGPL), node_modules/.remotion Chrome Headless
# Shell (ensureBrowser), resources/engines-win32-x64 (prepare-engines), resources/catalogue + resources/sample (build-loops /
# build-sample), and a key folder OUTSIDE the repo:
#   $EM_KEYS_DIR/licence-public-A1.hex   public key hex from the License Admin app (Keys)
#   $EM_KEYS_DIR/release-private.pem     Ed25519 release private key (PEM) — secret
#   $EM_KEYS_DIR/engine-public.b64       its public key (SPKI DER, base64)
# Usage: EM_KEYS_DIR=/c/path/to/keys bash scripts/build-win-test.sh   → release/<version>/Expertmotion-Setup-<version>-win-x64.exe
set -euo pipefail
cd "$(dirname "$0")/.."
: "${EM_KEYS_DIR:?set EM_KEYS_DIR to the folder with licence-public-A1.hex, release-private.pem, engine-public.b64}"
export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=4096}"
export EM_LICENSE_PUBLIC_KEY_A1_HEX="$(tr -d '\r\n ' < "$EM_KEYS_DIR/licence-public-A1.hex")"
export EM_ENGINE_PUBLIC_KEY_B64="$(tr -d '\r\n ' < "$EM_KEYS_DIR/engine-public.b64")"
export EM_RELEASE_PRIVATE_KEY_PEM="$(cat "$EM_KEYS_DIR/release-private.pem")"
export EM_OBFUSCATE_MAX_BYTES="${EM_OBFUSCATE_MAX_BYTES:-2500000}"
node scripts/release-check.mjs --allow-placeholders
# Fresh outputs every time: harden rewrites dist/ in place (bytecode loaders, obfuscated bundles) and must run exactly once.
npm run build -w @expertmotion/ui
npm run build:bundle -w @expertmotion/engine
npm run build -w @expertmotion/service
npm run build:release -w @expertmotion/service
npm run build:main -w @expertmotion/desktop
node scripts/stage-desktop.mjs --platform=win32 --arch=x64
(cd apps/desktop && node scripts/harden.mjs)
VERSION="$(node -p "require('./apps/desktop/package.json').version")"
rm -rf "release/$VERSION"
(cd apps/desktop && npx electron-builder --win nsis --x64 --config electron-builder.config.cjs --publish never -c.npmRebuild=false -c.win.signExecutable=false)
node scripts/check-asar-deps.mjs "release/$VERSION/win-unpacked/resources/app.asar"
sha256sum "release/$VERSION/Expertmotion-Setup-$VERSION-win-x64.exe"
