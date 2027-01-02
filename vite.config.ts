import { readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

function inlineGameAssets(outputDirectory: string) {
  return {
    name: 'inline-game-assets',
    async closeBundle() {
      const outputPath = resolve(process.cwd(), 'app', outputDirectory);
      const htmlPath = resolve(outputPath, 'index.html');
      let html = await readFile(htmlPath, 'utf8');

      // The published game is one self-contained file. A strict Content-Security-Policy stops it
      // loading or sending anything off-device: `connect-src 'none'` blocks every fetch/XHR/WebSocket/
      // beacon, and no remote origin is allowed for scripts, styles, images or frames, so no outside
      // code can run or load. (It does not stop a help link the player taps — that is an ordinary
      // browser navigation to a government help site, which the player chooses.) Everything is inlined
      // and there are no separate files, so `img-src data:` is all images need and fonts fall back to
      // `default-src 'none'`. 'unsafe-inline' is required because the whole app is inlined into this
      // file (same-document code, not a third-party injection point). `robots noindex` keeps a playtest
      // build out of search results. This applies ONLY to the game build, so `npm run dev` and the
      // multi-file dist (which load scripts by URL) are untouched. Header-only directives
      // (frame-ancestors, sandbox) can't live in a meta tag — a host should add those as headers too.
      const csp =
        "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; " +
        "img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'";
      // A meta policy only governs what follows it, so place it right after the charset tag (itself
      // kept in the first bytes) rather than at the end of <head>.
      const metas =
        `    <meta http-equiv="Content-Security-Policy" content="${csp}" />\n` +
        `    <meta name="robots" content="noindex" />`;
      const charset = /(<meta[^>]*\bcharset=[^>]*>)/i;
      html = charset.test(html)
        ? html.replace(charset, `$1\n${metas}`)
        : html.replace('</head>', `${metas}\n  </head>`);

      const scripts = [...html.matchAll(/<script\b([^>]*?)\bsrc="([^"]+)"([^>]*)><\/script>/g)];
      for (const [tag, before, src, after] of scripts) {
        const scriptPath = resolve(outputPath, src!.replace(/^\//, ''));
        const script = await readFile(scriptPath, 'utf8');
        const safeScript = script.replace(/<\/script/gi, '<\\/script');
        // A function replacement stops `$&` and similar in the script being expanded.
        html = html.replace(tag, () => `<script${before}${after}>${safeScript}</script>`);
      }
      const stylesheets = [...html.matchAll(/<link\b([^>]*?)\bhref="([^"]+\.css)"([^>]*)>/g)];
      for (const stylesheet of stylesheets) {
        const tag = stylesheet[0];
        const href = stylesheet[2];
        const cssPath = resolve(outputPath, href!.replace(/^\//, ''));
        const css = await readFile(cssPath, 'utf8');
        html = html.replace(tag, () => `<style>${css}</style>`);
      }

      await writeFile(htmlPath, html);
      for (const entry of await readdir(outputPath)) {
        if (entry !== 'index.html') await rm(resolve(outputPath, entry), { recursive: true, force: true });
      }
    },
  };
}

// Only the hosted multi-file build gets these head tags: a canonical URL so the custom domain
// (nicetrymate.org) wins over the *.pages.dev copy in search, and an apple-touch-icon for iOS
// "Add to Home Screen". The single-file game build is noindex and file-less, so it skips them.
function hostedHeadTags() {
  return {
    name: 'hosted-head-tags',
    transformIndexHtml() {
      return [
        { tag: 'link', attrs: { rel: 'canonical', href: 'https://nicetrymate.org/' }, injectTo: 'head' as const },
        { tag: 'link', attrs: { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' }, injectTo: 'head' as const },
      ];
    },
  };
}

export default defineConfig(({ mode }) => {
  const outputDirectory = mode === 'game' ? '../game' : '../dist';
  return {
    root: 'app',
    // Missions live beside the app, not inside it.
    server: { fs: { allow: ['..'] } },
    plugins: [
      react(),
      // The game build stays a single self-contained offline file (strict CSP, no network):
      // it gets the asset inliner, never a service worker. The hosted build gets the PWA.
      ...(mode === 'game'
        ? [inlineGameAssets(outputDirectory)]
        : [
            hostedHeadTags(),
            VitePWA({
              registerType: 'autoUpdate',
              injectRegister: 'auto',
              includeAssets: ['icon.svg'],
              manifest: {
                name: 'Nice Try, Mate',
                short_name: 'Nice Try',
                description: 'A free game for spotting scams. Stop, look, and check another way.',
                lang: 'en-AU',
                theme_color: '#f5f7fb',
                background_color: '#3a2c5f',
                display: 'standalone',
                start_url: '/',
                scope: '/',
                icons: [
                  { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
                  { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
                  {
                    src: 'pwa-maskable-512x512.png',
                    sizes: '512x512',
                    type: 'image/png',
                    purpose: 'maskable',
                  },
                ],
              },
              // Everything (app shell, missions, all locales) is bundled at build time, so
              // precaching the build output gives full offline. No runtime caching needed.
              workbox: {
                globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
              },
            }),
          ]),
    ],
    build: {
      outDir: outputDirectory,
      emptyOutDir: true,
    },
  };
});
