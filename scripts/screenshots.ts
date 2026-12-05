/**
 * Takes screenshots of key screens at phone and tablet sizes with a locally
 * installed Edge or Chrome (no browser download). Dev server must be running.
 * Usage: pixi run pnpm exec tsx scripts/screenshots.ts [outDir] [baseUrl]
 */
import { chromium, type Page } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] ?? 'screenshots';
const base = process.argv[3] ?? 'http://localhost:5173/sky-team-flight-bag/';
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'msedge' });
const errors: string[] = [];

async function shot(page: Page, name: string) {
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log('saved', name);
}

async function context(width: number, height: number, locale: 'en' | 'zh-Hant') {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: width < 900 });
  await ctx.addInitScript((loc) => {
    localStorage.setItem('stc.locale', loc);
    localStorage.setItem('stc.settings', JSON.stringify({ sound: false }));
  }, locale);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${width}x${height}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${width}x${height}: ${m.text()}`); });
  return { ctx, page };
}

for (const locale of ['en', 'zh-Hant'] as const) {
  // Phone portrait: home, new flight, guides
  const { ctx, page } = await context(390, 844, locale);
  await page.goto(base);
  await shot(page, `${locale}-phone-home`);
  await page.goto(base + '#/new');
  await shot(page, `${locale}-phone-new`);
  await page.locator('button.btn-primary').click();
  await shot(page, `${locale}-phone-ready`);
  await page.goto(base + '#/guide/setup');
  await shot(page, `${locale}-phone-guide-setup`);
  await page.goto(base + '#/pilot');
  await shot(page, `${locale}-phone-pilot`);
  await page.goto(base + '#/settings');
  await shot(page, `${locale}-phone-settings`);
  const flightData = await page.evaluate(() => localStorage.getItem('stc.flight'));

  // Phone landscape console
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto(base + '#/console');
  await shot(page, `${locale}-phone-console`);
  await page.getByRole('button', { name: /\+1/ }).click();
  await page.locator('footer button.go').click();
  await shot(page, `${locale}-phone-console-r2`);
  await ctx.close();

  // Tablet landscape console (same flight)
  const tab = await context(1180, 820, locale);
  await tab.page.goto(base);
  await tab.page.evaluate((d) => d && localStorage.setItem('stc.flight', d), flightData);
  await tab.page.goto(base + '#/console');
  await tab.page.reload();
  await shot(tab.page, `${locale}-tablet-console`);
  await tab.page.goto(base + '#/info');
  await shot(tab.page, `${locale}-tablet-info`);
  await tab.ctx.close();
}

await browser.close();
if (errors.length) {
  console.error('Page errors:\n' + errors.join('\n'));
  process.exit(1);
}
