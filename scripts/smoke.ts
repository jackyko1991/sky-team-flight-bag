/** End-to-end smoke test of one flight on the console. Dev server must be running. */
import { chromium } from 'playwright-core';

const base = process.argv[2] ?? 'http://localhost:5181/sky-team-flight-bag/';
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'msedge' });
const page = await (await browser.newContext({ viewport: { width: 844, height: 390 } })).newPage();
const errors: string[] = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.addInitScript(() => localStorage.setItem('stc.settings', JSON.stringify({ sound: false })));
const ok = (cond: boolean, msg: string) => { if (!cond) throw new Error('FAIL: ' + msg); console.log('ok -', msg); };

// Digital approach, no modules: Training Field (traffic on spaces 1, 3, 5×2).
await page.goto(base + '#/new');
await page.getByText('Digital approach · Training Field').click();
await page.locator('button.btn-primary').click();
const code = (await page.locator('.code').textContent())?.trim() ?? '';
ok(/^[0-9A-Z]{6}$/.test(code), `flight code ${code}`);
await page.getByRole('button', { name: 'Open console' }).click();

await page.getByRole('button', { name: '+2' }).click();
ok(await page.getByText('There is traffic in the way').isVisible(), 'collision warning shown');
await page.getByRole('button', { name: 'Cancel' }).click();

const space = (n: number) => page.locator('g.col').filter({ has: page.locator('text.idx', { hasText: new RegExp(`^${n}$`) }) });
await page.getByRole('button', { name: '+1' }).click(); // 7 → 6 to go, plane on traffic space
await space(6).click(); // clear it
await page.getByRole('button', { name: /End round/ }).click();
await page.getByRole('button', { name: '+2' }).click(); // 6 → 4 (space 3 has traffic, now index 3 = 4 to go)
await space(4).click();
await page.getByRole('button', { name: /End round/ }).click();
await page.getByRole('button', { name: '+1' }).click(); // 4 → 3 to go
await page.getByRole('button', { name: /End round/ }).click();
// spaces index 5 (2 to go) has 2 planes; clear both before passing
await space(2).click();
await space(2).click();
await page.getByRole('button', { name: '+2' }).click(); // 3 → 1
await page.getByRole('button', { name: /End round/ }).click();
await page.getByRole('button', { name: '+1' }).click(); // 1 → 0 (airport)
await page.getByRole('button', { name: /End round/ }).click();
await page.getByRole('button', { name: /End round/ }).click();
ok(await page.getByRole('button', { name: /Land/ }).isVisible(), 'final round shows Land');
ok((await page.locator('.fma').textContent())?.includes('7/7') ?? false, 'round 7/7');

await page.getByRole('button', { name: /Land/ }).click();
ok(await page.getByText('On the airport space').isVisible(), 'landing checklist open');
for (const label of ['Landing gear fully down', 'Flaps fully down', 'Speed below the brakes']) await page.getByLabel(label).check();
await page.getByRole('button', { name: 'Confirm landing' }).click();
ok((await page.locator('.fma').textContent())?.includes('LANDED') ?? false, 'landed');

// Join from a second device with the same code.
const p2 = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
await p2.goto(base + '#/join/' + code);
ok(await p2.getByText(`Joined flight ${code}`).isVisible(), 'second device joined by URL');
await p2.getByRole('link', { name: 'Info board' }).click();
await p2.getByText('Training Field').first().waitFor({ timeout: 5000 });
ok(true, 'info board shows airport');

await browser.close();
if (errors.length) throw new Error('page errors: ' + errors.join('; '));
console.log('smoke test passed');
