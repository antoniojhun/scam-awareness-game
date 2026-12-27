#!/usr/bin/env bash
#
# Replay one or all Playwright journeys with the project's OWN binary, on a
# single device. Re-usable so a future run is one line, not a rediscovery.
#
#   scripts/journey.sh [spec] [project] [extra playwright args...]
#     spec     test file or path   (default: tests/journeys  — every journey)
#     project  phone | phone-safari | tablet | desktop  (default: desktop)
#     extra    anything after those goes straight to Playwright, e.g.
#              -g "<test title>" to run a single scenario
#
# Examples:
#   scripts/journey.sh                                   # all journeys, desktop
#   scripts/journey.sh tests/journeys/recap.spec.ts      # one spec, desktop
#   scripts/journey.sh tests/journeys/recap.spec.ts phone
#   scripts/journey.sh tests/journeys/recap.spec.ts desktop -g "recovery"
#
# Why the local binary, not `npx playwright`: npx can resolve a DIFFERENT
# Playwright version and fail with "did not expect test() to be called here".
# See tests/README.md -> "Playwright harness" if journeys report "0 tests".
set -euo pipefail
cd "$(dirname "$0")/.."

spec="${1:-tests/journeys}"
project="${2:-desktop}"

# Preflight: the runner (`playwright`) and `@playwright/test` must match, or
# every journey loads as "0 tests". Resolve the `playwright` that
# `@playwright/test` ACTUALLY loads (npm may nest it under
# @playwright/test/node_modules rather than hoist it), not just a top-level
# copy. Warn with the fix; do not auto-install (this project keeps game-anything
# via --no-save; a blind install can drop it).
pwt=$(node -e "process.stdout.write(require('@playwright/test/package.json').version)" 2>/dev/null || echo missing)
pw=$(node -e "const d=require('path').dirname(require.resolve('@playwright/test/package.json')); process.stdout.write(require(require.resolve('playwright/package.json',{paths:[d]})).version)" 2>/dev/null || echo missing)
if [ "$pw" != "$pwt" ]; then
  echo "✗ Playwright version mismatch: playwright@$pw vs @playwright/test@$pwt" >&2
  echo "  Journeys will not run. See tests/README.md -> 'Playwright harness' for the fix." >&2
  exit 1
fi

# The single-file journey opens the built game/index.html, which git ignores, so
# a fresh clone has none. Build it first when the run includes that spec.
case "$spec" in
  tests/journeys | *single-file*) npm run build:game >/dev/null ;;
esac

exec ./node_modules/.bin/playwright test "$spec" --project="$project" "${@:3}"
