#!/usr/bin/env sh
# Downloads the Vosk small English model used for live (browser and Android) speech recognition.
#
# Output (both git-ignored, never commit them):
#   web/public/speech-model/vosk-model-small-en-us-0.15/   extracted model folder
#   web/public/speech-model/model.tar.gz                    archive that vosk-browser loads from /speech-model/
#   web/android/app/src/main/assets/speech-model/          copy of the above for the Android build
#
# Idempotent: when the model is already in place, nothing is downloaded again. The Android copy
# is refreshed on every run so it always matches web/public/speech-model/.
set -eu

MODEL_NAME=vosk-model-small-en-us-0.15
MODEL_URL="https://alphacephei.com/vosk/models/${MODEL_NAME}.zip"

SCRIPT_DIR=$(cd "$(dirname "$0")" && pwd)
WEB_DIR=$(cd "$SCRIPT_DIR/.." && pwd)
PUBLIC_DIR="$WEB_DIR/public/speech-model"
ANDROID_DIR="$WEB_DIR/android/app/src/main/assets/speech-model"
MARKER="$PUBLIC_DIR/.model-ready"

log() { printf '%s\n' "fetch-speech-model: $*"; }

command -v python3 >/dev/null 2>&1 || { log "python3 is required to verify and extract the zip"; exit 1; }
command -v tar >/dev/null 2>&1 || { log "tar is required"; exit 1; }

if [ -f "$MARKER" ] && [ "$(cat "$MARKER")" = "$MODEL_NAME" ] && [ -f "$PUBLIC_DIR/model.tar.gz" ]; then
  log "model already present in web/public/speech-model"
else
  if command -v curl >/dev/null 2>&1; then FETCH="curl -fL --retry 3 -o"; elif command -v wget >/dev/null 2>&1; then FETCH="wget -q -O"; else
    log "curl or wget is required"; exit 1
  fi

  # Fresh working directories: downloaded data is untrusted and is never executed.
  WORK=$(mktemp -d "${TMPDIR:-/tmp}/speech-model.XXXXXX")
  trap 'rm -rf "$WORK"' EXIT
  DOWNLOAD_DIR="$WORK/download"
  EXTRACT_DIR="$WORK/extract"
  mkdir -p "$DOWNLOAD_DIR" "$EXTRACT_DIR"
  ZIP="$DOWNLOAD_DIR/$MODEL_NAME.zip"

  log "downloading $MODEL_URL (about 40 MB)"
  # shellcheck disable=SC2086
  $FETCH "$ZIP" "$MODEL_URL"

  # Verify it really is a zip archive whose entries pass a CRC check before extracting anything.
  if ! python3 -I -m zipfile -t "$ZIP" >/dev/null; then
    log "downloaded file is not a valid zip archive"
    exit 1
  fi

  python3 -I -m zipfile -e "$ZIP" "$EXTRACT_DIR"
  if [ ! -f "$EXTRACT_DIR/$MODEL_NAME/conf/model.conf" ] && [ ! -f "$EXTRACT_DIR/$MODEL_NAME/am/final.mdl" ]; then
    log "archive does not contain the expected $MODEL_NAME folder"
    exit 1
  fi

  # vosk-browser downloads a .tar.gz whose first path component is stripped on extraction.
  tar -czf "$WORK/model.tar.gz.partial" -C "$EXTRACT_DIR" "$MODEL_NAME"

  mkdir -p "$PUBLIC_DIR"
  rm -rf "$PUBLIC_DIR/$MODEL_NAME"
  mv "$EXTRACT_DIR/$MODEL_NAME" "$PUBLIC_DIR/$MODEL_NAME"
  mv "$WORK/model.tar.gz.partial" "$PUBLIC_DIR/model.tar.gz"
  printf '%s' "$MODEL_NAME" > "$MARKER"
  log "installed into $PUBLIC_DIR"
fi

if [ -d "$WEB_DIR/android/app" ]; then
  rm -rf "$ANDROID_DIR"
  mkdir -p "$ANDROID_DIR"
  # Copy only the extracted model folder: the archive would double the APK size.
  rm -rf "$ANDROID_DIR" && mkdir -p "$ANDROID_DIR"
  cp -R "$PUBLIC_DIR/$MODEL_NAME" "$ANDROID_DIR/"
  log "copied to $ANDROID_DIR"
else
  log "web/android/app not found, skipping the Android copy"
fi
