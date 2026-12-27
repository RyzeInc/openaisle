#!/usr/bin/env bash
# Saves a copy of the live database and its photos to this computer.
#   npm run backup          the live data
#   npm run backup -- dev   the test data
# Kept outside the project, because the project is public. The newest 14 stay.
set -euo pipefail
cd "$(dirname "$0")/.."

which="${1:-live}"
folder="${OPENAISLE_BACKUPS:-$HOME/OpenAisle backups}"
mkdir -p "$folder"
chmod 700 "$folder"
file="$folder/openaisle-$which-$(date +%Y-%m-%d-%H%M).zip"

if [ "$which" = live ]; then
  npx convex export --prod --include-file-storage --path "$file" </dev/null
else
  npx convex export --include-file-storage --path "$file" </dev/null
fi

# A backup that can't be opened isn't one.
unzip -tq "$file" >/dev/null
tables=$(unzip -Z1 "$file" | grep -c 'documents.jsonl$')
echo "Saved and checked: $file ($(du -h "$file" | cut -f1 | tr -d ' '), $tables tables)"

ls -1t "$folder"/openaisle-"$which"-*.zip | tail -n +15 | while IFS= read -r old; do rm -- "$old"; done
