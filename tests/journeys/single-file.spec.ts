import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';
import { button, playTo } from './play';

test('the single-file build plays the whole mission offline', async ({ page, context }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // The strict Content-Security-Policy must not block anything the game actually needs.
  const cspViolations: string[] = [];
  await context.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      (window as unknown as { __csp: string[] }).__csp ??= [];
      (window as unknown as { __csp: string[] }).__csp.push(
        `${event.violatedDirective} ${event.blockedURI}`,
      );
    });
  });
  await context.setOffline(true);

  await page.goto(pathToFileURL(resolve('game/index.html')).href);
  await button(page, 'Play').click();
  await playTo(page);

  cspViolations.push(
    ...(await page.evaluate(() => (window as unknown as { __csp?: string[] }).__csp ?? [])),
  );
  // A bundled dependency probes for the global object with Function("return this"); the policy
  // blocks that eval and the code falls back to native globalThis (the mission just finished, so
  // nothing essential needs eval — we keep the stricter policy without 'unsafe-eval'). Any OTHER
  // violation — above all a network or remote-origin one — must fail: those mean outside code.
  const outsideViolations = cspViolations.filter((entry) => !entry.endsWith(' eval'));
  expect(outsideViolations).toEqual([]);

  // Script text leaking into the page appears beside the app's root element.
  const strayText = await page.evaluate(() =>
    [...document.body.childNodes]
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .map((node) => node.textContent?.trim() ?? '')
      .join(''),
  );
  expect(strayText).toBe('');
  expect(errors).toEqual([]);
});

test('the single-file build locks out all outside code', async () => {
  const html = readFileSync(resolve('game/index.html'), 'utf8');

  // A Content-Security-Policy that blocks the network and every remote origin.
  expect(html).toContain('http-equiv="Content-Security-Policy"');
  expect(html).toContain("connect-src 'none'"); // no fetch/XHR/WebSocket/beacon can leave the page
  expect(html).toContain("default-src 'none'");
  expect(html).toContain('name="robots" content="noindex"'); // keep a playtest build out of search

  // Nothing is loaded from off-device: no remote script, style, image or link.
  expect(html).not.toMatch(/(?:src|href)="https?:\/\//i);
});
