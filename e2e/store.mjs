// Run after npm run build. Capture actual extension views on a local fixture,
// using only invented text and the packaged fonts, with no network access.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { launch } from './browser.mjs';
import { promo } from './store-art.mjs';
import { FIXTURES } from './fixtures/pages.mjs';
import { showReadingSample } from './fixtures/reading.mjs';

const out = (name) => fileURLToPath(new URL('../docs/store/' + name + '.png', import.meta.url));
const size = { width: 1280, height: 800 };
const sample = FIXTURES.find((f) => f.id === 'chatgpt-signed-out');
const { context, id, read, write, useTheme } = await launch();
function checkPng(png, width, height, alpha = false) {
  // IHDR records the dimensions, bit depth and color type. Only the icon uses alpha.
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[24], png[25]], [width, height, 8, alpha ? 6 : 2]);
}

async function capture(page, name, clip) {
  for (const frame of page.frames()) await frame.evaluate(() => document.fonts.ready);
  const png = await page.screenshot({ path: out(name), clip, animations: 'disabled' });
  checkPng(png, size.width, size.height);
}

try {
  context.setDefaultTimeout(5000);
  await context.route(/^https?:/, (r) => r.request().url() === sample.url
    ? r.fulfill({ contentType: 'text/html', body: sample.html }) : r.abort());
  await write({ shortcuts: { focus: 'Alt+Shift+KeyF' } });
  const chat = await context.newPage();
  await chat.emulateMedia({ reducedMotion: 'reduce' });
  await chat.setViewportSize({ width: 1660, height: 800 });
  await chat.goto(sample.url);
  await showReadingSample(chat);
  const rail = chat.locator('[data-chatreader-outline]');
  // Wait for the side markers to reflect the sample's new headings.
  await chat.waitForFunction(() => document.querySelector('[data-chatreader-outline]')?.offsetHeight > 150);
  await chat.locator('nav').first().evaluate((el) => el.parentElement.remove());
  await chat.evaluate(() => document.fonts.ready);

  // Chromium's extension popup is a separate surface. Render it at its native
  // width against a full-resolution capture of the same chat it controls.
  const backdrop = await chat.screenshot({ clip: { x: 380, y: 0, ...size } });
  const tabId = await context.serviceWorkers()[0].evaluate(async () =>
    (await chrome.tabs.query({ active: true, currentWindow: true }))[0].id);
  const popup = await context.newPage();
  await popup.addInitScript((tab) => { chrome.tabs.query = async () => [await chrome.tabs.get(tab)]; }, tabId);
  await popup.setViewportSize(size);
  await popup.goto(`chrome-extension://${id}/popup.html`);
  await popup.getByText('1 answer on this page').waitFor();
  await popup.getByRole('switch', { name: 'Fullscreen in focus mode' }).click();
  await popup.mouse.move(0, 0);
  await popup.addStyleTag({ content: `
    html { background: #191919 url(data:image/png;base64,${backdrop.toString('base64')}) no-repeat; }
    body.popup { position: absolute; right: 65px; top: 50%; transform: translateY(-50%);
      height: auto; border-radius: 15px; box-shadow: 0 0 0 1px #ffffff26, 0 18px 70px #0009; }
  ` });
  await capture(popup, '01-reading');
  await popup.close();

  await useTheme('Paper');
  await chat.bringToFront();
  await chat.setViewportSize({ width: 1560, height: 800 });
  await chat.locator('main').evaluate((el) => { el.style.paddingTop = '92px'; });
  const paper = await read();
  await write({ ...paper, fullscreenFocus: false });
  await chat.keyboard.press('Alt+Shift+F');
  await chat.locator('.composer').waitFor({ state: 'hidden' });
  await rail.hover();
  await capture(chat, '02-outline', { x: 280, y: 0, ...size });
  await chat.mouse.move(0, 0);

  const options = await context.newPage();
  await options.emulateMedia({ reducedMotion: 'reduce' });
  await options.setViewportSize(size);
  await options.goto(`chrome-extension://${id}/options.html#themes`);
  const preview = options.frameLocator('iframe').locator('.answer p').first();
  await preview.waitFor();
  await options.mouse.move(0, 0);
  await capture(options, '05-themes');
  await options.getByRole('button', { name: 'Use Medium Dark', exact: true }).click();
  await options.getByRole('button', { name: 'Typography', exact: true }).click();
  const font = options.getByRole('combobox', { name: 'Font', exact: true }).first();
  await font.selectOption({ label: 'Literata' });
  await font.blur();
  const edited = await read();
  await write({ ...edited, appearance: { ...edited.appearance, readingWidth: 540, bodySize: 20, lineHeight: 1.6 } });
  await options.waitForFunction(() => {
    const p = document.querySelector('iframe')?.contentDocument?.querySelector('.answer p');
    return p && getComputedStyle(p).fontFamily.includes('Literata') && getComputedStyle(p).fontSize === '20px';
  });
  await preview.evaluate(async (p) => {
    await p.ownerDocument.fonts.load('20px "chatreader Literata"');
    await new Promise(requestAnimationFrame);
  });
  await options.mouse.move(0, 0);
  await capture(options, '03-typography');

  await useTheme('Light Editorial');
  await chat.bringToFront();
  await chat.setViewportSize(size);
  await chat.evaluate(() => {
    document.querySelector('main').style.paddingTop = '38px';
    document.querySelector('[data-user-message-copy]').textContent = 'What does a rolling average tell me?';
    document.querySelector('[data-message-actions]').remove();
    document.querySelector('[data-assistant-markdown-root] section').innerHTML = `
      <h1>A three-day moving average</h1>
      <p>A rainy afternoon can empty a busy bookstore. A <strong>moving average</strong> helps you see a longer trend in daily visitor counts.</p>
      <h2>Watch the window move</h2>
      <p>Add a day, drop the oldest day, then average the three counts.</p>
      <div data-d-component="table"><table>
        <thead><tr><th>Days</th><th>Visitors</th><th>Average</th></tr></thead>
        <tbody><tr><td>Monday to Wednesday</td><td>30, 24, 36</td><td>30</td></tr>
        <tr><td>Tuesday to Thursday</td><td>24, 36, 42</td><td>34</td></tr></tbody></table></div>
      <h2>Try it in Python</h2>
      <pre><code><span class="tok" style="--x-color:#8350a4">def</span> average(counts):
    window = counts[-3:]
    <span class="tok" style="--x-color:#8350a4">return</span> sum(window) / len(window)

average([30, 24, 36, 42])  <span class="tok" style="--x-color:#56705b"># 34.0</span></code></pre>`;
    document.head.querySelector('style').textContent += `
      [data-d-component="table"] { padding-top: 12px }
      table { border-collapse: collapse; width:100% } th,td { padding:10px 14px; text-align:left; border:1px solid #ddd }
      pre { padding: 18px 22px; border-radius: 10px }
    `;
  });
  await chat.waitForFunction(() => document.querySelector('[data-chatreader-outline]')?.offsetHeight < 100);
  await capture(chat, '04-tables-and-code');
} finally {
  await context.close();
}

// Render SVGs at their final viewport size from the first frame. Resizing an
// existing tab while painting filters can leave horizontal seams on macOS.
const renderer = await chromium.launch({ channel: 'chromium', args: ['--disable-gpu'] });
try {
  // Preserve the toolbar artwork and give the 96 px square its store padding.
  const icon = await renderer.newPage({ viewport: { width: 128, height: 128 } });
  const svg = readFileSync(new URL('../public/icon/icon.svg', import.meta.url), 'utf8');
  await icon.setContent('<style>body { margin:16px } svg { width:96px; height:96px }</style>' + svg);
  const iconPng = await icon.screenshot({ path: out('icon-128'), omitBackground: true });
  checkPng(iconPng, 128, 128, true);

  for (const [name, width, height] of [['small', 440, 280], ['marquee', 1400, 560]]) {
    const art = await renderer.newPage({ viewport: { width, height } });
    await art.setContent(promo(width, height));
    await art.evaluate(() => document.fonts.ready);
    const png = await art.screenshot({ path: out('promo-' + name) });
    checkPng(png, width, height);
  }
} finally {
  await renderer.close();
}
