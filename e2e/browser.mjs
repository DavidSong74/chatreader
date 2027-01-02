import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

export const extensionDir = fileURLToPath(new URL('../.output/chrome-mv3', import.meta.url));
export const artifacts = fileURLToPath(new URL('./artifacts/', import.meta.url));

/** Chromium with the built extension loaded, exactly as "Load unpacked" would. */
export async function launch(options = {}) {
  mkdirSync(artifacts, { recursive: true });
  const context = await chromium.launchPersistentContext(options.profile ?? '', {
    channel: 'chromium',
    headless: options.headless ?? true,
    viewport: options.nativeWindow ? null : { width: 1280, height: 900 },
    deviceScaleFactor: options.nativeWindow ? undefined : options.deviceScaleFactor ?? 1,
    colorScheme: 'dark',
    args: [`--disable-extensions-except=${extensionDir}`, `--load-extension=${extensionDir}`],
  });
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const id = new URL(worker.url()).host;
  return {
    context, id,
    read: () => worker.evaluate(async () => (await chrome.storage.local.get('settings')).settings),
    contexts: (type) => worker.evaluate(async (t) => (await chrome.runtime.getContexts({ contextTypes: [t] })).length, type),
    /** Picks a theme the way a person does, on the settings page. */
    async useTheme(name) {
      const page = await context.newPage();
      await page.goto(`chrome-extension://${id}/options.html`);
      await page.getByRole('button', { name: `Use ${name}`, exact: true }).click();
      await page.waitForTimeout(300);
      await page.close();
    },
    write: (settings) => worker.evaluate((s) => chrome.storage.local.set({ settings: s }), settings),
  };
}

/** Share of dark pixels in a band along each edge of the window, where a site's own chrome shows. */
export async function darkEdges(page) {
  const png = (await page.screenshot({ caret: 'initial' })).toString('base64');
  return page.evaluate(async (data) => {
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const { width: w, height: h } = image;
    const ctx = new OffscreenCanvas(w, h).getContext('2d');
    ctx.drawImage(image, 0, 0);
    const dark = (x, y, dx, dy) => {
      const d = ctx.getImageData(x, y, dx, dy).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11 < 128) n++;
      return Math.round((400 * n) / d.length);
    };
    return { top: dark(0, 0, w, 24), left: dark(0, 0, 24, h), bottom: dark(0, h - 24, w, 24), right: dark(w - 24, 0, 24, h) };
  }, png);
}

/** How the words themselves look, since sites put fonts on spans inside a paragraph. */
export const wordsIn = (page, selector) => page.evaluate((s) => {
  const e = [...document.querySelectorAll(s)].find((x) => x.getClientRects().length);
  if (!e) return null;
  const walker = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) if (walker.currentNode.data.trim()) break;
  const c = getComputedStyle(walker.currentNode.parentElement);
  return [c.fontFamily.split(',')[0], c.fontSize, c.lineHeight, c.fontWeight, c.color].join(' | ');
}, selector);

/** Visible text that barely differs from what is behind it. Disabled controls are meant to be faint. */
export const faintText = (page) => page.evaluate(() => {
  const ctx = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
  const rgba = (c) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255]; };
  const over = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3]));
  const lum = (c) => c.map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
  const behind = (e) => {
    const layers = [];
    for (let x = e; x; x = x.parentElement) { const c = rgba(getComputedStyle(x).backgroundColor); layers.push(c); if (c[3] === 1) break; }
    return layers.reverse().reduce((under, c) => over(c, under), [255, 255, 255]);
  };
  const found = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const e = walker.currentNode.parentElement;
    const text = walker.currentNode.data.trim();
    if (!text || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || e.closest('style, script, button, :disabled, [aria-disabled="true"]')?.matches('style, script, :disabled, [aria-disabled="true"]')) continue;
    const box = e.getBoundingClientRect();
    if (box.width < 4 || box.height < 4) continue;
    const back = behind(e);
    const [a, b] = [lum(over(rgba(getComputedStyle(e).color), back)), lum(back)].sort((x, y) => y - x);
    if ((a + 0.05) / (b + 0.05) < 2) found.add(`${text.slice(0, 30)} [${getComputedStyle(e).color} on ${back.map(Math.round)}] ${e.tagName}.${String(e.className).slice(0, 60)}`);
  }
  return [...found];
});

export function reporter() {
  let failed = 0;
  return {
    check(name, ok, detail = '') {
      if (!ok) failed++;
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail && !ok ? `  (${detail})` : ''}`);
    },
    note: (text) => console.log(`--   ${text}`),
    finish() {
      console.log(failed ? `\n${failed} failed` : '\nAll checks passed');
      process.exitCode = failed ? 1 : 0;
    },
  };
}
