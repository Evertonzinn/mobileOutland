#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
APK=app/build/outputs/apk/debug/app-debug.apk
META=app/build/generated/outlandAssets/engine-build.json
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
[[ -n "$SDK" && -f "$APK" && -f "$META" ]] || { echo 'Compile o APK antes de empacotar.' >&2; exit 1; }
"$SDK/build-tools/35.0.0/apksigner" verify --verbose --print-certs "$APK"
unzip -tq "$APK"
python3 - "$APK" "$META" <<'PY'
import hashlib, json, sys, zipfile
from pathlib import Path
meta=json.load(open(sys.argv[2]))
lock=json.loads(Path("engine.lock.json").read_text())
assert meta["commit"] == lock["commit"], "Engine SHA diverge do lock"
with zipfile.ZipFile(sys.argv[1]) as z:
    assert hashlib.sha256(z.read("assets/index.html")).hexdigest() == meta["html_sha256"], "HTML diverge do metadata"
    assert "classes.dex" in z.namelist()
PY
rm -rf netlify-dist
mkdir netlify-dist
cp "$APK" netlify-dist/OUTLAND-mobile-debug.apk
cp "$META" netlify-dist/engine-build.json
cp site/index.html site/_headers netlify-dist/
(cd netlify-dist && sha256sum OUTLAND-mobile-debug.apk engine-build.json > SHA256SUMS)
echo 'Pacote estático verificado: netlify-dist/'
