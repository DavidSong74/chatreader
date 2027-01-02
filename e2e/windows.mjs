/** Headed Chromium with a disposable profile. On other systems only the platform
 * string is emulated. The window transitions and browser measurements are real. */
import assert from 'node:assert/strict';
import { launch } from './browser.mjs';
import { FIXTURES } from './fixtures/pages.mjs';

const { context, id, write } = await launch({ headless: false, nativeWindow: true });
try {
  const worker = context.serviceWorkers()[0];
  const page = await context.newPage();
  const fixture = FIXTURES[0];
  if (process.platform !== 'win32') {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setUserAgentOverride', {
      userAgent: await page.evaluate(() => navigator.userAgent), platform: 'Win32',
    });
  }
  await write({ shortcuts: { focus: 'Alt+Shift+KeyF' } });
  // Disallow the page API to prove that the extension can use Chrome directly.
  await page.route(fixture.url, (r) => r.fulfill({
    contentType: 'text/html', body: fixture.html, headers: { 'Permissions-Policy': 'fullscreen=()' },
  }));
  await page.goto(fixture.url);
  await page.locator('[data-chatreader-outline]').waitFor({ timeout: 5000 });
  assert.equal(await page.evaluate(() => document.fullscreenEnabled), false);
  await page.bringToFront();
  const tab = await worker.evaluate(async () => (await chrome.tabs.query({ active: true, currentWindow: true }))[0]);
  const update = (changes) => worker.evaluate(([id, opts]) => chrome.windows.update(id, opts), [tab.windowId, changes]);
  const state = () => worker.evaluate(async (id) => (await chrome.windows.get(id)).state, tab.windowId);
  const owners = () => worker.evaluate(() => chrome.storage.session.get(null));
  const toggle = () => worker.evaluate((id) => chrome.tabs.sendMessage(id, { type: 'chatreader:focus', fullscreen: true }), tab.id);
  const measure = () => page.evaluate(() => ({
    controls: outerHeight - innerHeight, composer: !!document.querySelector('.composer').offsetHeight,
    pageFullscreen: !!document.fullscreenElement,
  }));
  const waitForView = async (fullscreen, composer) => {
    await page.waitForFunction(([full, visible]) =>
      (full ? outerHeight - innerHeight < 10 : outerHeight - innerHeight > 50) &&
      !!document.querySelector('.composer').offsetHeight === visible, [fullscreen, composer], { timeout: 7000 });
    // On macOS the native animation continues after the viewport resizes.
    if (process.platform === 'darwin') await page.waitForTimeout(900);
  };
  // Browser fullscreen must only be requested from the foreground window.
  async function foreground() {
    await page.bringToFront();
    await update({ focused: true });
    await page.waitForFunction(() => document.hasFocus(), null, { timeout: 3000 });
    assert.ok(await worker.evaluate(async (id) => (await chrome.windows.get(id)).focused, tab.windowId));
  }
  await waitForView(false, true);
  await foreground();
  const startingState = await state();
  console.log('Host', process.platform, 'before', startingState, await measure());
  // Playwright does not include the toolbar popup in context.pages(). Open
  // it for real so the test covers loss of window focus until the popup closes.
  const client = await context.newCDPSession(page);
  await worker.evaluate(() => chrome.action.openPopup());
  const targets = await client.send('Target.getTargets');
  const popup = targets.targetInfos.find((t) => t.url === `chrome-extension://${id}/popup.html`);
  assert.ok(popup, 'Chrome did not open the extension popup');
  const { sessionId } = await client.send('Target.attachToTarget', { targetId: popup.targetId });
  const expression = `(function clickWhenReady() {
    const button = document.querySelector('.reading-tools button[aria-pressed="false"]:enabled');
    if (button) button.click();
    else requestAnimationFrame(clickWhenReady);
  })()`;
  await client.send('Target.sendMessageToTarget', {
    sessionId, message: JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, userGesture: true } }),
  });
  await waitForView(true, false);
  await client.detach();
  console.log('Popup request', await state(), await measure());
  assert.equal(await state(), 'fullscreen');
  assert.equal((await measure()).pageFullscreen, false);
  const hint = page.locator('[data-chatreader-focus-notices]');
  assert.ok(await hint.isVisible(), 'First use shows the exit hint');
  await page.keyboard.press('Escape');
  await waitForView(false, true);
  assert.equal(await hint.count(), 0);
  console.log('Escape', await state(), await measure());
  assert.equal(await state(), startingState);
  assert.deepEqual(await owners(), {});

  await foreground();
  await page.keyboard.press('Alt+Shift+F');
  await waitForView(true, false);
  assert.equal(await hint.count(), 0);
  await update({ state: startingState });
  await waitForView(false, true);
  assert.deepEqual(await owners(), {});
  console.log('External browser exit restores the chat');

  await update({ state: 'fullscreen' });
  await waitForView(true, true);
  await foreground();
  await toggle();
  await waitForView(true, false);
  await page.keyboard.press('Escape');
  await waitForView(true, true);
  assert.equal(await state(), 'fullscreen');
  assert.deepEqual(await owners(), {});
  console.log('User fullscreen survives Escape');
  await update({ state: startingState });
  await waitForView(false, true);

  await foreground();
  await toggle();
  await waitForView(true, false);
  const other = await context.newPage();
  await other.bringToFront();
  await other.waitForFunction(() => outerHeight - innerHeight > 50, null, { timeout: 7000 });
  await page.bringToFront();
  await waitForView(false, true);
  assert.equal(await state(), startingState);
  assert.deepEqual(await owners(), {});
  console.log('Switching tabs restores the window and releases focus');
} finally {
  await context.close();
}
