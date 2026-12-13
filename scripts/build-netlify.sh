#!/usr/bin/env bash
# Compile Android on a Linux build worker, publish only after verifying the APK.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"
CACHE="${OUTLAND_TOOL_CACHE:-${HOME}/.cache/outland-android}"
mkdir -p "$CACHE"
export GRADLE_USER_HOME="${GRADLE_USER_HOME:-$CACHE/gradle-home}"
rm -rf "$ROOT/netlify-dist"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

download() {
  curl --fail --location --silent --show-error --retry 3 --connect-timeout 20 "$1" -o "$2"
}
verify() {
  printf '%s  %s\n' "$1" "$2" | sha256sum --check --status
}
# Gradle 8.9 supports Java 17 and 21. Do not use Netlify's default Java 25.
compatible_java() {
  [[ -x "$1/bin/java" && -x "$1/bin/javac" ]] &&
    "$1/bin/java" -version 2>&1 | grep -Eq 'version "(17|21)([."]|$)'
}
JDK=""
for candidate in "${JAVA_HOME:-/nonexistent}" /usr/lib/jvm/java-17-openjdk-amd64 /usr/lib/jvm/java-21-openjdk-amd64 "$CACHE/jdk17"; do
  if compatible_java "$candidate"; then JDK="$candidate"; break; fi
done
if [[ -z "$JDK" ]]; then
  echo 'Preparing Temurin JDK 17'
  download 'https://api.adoptium.net/v3/assets/latest/17/hotspot?architecture=x64&image_type=jdk&os=linux&vendor=eclipse' "$tmp/jdk.json"
  python3 - "$tmp/jdk.json" > "$tmp/jdk-info" <<'PY'
import json, re, sys
p=json.load(open(sys.argv[1]))[0]["binary"]["package"]
assert re.fullmatch(r"[0-9a-f]{64}", p["checksum"])
assert p["link"].startswith("https://github.com/adoptium/temurin17-binaries/releases/download/")
print(p["link"]); print(p["checksum"])
PY
  mapfile -t info < "$tmp/jdk-info"
  download "${info[0]}" "$tmp/jdk.tar.gz"
  verify "${info[1]}" "$tmp/jdk.tar.gz"
  mkdir -p "$CACHE/jdk17"
  tar -xzf "$tmp/jdk.tar.gz" --strip-components=1 -C "$CACHE/jdk17"
  JDK="$CACHE/jdk17"
fi
export JAVA_HOME="$JDK"
export PATH="$JAVA_HOME/bin:$PATH"
java -version

export ANDROID_HOME="${ANDROID_HOME:-$CACHE/sdk}"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
SDKMANAGER="$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager"
if [[ ! -x "$SDKMANAGER" ]]; then
  mkdir -p "$ANDROID_HOME/cmdline-tools"
  download 'https://dl.google.com/android/repository/commandlinetools-linux-15859902_latest.zip' "$tmp/sdk.zip"
  verify '4e4c464f145a7512b57d088ac6c278c03c9eea610886b35a5e0804e74eedf583' "$tmp/sdk.zip"
  unzip -q "$tmp/sdk.zip" -d "$tmp/sdk"
  mv "$tmp/sdk/cmdline-tools" "$ANDROID_HOME/cmdline-tools/latest"
fi
# yes exits via SIGPIPE when sdkmanager finishes; validate sdkmanager itself.
set +o pipefail
yes | "$SDKMANAGER" --sdk_root="$ANDROID_HOME" --licenses >/dev/null
set -o pipefail
"$SDKMANAGER" --sdk_root="$ANDROID_HOME" 'platforms;android-35' 'build-tools;35.0.0'

GRADLE="$CACHE/gradle-8.9/bin/gradle"
if [[ ! -x "$GRADLE" ]]; then
  download 'https://services.gradle.org/distributions/gradle-8.9-bin.zip' "$tmp/gradle.zip"
  verify 'd725d707bfabd4dfdc958c624003b3c80accc03f7037b5122c4b1d0ef15cecab' "$tmp/gradle.zip"
  unzip -q "$tmp/gradle.zip" -d "$CACHE"
fi

# Stable signing is optional for alpha; keep the private key outside the web root.
if [[ -n "${OUTLAND_DEBUG_KEYSTORE_BASE64:-}" ]]; then
  mkdir -p "$HOME/.android"
  (umask 077; printf '%s' "$OUTLAND_DEBUG_KEYSTORE_BASE64" | base64 --decode > "$HOME/.android/debug.keystore")
  keytool -list -keystore "$HOME/.android/debug.keystore" -storepass android -alias androiddebugkey >/dev/null
fi

"$GRADLE" --no-daemon :app:assembleDebug
bash scripts/package-netlify.sh
