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

# Preflight: the runner we exec below (./node_modules/.bin/playwright) and the
# `@playwright/test` the specs import MUST be the same version, or every journey
# loads as "0 tests" / "did not expect test() to be called here". Check the
# version of the actual bin, not a copy resolved through @playwright/test — a
# --no-save tool (game-anything) can drop a DIFFERENT top-level `playwright` whose
# bin is what runs, while @playwright/test keeps its own nested copy, so a check
# that only looks via @playwright/test passes while the run still fails. Warn with
# the fix; do not auto-install (a blind install can drop game-anything).
pwt=$(node -e "process.stdout.write(require('@playwright/test/package.json').version)" 2>/dev/null || echo missing)
pwbin=$(./node_modules/.bin/playwright --version 2>/dev/null | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' || echo missing)
if [ "$pwt" = missing ] || [ "$pwbin" = missing ]; then
  echo "✗ Playwright is not installed. See tests/README.md -> 'Playwright harness' for the re-align install (it also restores game-anything)." >&2
  exit 1
fi
if [ "$pwbin" != "$pwt" ]; then
  echo "✗ Playwright version mismatch: the runner is playwright@$pwbin but the specs' @playwright/test is $pwt" >&2
  echo "  Journeys will load as 0 tests. See tests/README.md -> 'Playwright harness' for the re-align install." >&2
  exit 1
fi

# The single-file journey opens the built game/index.html, which git ignores, so
# a fresh clone has none. Build it first when the run includes that spec.
case "$spec" in
  tests/journeys | tests/journeys/ | *single-file*) npm run build:game >/dev/null ;;
esac

exec ./node_modules/.bin/playwright test "$spec" --project="$project" "${@:3}"
