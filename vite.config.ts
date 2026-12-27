import { readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

function inlineGameAssets(outputDirectory: string) {
  return {
    name: 'inline-game-assets',
    async closeBundle() {
      const outputPath = resolve(process.cwd(), 'app', outputDirectory);
      const htmlPath = resolve(outputPath, 'index.html');
      let html = await readFile(htmlPath, 'utf8');

      // The published game is one self-contained file that must never reach the network. A strict
      // Content-Security-Policy enforces that: `connect-src 'none'` blocks every fetch/XHR/WebSocket/
      // beacon, and no remote origin is allowed for scripts, styles, images or frames, so no outside
      // code can run or load. 'unsafe-inline' is required because the whole app is inlined into this
      // file (it is same-document code, not a third-party injection point). `robots noindex` keeps a
      // playtest build out of search results. This applies ONLY to the game build, so `npm run dev`
      // and the multi-file dist (which load scripts by URL) are untouched. Header-only directives
      // (frame-ancestors, sandbox) can't live in a meta tag — a host should add those as headers too.
      const csp =
        "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; " +
        "img-src 'self' data:; font-src 'self'; connect-src 'none'; base-uri 'none'; " +
        "form-action 'none'; object-src 'none'";
      html = html.replace(
        '</head>',
        `    <meta http-equiv="Content-Security-Policy" content="${csp}" />\n` +
          `    <meta name="robots" content="noindex" />\n  </head>`,
      );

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

export default defineConfig(({ mode }) => {
  const outputDirectory = mode === 'game' ? '../game' : '../dist';
  return {
    root: 'app',
    // Missions live beside the app, not inside it.
    server: { fs: { allow: ['..'] } },
    plugins: [react(), ...(mode === 'game' ? [inlineGameAssets(outputDirectory)] : [])],
    build: {
      outDir: outputDirectory,
      emptyOutDir: true,
    },
  };
});
