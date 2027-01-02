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
(`./node_modules/.bin/playwright install webkit` once if it is not installed).

## Layout

- `tests/unit/` — fast Vitest tests, Node environment (no DOM). Behaviour of
  the engine, contracts, storage, and i18n. In **test mode a missing i18n key
  throws**, so a unit test can assert a screen's text exists in every language
  without rendering React.
- `tests/content/` — validates the mission JSON against the content contract.
- `tests/journeys/` — Playwright plays the real app in a browser.
  `play.ts` holds the shared helpers (`start`, `playTo`, `right`, …) and loads
  the English mission from `content/missions/spot-the-scam/en-AU.json`.
  `visitors` is the first round; for a particular visitor use `findVisitor` and
  `seedRound`, so a journey does not break when content is added.

## Replaying with different inputs

- **Device**: pass the project — `scripts/journey.sh <spec> phone`.
- **A single scenario**: pass `-g "<title>"` after the device — the script
  forwards anything extra to Playwright, e.g.
  `scripts/journey.sh tests/journeys/recap.spec.ts desktop -g "recovery"`.
- **Another language**: `languages.spec.ts` already plays both missions end to
  end in `ko` and `zh-Hans`. The part that assumes en-AU is the shared `play.ts`
  helpers (the mission path and the "Play"/visitor labels), so to replay some
  OTHER flow in another language, parameterise those from the matching locale
  file rather than hard-coding en-AU. Keep the unit i18n guard as the cheap,
  language-wide check; use a journey only for the one flow you are changing.

## Playwright harness

If journeys report **"0 tests"** or **"did not expect test() to be called
here"**, the runner and the test package have drifted apart. Check the version
of `playwright` that `@playwright/test` actually loads — npm may nest it under
`@playwright/test/node_modules` instead of hoisting it, so resolve it through
`@playwright/test`, not a top-level path:

```sh
node -e "console.log(require('@playwright/test/package.json').version)"
node -e "const d=require('path').dirname(require.resolve('@playwright/test/package.json')); console.log(require(require.resolve('playwright/package.json',{paths:[d]})).version)"
```

They must be equal. A fresh clone plus `npm ci` gives a matched pair, so there
is nothing to do. The drift only appears on a machine that also carries
**game-anything** (kept with `--no-save`, under `.ga-tmp/`, which exists only on
that machine — a clone has neither the folder nor the drift). There, re-align in
a SINGLE install, so restoring game-anything cannot pull its own older
Playwright back in:

```sh
npm install --no-save --no-package-lock \
  playwright@"$(node -e "console.log(require('@playwright/test/package.json').version)")" \
  ./.ga-tmp/install/*.tgz
```

Installing both at once pins `playwright` to the `@playwright/test` version
while game-anything is restored, so neither clobbers the other. (Tested from a
state where `playwright` had drifted to an older version.) Then confirm the
browser is present and re-run:

```sh
./node_modules/.bin/playwright install chromium
scripts/journey.sh
```

`scripts/journey.sh` preflights this mismatch and refuses to run with a clear
message rather than failing cryptically.

## Node version

Node 26 is the development baseline — `.nvmrc` pins it, so `nvm use` (or
`fnm use`) selects it in this directory. `package.json` sets
`engines.node: "^22.18.0 || ^24.0.0 || >=26.0.0"` — the range the tools
actually support: vitest and a couple of helpers rule out Node 23 and 25, and
the 22 line needs 22.18+. So Node 22.18+ or 24 build and test fine too.

The game is browser-only: Node runs only the build and test tooling, never the
game itself, and nothing here normally needs compiling. Verified on Node 26.5.0
— `npm run check` (types + lint + unit) and the Playwright journeys both pass.
To re-check after any Node change:

```sh
nvm use            # reads .nvmrc
npm run check
scripts/journey.sh
```

