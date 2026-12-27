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
