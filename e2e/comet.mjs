/** Run with Comet installed on macOS. Uses a disposable profile and a local fixture. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { extensionDir } from './browser.mjs';
import { FIXTURES } from './fixtures/pages.mjs';

const profile = mkdtempSync(join(tmpdir(), 'chatreader-comet-'));
mkdirSync(join(profile, 'Default'));
writeFileSync(join(profile, 'Default', 'Preferences'), JSON.stringify({ browser: { show_fullscreen_toolbar: true } }));
let context;
try {
  context = await chromium.launchPersistentContext(profile, {
    executablePath: '/Applications/Comet.app/Contents/MacOS/Comet',
    headless: false, viewport: null,
    args: [`--disable-extensions-except=${extensionDir}`, `--load-extension=${extensionDir}`, '--no-first-run', '--no-default-browser-check'],
  });
  const page = await context.newPage();
  await page.route('**/*', (r) => r.fulfill({ contentType: 'text/html', body: FIXTURES[0].html }));
  await page.goto(FIXTURES[0].url);
  await page.locator('[data-chatreader-outline]').waitFor({ timeout: 8000 });
  const worker = context.serviceWorkers().find((w) => w.url().endsWith('/background.js'));
  assert.equal(await worker.evaluate(() => chrome.runtime.getManifest().name), 'chatreader');
  await worker.evaluate(() => chrome.storage.local.set({ settings: { fullscreenFocus: true, shortcuts: { focus: 'Ctrl+KeyF' } } }));
  // Let first-run windows finish opening before focusing the test window.
  await page.waitForTimeout(6000);
  await page.bringToFront();
  const testWindow = await worker.evaluate(async () => (await chrome.windows.getCurrent()).id);
  const foreground = () => worker.evaluate((id) => chrome.windows.update(id, { focused: true }), testWindow);
  await foreground();
  await page.waitForTimeout(250);
  assert.ok(await worker.evaluate(async (id) => (await chrome.windows.get(id)).focused, testWindow),
    'The disposable Comet window must be in front to test fullscreen.');
  const measure = () => page.evaluate(() => ({
    fullscreen: !!document.fullscreenElement, controls: outerHeight - innerHeight,
    composer: !!document.querySelector('.composer').offsetHeight,
  }));
  const before = await measure();
  assert.ok(before.controls > 55 && before.composer && !before.fullscreen);
  await page.keyboard.press('Control+f');
  // First-run UI can take focus during document fullscreen. Keep the test
  // window in front, as it would be for a reader using the shortcut.
  await page.waitForTimeout(500);
  await foreground();
  await page.waitForFunction(() => document.fullscreenElement && outerHeight - innerHeight < 10, null, { timeout: 6000 });
  const during = await measure();
  console.log({ before, during });
  assert.ok(during.fullscreen && during.controls < 10 && !during.composer);
  await page.keyboard.press('Escape');
  await page.waitForFunction((gap) => !document.fullscreenElement && outerHeight - innerHeight === gap &&
    document.querySelector('.composer').offsetHeight, before.controls, { timeout: 6000 });
  const after = await measure();
  console.log({ after });
  assert.deepEqual(after, before);
  assert.deepEqual(await worker.evaluate(() => chrome.storage.session.get(null)), {});
} finally {
  await context?.close();
  rmSync(profile, { recursive: true, force: true });
}
