# Nice Try, Mate

A small game for practising how to spot scam messages. Visitors knock at your door with a text or an email. Some are real, and some are tricksters in disguise. Look closer, then trust it, dodge it or check first.

**[Play it in your browser](https://scam-awareness-game.pages.dev)**

It is in English, 한국어 and 简体中文. Choose your language on the first screen.

## Why I made it

I started this after the recent data breaches in Australia. I wanted something fun that people of all ages can use to practise spotting scams.

## What's in it

- **Spot the scam**: eight visitors, some genuine and some not.
- **I clicked it**: what to do if you have already tapped a link or shared your details.
- **Get real help**: Australian services you can contact.
- **About / for educators**: what the game is, who it's for and how to run it in a session — handy for teachers, libraries and community groups. There's a link to it on the first screen.

There is no login. Your progress stays on your device, and the game doesn't collect your information. You can add it to your home screen, and it keeps working offline once it has loaded.

Every message is made up, and so are the companies in them. The scams follow real ones reported in Australia, Korea and China.

## Help wanted

This is an early version. If something sounds unnatural, looks fake or is confusing, please [open an issue](https://github.com/antoniojhun/scam-awareness-game/issues).

If you want to test it with other people, there is a [playtest guide](docs/playtest-1.md).

## Run it yourself

You need [Node.js](https://nodejs.org) — version 22.18+, 24, or 26+ (I build on Node 26; see `.nvmrc`). The versions in between, 23 and 25, aren't supported by the build tools. The game runs in your browser, so Node is only used to build and test it.

```sh
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm run check` | Checks the code and the game content |
| `npm run test:journeys` | Plays the game in real browsers. Run `npx playwright install chromium webkit` once first |
| `npm run build:game` | Makes the whole game as one file, `game/index.html` |

The missions are in `content/missions`, with one file for each language. The menus are in `app/src/i18n`.

## Licence

[MIT](LICENSE)
