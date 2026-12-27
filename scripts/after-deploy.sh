#!/usr/bin/env bash
# Once, after this version's functions are on the live database:
#   bash scripts/after-deploy.sh live
# Files what's been learned from receipts under the right store, hides the test
# stores, and copies the photos of products we already have. Safe to run again.
set -euo pipefail
cd "$(dirname "$0")/.."
flag=()
case "${1:-}" in
  live) flag=(--prod) ;;
  dev) ;;
  *) echo "Say which database: live or dev" >&2; exit 2 ;;
esac
for job in shorthandMemory:refile stores:hideTestStores keep:finishKeeping; do
  echo "── $job"
  npx convex run ${flag[@]+"${flag[@]}"} "$job" </dev/null
done
