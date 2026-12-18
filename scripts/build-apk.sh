#!/usr/bin/env bash
# Reproducible SelfENG Android release build.
#
#   scripts/build-apk.sh            build, sign, verify and publish
#   PUBLISH=0 scripts/build-apk.sh  build and verify only
#
# Web assets and `cap sync` run locally in node:22-alpine (no host node needed).
# Gradle runs on the build server, which has the Android SDK, JDK 17 and the
# signing properties in ~/.gradle/gradle.properties (never in this repo).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
API_BASE="${VITE_API_BASE:-https://selfeng.app}"
PUBLISH="${PUBLISH:-1}"
REMOTE_DIR="apk-build-ci"
# shellcheck source=scripts/remote.sh
source "$ROOT/scripts/remote.sh"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

echo "==> 1/4 web build (capacitor mode, API $API_BASE) + cap sync"
docker run --rm -e VITE_API_BASE="$API_BASE" -v "$ROOT/web:/web" -w /web node:22-alpine sh -euc "
  npm ci --no-audit --no-fund >/dev/null
  npm run build:apk >/dev/null
  # The speech model ships once, from android assets; never copy the public browser copy into the APK.
  rm -rf /web/dist/speech-model
  npx cap sync android
  chown -R $(id -u):$(id -g) /web/node_modules /web/dist /web/android
"
grep -q "$API_BASE" "$ROOT"/web/dist/assets/*.js || { echo "API base missing from APK bundle" >&2; exit 1; }

echo "==> 2/4 ship android project to build server"
tar -C "$ROOT/web" -czf "$WORK/android.tgz" \
  --exclude='android/app/build' --exclude='android/build' --exclude='android/.gradle' \
  android node_modules/@capacitor
ls -lh "$WORK/android.tgz" | awk '{print "   " $5}'
upload "$WORK/android.tgz" /tmp/selfeng-android.tgz

echo "==> 3/4 gradle assembleRelease + verify"
# Gradle runs detached (nohup) and is polled with short SSH calls: a dropped connection no longer
# kills the build or leaves this script hanging after the APK is already built.
cat > "$WORK/gradle.sh" <<'REMOTE'
set -euo pipefail
DIR="$HOME/$1"
export ANDROID_HOME="$HOME/android-sdk"
export JAVA_HOME="$(dirname "$(dirname "$(readlink -f "$(command -v java)")")")"
BT="$ANDROID_HOME/build-tools/$(ls "$ANDROID_HOME/build-tools" | sort -V | tail -1)"
rm -rf "$DIR" && mkdir -p "$DIR" && tar -C "$DIR" -xzf /tmp/selfeng-android.tgz
echo "sdk.dir=$ANDROID_HOME" > "$DIR/android/local.properties"
cd "$DIR/android"
# gradlew reads stdin; without </dev/null it would swallow the rest of this script.
./gradlew --no-daemon -q assembleRelease </dev/null
APK="$DIR/android/app/build/outputs/apk/release/app-release.apk"
"$BT/apksigner" verify --print-certs "$APK" | head -2
"$BT/aapt" dump badging "$APK" | grep -E "^package:|^application-label:|uses-permission:" | sed 's/^/   /'
cp "$APK" /tmp/selfeng-release.apk
ls -lh /tmp/selfeng-release.apk
REMOTE
upload "$WORK/gradle.sh" /tmp/selfeng-gradle.sh
"${SSH[@]}" "rm -f /tmp/selfeng-gradle.status; nohup bash -c 'bash /tmp/selfeng-gradle.sh $REMOTE_DIR > /tmp/selfeng-gradle.log 2>&1; echo \$? > /tmp/selfeng-gradle.status' >/dev/null 2>&1 &"
status=""
for _ in $(seq 1 120); do
  sleep 10
  status="$(timeout 60 "${SSH[@]}" "cat /tmp/selfeng-gradle.status 2>/dev/null" || true)"
  [ -n "$status" ] && break
done
timeout 60 "${SSH[@]}" "cat /tmp/selfeng-gradle.log" || true
if [ "$status" != "0" ]; then
  echo "gradle build failed or timed out (status '${status:-none}')" >&2
  exit 1
fi

if [ "$PUBLISH" = "1" ]; then
  echo "==> 4/4 publish"
  "${SSH[@]}" "cp /tmp/selfeng-release.apk /home/ubuntu/selfeng/backend/frontend/selfeng.apk \
    && curl -fsS -o /dev/null -w 'published: HTTP %{http_code}, %{size_download} bytes\\n' http://127.0.0.1:8000/selfeng.apk"
fi
