# Tests — repeatable commands

One place for how to run the checks, so you don't rediscover it each time.

## Quick reference

| What | Command |
|---|---|
| All fast checks (types + lint + unit) | `npm run check` |
| One unit test file | `npx vitest run tests/unit/i18n.test.ts` |
| All browser journeys (desktop) | `scripts/journey.sh` |
| One journey, one device | `scripts/journey.sh tests/journeys/recap.spec.ts desktop` |
| A journey on a phone screen | `scripts/journey.sh tests/journeys/recap.spec.ts phone` |

Devices (Playwright projects): `phone`, `phone-safari`, `tablet`, `desktop`.
`phone` / `tablet` / `desktop` use Chromium; `phone-safari` uses WebKit
(`npx playwright install webkit` once if it is not installed).

## Layout

- `tests/unit/` — fast Vitest tests, Node environment (no DOM). Behaviour of
  the engine, contracts, storage, and i18n. In **test mode a missing i18n key
  throws**, so a unit test can assert a screen's text exists in every language
  without rendering React.
- `tests/content/` — validates the mission JSON against the content contract.
- `tests/journeys/` — Playwright plays the real app in a browser.
  `play.ts` holds the shared helpers (`start`, `playTo`, `right`, …) and loads
  the English mission from `content/missions/spot-the-scam/en-AU.json`.

## Replaying with different inputs

- **Device**: pass the project — `scripts/journey.sh <spec> phone`.
- **A single scenario**: give the spec path; Playwright `-g "<title>"` filters
  by test name, e.g. `scripts/journey.sh tests/journeys/recap.spec.ts desktop`
  then narrow inside the file with `.only` while iterating.
- **Another language**: journeys currently assume en-AU via `play.ts`. To
  replay against `ko` or `zh-Hans`, parameterise the mission path and the
  "Play"/visitor labels in `play.ts` (read from the matching locale file)
  rather than hard-coding en-AU. Keep the unit i18n guard as the cheap,
  language-wide check; use a journey only for the one flow you are changing.

## Playwright harness

If journeys report **"0 tests"** or **"did not expect test() to be called
here"**, the runner and the test package have drifted apart. Check:

```sh
node -e "console.log(require('./node_modules/playwright/package.json').version)"
node -e "console.log(require('./node_modules/@playwright/test/package.json').version)"
```

They must be equal. If not, align `playwright` to the `@playwright/test`
version **without dropping game-anything** (installed with `--no-save`):

```sh
npm install --no-save playwright@<@playwright/test version>
npm install --no-save ./.ga-tmp/install/*.tgz   # restore game-anything if it was pruned
```

Then confirm `npx playwright install chromium` has the browser, and re-run
`scripts/journey.sh`. `scripts/journey.sh` preflights this mismatch and refuses
to run with a clear message rather than failing cryptically.

## Node version

Node 26 is the development baseline — `.nvmrc` pins it, so `nvm use` (or
`fnm use`) selects it in this directory. `package.json` keeps
`engines.node: ">=22"`, so the project still builds and tests on Node 22 too.

The game is browser-only: Node runs only the build and test tooling, never the
game itself, and there are no native/node-gyp dependencies to recompile.
Verified on Node 26.5.0 — `npm run check` (types + lint + unit) and the
Playwright journeys both pass. To re-check after any Node change:

```sh
nvm use            # reads .nvmrc
npm run check
scripts/journey.sh
```

