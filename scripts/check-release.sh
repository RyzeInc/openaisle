#!/usr/bin/env bash
# Everything that has to pass before a release:
#   npm run check:release                       then replays photos at the live reader
#   npm run check:release -- https://test-site  replays them at a test site instead
set -uo pipefail
cd "$(dirname "$0")/.."
logs=$(mktemp -d)
port=3199
failed=0
server=""
trap '[ -n "$server" ] && kill "$server" 2>/dev/null; rm -rf "$logs"' EXIT

start() { local name="$1"; shift; ("$@" >"$logs/$name" 2>&1; echo $? >"$logs/$name.code") & }
result() {
  if [ "$(cat "$logs/$1.code" 2>/dev/null)" = 0 ]; then echo "✓ $1"; else echo "✗ $1"; tail -40 "$logs/$1"; failed=1; fi
}

start "types" npx tsc --noEmit
start "database types" npx tsc --noEmit -p convex/tsconfig.json
start "code check" npx eslint --quiet .
start "tests" npx jest
start "site build" npx next build
wait
for name in "types" "database types" "code check" "tests" "site build"; do result "$name"; done
[ "$failed" = 0 ] || { echo "Not ready to release."; exit 1; }

node node_modules/next/dist/bin/next start -p "$port" >"$logs/server" 2>&1 &
server=$!
for _ in $(seq 40); do curl -s -o /dev/null "http://localhost:$port/scan" && break; sleep 0.5; done
start "phone walkthroughs" node scripts/walkthrough.mjs "http://localhost:$port"
start "real receipts and tags" npm run --silent replay -- "${1:-https://openaisle.app}"
while [ ! -f "$logs/phone walkthroughs.code" ] || [ ! -f "$logs/real receipts and tags.code" ]; do sleep 1; done
result "phone walkthroughs"
result "real receipts and tags"
[ "$failed" = 0 ] && echo "Ready to release." || { echo "Not ready to release."; exit 1; }
