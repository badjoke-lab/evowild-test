#!/usr/bin/env bash
# Run from repository root with CHROMIUM_PATH pointing to a Chromium executable.
set -euo pipefail
: "${CHROMIUM_PATH:?set CHROMIUM_PATH}"
port="${DEMO_PORT:-4203}"
out="${OUTPUT:-demo-frames}"
root="$(pwd)"
serve="$(mktemp -d)"
cleanup(){ kill "${pid:-0}" 2>/dev/null || true; rm -rf "$serve"; }
mkdir -p "$serve/evowild-test"
ln -s "$root/public/s-pixel-lab" "$serve/evowild-test/s-pixel-lab"
python -m http.server "$port" --bind 127.0.0.1 --directory "$serve" >"$serve/http.log" 2>&1 &
pid=$!
trap cleanup EXIT
export DEMO_URL="http://127.0.0.1:$port/evowild-test/s-pixel-lab/dot003/joint-gallop/" OUTPUT="$out"
for _ in {1..20}; do curl -fsS -o /dev/null "$DEMO_URL" && break; sleep .2; done
manifest=public/s-pixel-lab/dot003/joint-gallop/assets/manifest.json
export EXPECTED_MANIFEST_SHA256="${EXPECTED_MANIFEST_SHA256:-$(sha256sum "$manifest" | cut -d' ' -f1)}"
work=scripts/s-pixel/dot003/joint-gallop
node "$work/capture.mjs"
bash "$work/video.sh" "$out"
cp "$out/capture.json" public/s-pixel-lab/dot003/joint-gallop/demo-capture.json
