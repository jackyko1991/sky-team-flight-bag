/**
 * Takes screenshots of every screen at phone size (and the panel in landscape)
 * with a locally installed Edge or Chrome (no browser download). Dev server must be running.
 * Usage: pixi run pnpm exec tsx scripts/screenshots.ts [outDir] [baseUrl]
 */
import { chromium, type Page } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] ?? 'screenshots';
const base = process.argv[3] ?? 'http://localhost:5173/sky-team-flight-bag/';
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'msedge' });
const errors: string[] = [];

async function shot(page: Page, name: string, full = false) {
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: full });
  console.log('saved', name);
}

for (const locale of ['en', 'zh-Hant'] as const) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.addInitScript((loc) => {
    if (!sessionStorage.getItem('init')) {
      localStorage.clear();
      localStorage.setItem('fb.locale', loc);
      localStorage.setItem('fb.settings', JSON.stringify({ sound: false }));
      sessionStorage.setItem('init', '1');
    }
  }, locale);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${locale}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${locale}: ${m.text()}`); });

  await page.goto(base);
  await shot(page, `${locale}-home`);
  // New flight: base game, first airport, then modules.
  await page.goto(base + '#/new');
  await shot(page, `${locale}-new-1`);
  await page.locator('footer .btn-primary').click();
  await page.locator('.ap').first().click();
  await shot(page, `${locale}-new-2`);
  await page.locator('footer .btn-primary').click();
  await shot(page, `${locale}-new-3`, true);
  await page.locator('footer .btn-primary').click();
  await shot(page, `${locale}-boarding`);
  const room = (await page.locator('.room').textContent())?.trim() ?? '';
  for (const r of ['modules', 'scenarios', 'kerosene', 'wind', 'rules/official', 'rules/fan', 'rules/print', 'solo', 'settings']) {
    await page.goto(base + '#/' + r);
    await shot(page, `${locale}-${r.replace('/', '-')}`);
  }
  await page.goto(base + '#/join/' + room.replace(/-/g, ''));
  await shot(page, `${locale}-join`);
  await page.goto(base);
  await page.locator('header .icon-btn').first().click();
  await shot(page, `${locale}-menu`);

  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto(base + '#/panel');
  await shot(page, `${locale}-panel`);
  await ctx.close();
}

await browser.close();
if (errors.length) {
  console.error('Page errors:\n' + [...new Set(errors)].join('\n'));
  process.exit(1);
}
