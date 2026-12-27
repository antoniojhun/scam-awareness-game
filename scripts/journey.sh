#!/usr/bin/env bash
#
# Replay one or all Playwright journeys with the project's OWN binary, on a
# single device. Re-usable so a future run is one line, not a rediscovery.
#
#   scripts/journey.sh [spec] [project]
#     spec     test file or path   (default: tests/journeys  — every journey)
#     project  phone | phone-safari | tablet | desktop  (default: desktop)
#
# Examples:
#   scripts/journey.sh                                   # all journeys, desktop
#   scripts/journey.sh tests/journeys/recap.spec.ts      # one spec, desktop
#   scripts/journey.sh tests/journeys/recap.spec.ts phone
#
# Why the local binary, not `npx playwright`: npx can resolve a DIFFERENT
# Playwright version and fail with "did not expect test() to be called here".
# See tests/README.md -> "Playwright harness" if journeys report "0 tests".
set -euo pipefail
cd "$(dirname "$0")/.."

spec="${1:-tests/journeys}"
project="${2:-desktop}"

# Preflight: the runner (`playwright`) and `@playwright/test` must match, or
# every journey loads as "0 tests". Warn with the fix; do not auto-install
# (this project keeps game-anything via --no-save; a blind install can drop it).
pw=$(node -e "process.stdout.write(require('./node_modules/playwright/package.json').version)" 2>/dev/null || echo missing)
pwt=$(node -e "process.stdout.write(require('./node_modules/@playwright/test/package.json').version)" 2>/dev/null || echo missing)
if [ "$pw" != "$pwt" ]; then
  echo "✗ Playwright version mismatch: playwright@$pw vs @playwright/test@$pwt" >&2
  echo "  Journeys will not run. See tests/README.md -> 'Playwright harness' for the fix." >&2
  exit 1
fi

exec ./node_modules/.bin/playwright test "$spec" --project="$project"
