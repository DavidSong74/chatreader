/** Optional operator-assisted check in a disposable profile. No prompts, screenshots or chat text. */
import { createInterface } from 'node:readline/promises';
import { launch } from './browser.mjs';
import { FIXTURES } from './fixtures/pages.mjs';

const sites = {
  chatgpt: 'https://chatgpt.com/',
  gemini: 'https://gemini.google.com/app',
  claude: 'https://claude.ai/',
};
const target = process.argv[2];
const local = target === '--fixtures';
if (!local && (!Object.hasOwn(sites, target) || !process.stdin.isTTY)) {
  throw new Error('Run in a terminal with chatgpt, gemini or claude, or pass --fixtures for a local check.');
}
const { context, id, write } = await launch({ headless: local });
try {
  await write({ enabled: false });
  const controls = await context.newPage();
  await controls.goto(`chrome-extension://${id}/options.html`);
  const page = await context.newPage();
  const set = (settings) => controls.evaluate((settings) => chrome.storage.local.set({ settings }), settings);
  const check = async (url) => {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    if (!local) {
      const input = createInterface({ input: process.stdin, output: process.stdout });
      try {
        await input.question('Sign in in the browser. Open a sample chat with a question and a completed paragraph. Press Enter here when ready. ');
      } finally { input.close(); }
    }
    if (new URL(page.url()).origin !== new URL(url).origin) throw new Error('Return to the chat tab first.');
    await page.bringToFront();
    const recognized = await controls.evaluate(async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const status = await chrome.tabs.sendMessage(tab.id, 'chatreader:status');
      return status?.builds.some((build) => build.answers > 0);
    });
    if (!recognized) throw new Error('No answer recognized.');
    const rail = page.locator('[data-chatreader-outline]');
    for (const bodySize of [23, 27]) {
      await set({ enabled: true, appearance: { bodySize } });
      await rail.waitFor({ timeout: 6000 });
      await page.waitForFunction((size) => Array.from(document.querySelectorAll('p')).some((p) => {
        const style = getComputedStyle(p);
        return p.getClientRects().length && style.fontSize === size + 'px' && style.fontFamily.startsWith('Charter');
      }), bodySize, { timeout: 6000 });
    }
    await set({ enabled: false });
    await rail.waitFor({ state: 'detached', timeout: 6000 });
    await page.waitForFunction(() => !getComputedStyle(document.documentElement).getPropertyValue('--cr-body-size'),
      null, { timeout: 6000 });
  };
  if (local) {
    await context.route(/^https?:/, (r) => {
      const f = FIXTURES.find((f) => f.url === r.request().url());
      return f ? r.fulfill({ contentType: 'text/html', body: f.html }) : r.abort();
    });
    for (const f of FIXTURES) {
      await check(f.url);
      console.log('Passed locally', f.id);
    }
  } else {
    try {
      await check(sites[target]);
      console.log('Passed on the selected conversation', target);
    } catch {
      // Browser errors can include private URLs and page excerpts.
      throw new Error('Could not verify the sample chat. Check sign-in, answer detection, outline and text size.');
    }
  }
} finally {
  await context.close();
}
