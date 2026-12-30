/** Runs the built extension on every fixture, served at the sites' real addresses. */
import { rmSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FIXTURES } from './fixtures/pages.mjs';
import { artifacts, darkEdges, faintText, launch, reporter, wordsIn } from './browser.mjs';

const t = reporter();
const profile = mkdtempSync(join(tmpdir(), 'chatreader-e2e-'));
let session = await launch({ profile });
const outside = [];

async function serve({ context }) {
  await context.route(/^https?:/, (route) => {
    const page = FIXTURES.find((f) => route.request().url() === f.url);
    if (page) return route.fulfill({ contentType: 'text/html', body: page.html });
    if (!route.request().url().endsWith('/favicon.ico')) outside.push(route.request().url());
    return route.abort();
  });
}

/** Every element's look, so "unchanged" means the whole page and not a sample. */
const snapshot = (page) => page.evaluate(() => [...document.querySelectorAll('html, body, body *')].map((e) => {
  const c = getComputedStyle(e);
  const r = e.getBoundingClientRect();
  return [e.tagName, c.font, c.color, c.backgroundColor, c.margin, c.padding, c.letterSpacing, c.textAlign, c.borderColor, c.maxWidth, c.display, c.colorScheme, r.x, r.y, r.width, r.height].join('|');
}));

const look = (page, selector) => page.evaluate((s) => {
  const e = document.querySelector(s);
  if (!e) return null;
  const c = getComputedStyle(e);
  const r = e.getBoundingClientRect();
  return { font: c.fontFamily.split(',')[0].replaceAll('"', ''), size: c.fontSize, line: c.lineHeight, weight: c.fontWeight, style: c.fontStyle, color: c.color, bg: c.backgroundColor, top: c.marginTop, width: Math.round(r.width), x: r.x, display: c.display, align: c.textAlign, y: Math.round(r.y), bottom: Math.round(r.bottom) };
}, selector);

const firstDifference = (a, b) => { const i = [...a].findIndex((c, n) => c !== b[n]); return `${a.slice(i - 40, i + 60)}  ->  ${b.slice(i - 40, i + 60)}`; };
const all = (task) => Promise.all(pages.map(({ f, page, ...rest }) => task(f, page, rest)));
const settled = () => new Promise((r) => setTimeout(r, 120));
async function change(edit) {
  const s = await session.read() ?? {};
  await session.write(edit(s));
  await settled();
}
const setLook = (patch) => change((s) => ({ ...s, appearance: { ...s.appearance, ...patch } }));

await serve(session);
await session.write({ enabled: false });
const pages = await Promise.all(FIXTURES.map(async (f) => {
  const page = await session.context.newPage();
  await page.goto(f.url);
  return { f, page, before: await snapshot(page), html: await page.content() };
}));

// Defaults, applied to pages that are already open.
await change((s) => ({ ...s, enabled: true }));
await all(async (f, page, { before }) => {
  const at = (s) => look(page, `${f.prose} ${s}`);
  const name = f.id;
  t.check(`${name}: the words follow, not just their container`,
    (await wordsIn(page, `${f.prose} p`)) === 'Charter | 23px | 39.1px | 400 | rgba(255, 255, 255, 0.9)' && /^system-ui \| 29px \| .* \| 700/.test(await wordsIn(page, `${f.prose} h2`)),
    `${await wordsIn(page, `${f.prose} p`)}, ${await wordsIn(page, `${f.prose} h2`)}`);
  const p = await at('p');
  t.check(`${name}: paragraphs`, p.font === 'Charter' && p.size === '23px' && p.line === '39.1px' && p.weight === '400' && p.color === 'rgba(255, 255, 255, 0.9)', JSON.stringify(p));
  const li = (await at('li p')) ?? (await at('li'));
  t.check(`${name}: list items`, li.font === 'Charter' && li.size === '23px', JSON.stringify(li));
  const [h1, h2] = [await at('h1'), await at('h2')];
  t.check(`${name}: headings`, h1.size === '36px' && h2.size === '29px' && h1.font === 'system-ui' && h1.weight === '700', JSON.stringify([h1, h2]));
  const td = (await at('td p')) ?? (await at('td'));
  t.check(`${name}: tables`, td.size === '16px' && td.font === 'system-ui', JSON.stringify(td));
  const code = (await at('pre code')) ?? (await at('code'));
  t.check(`${name}: code blocks`, code.size === '15px' && code.font === 'ui-monospace', JSON.stringify(code));
  const inline = await at('p code');
  t.check(`${name}: inline code follows the text`, inline.size === '18.4px' && inline.font === 'ui-monospace', JSON.stringify(inline));
  const quote = await at('blockquote p');
  t.check(`${name}: blockquotes`, quote.style === 'italic' && quote.font === 'Charter', JSON.stringify(quote));
  t.check(`${name}: 720px column, centered`, p.width === 720, String(p.width));
  const katex = await at('.katex');
  t.check(`${name}: math keeps its font and scales`, katex.font === 'KaTeX_Main' && parseFloat(katex.size) > 26, JSON.stringify(katex));
  t.check(`${name}: page background`, (await look(page, 'body')).bg === 'rgb(25, 25, 25)');

  // Vertical rhythm, measured between boxes so the site's layout mode is irrelevant.
  const gap = await page.evaluate((s) => {
    const ps = [...document.querySelectorAll(`${s} :is(h1, h2, p)`)].filter((e) => !['li', 'blockquote', 'table'].some((x) => e.closest(`${s} ${x}`)));
    const box = (e) => e.getBoundingClientRect();
    const [h, first, h2, second] = ps;
    return { afterH1: box(first).top - box(h).bottom, beforeH2: box(h2).top - box(first).bottom, afterH2: box(second).top - box(h2).bottom, list: box(document.querySelector(`${s} ul`)).top - box(second).bottom };
  }, f.prose);
  const near = (a, b) => Math.abs(a - b) < 1.5;
  t.check(`${name}: spacing`, near(gap.afterH1, 12.65) && near(gap.beforeH2, 49.3) && near(gap.afterH2, 12.65) && near(gap.list, 33.35), JSON.stringify(gap));

  // What must not change: controls, cards, the composer, the user's own words.
  const nativeFont = async (s) => page.evaluate(([sel, was]) => [...document.querySelectorAll('html, body, body *')].flatMap((e, i) => (e.matches(sel) && !was[i].includes(`|${getComputedStyle(e).font}|`) ? [e.outerHTML.slice(0, 60)] : [])), [s, before]);
  for (const [what, s] of [['buttons', 'button, button *'], ['composer', '.composer, .composer *'], ['user messages', `${f.bubble} *`], ['widgets', f.widget]]) {
    const changed = await nativeFont(s);
    t.check(`${name}: ${what} keep their font`, changed.length === 0, changed.join(' '));
  }
  t.check(`${name}: your message uses the theme`, (await look(page, f.bubble)).bg === 'rgb(42, 42, 42)');
  t.check(`${name}: only the bubble itself is painted`, await page.evaluate((b) => [...document.querySelectorAll(`${b} *`)].every((e) => getComputedStyle(e).backgroundColor === 'rgba(0, 0, 0, 0)'), f.bubble));
  await page.screenshot({ path: `${artifacts}fixture-${name}.png` });
});

// Streaming, in-app navigation, and a site replacing the adopted stylesheets.
await all(async (f, page) => {
  const added = await page.evaluate(([s, html]) => {
    document.querySelector(s).insertAdjacentHTML('beforeend', html);
    const e = [...document.querySelectorAll(`${s} p`)].at(-1);
    const c = getComputedStyle(e);
    return [e.textContent, c.fontSize, c.fontFamily.slice(0, 7)].join('|');
  }, [f.stream, f.paragraph('Just streamed')]);
  t.check(`${f.id}: streamed text is styled at once`, added === 'Just streamed|23px|Charter', added);
  const after = await page.evaluate(async (s) => {
    const main = document.querySelector('main');
    const copy = main.cloneNode(true);
    main.remove();
    history.pushState({}, '', '/another-chat');
    document.adoptedStyleSheets = [];
    await new Promise((r) => setTimeout(r, 50));
    (document.querySelector('[data-testid="ds-document-layout"]') ?? document.body).append(copy);
    history.pushState({}, '', '/a-third-chat');
    await new Promise((r) => setTimeout(r, 100));
    return getComputedStyle(document.querySelector(`${s} p`)).fontSize;
  }, f.prose);
  t.check(`${f.id}: survives in-app navigation and a wiped sheet list`, after === '23px', after);
  await page.goto(f.url);
});

// Live edits, including values far beyond the sliders.
await all(async (f, page) => {
  const slants = await page.evaluate((s) => [...document.querySelectorAll(`${s} :is(em, i)`)].map((e) => getComputedStyle(e).fontStyle), f.prose);
  if (slants.length) t.check(`${f.id}: italics are italic`, slants.every((v) => v === 'italic'), slants.join());
});
await setLook({ bodyFont: 'Georgia, serif', bodySize: 41, lineHeight: 2.5, readingWidth: 600, text: 'rgb(200, 180, 160)', tableSize: 12, codeSize: 19, h2Size: 50, textAlign: 'justify', hideSidebar: true });
await all(async (f, page) => {
  const at = (s) => look(page, `${f.prose} ${s}`);
  const p = await at('p');
  t.check(`${f.id}: edits reach the open page`, p.font === 'Georgia' && p.size === '41px' && p.line === '102.5px' && p.width === 600 && p.color === 'rgb(200, 180, 160)' && p.align === 'justify', JSON.stringify(p));
  t.check(`${f.id}: parts are independent`, ((await at('td p')) ?? (await at('td'))).size === '12px' && ((await at('pre code')) ?? (await at('code'))).size === '19px' && (await at('h2')).size === '50px');
  if (f.sidebar) t.check(`${f.id}: sidebar hides`, (await look(page, f.sidebar)).display === 'none' || (await look(page, f.sidebar)).width === 0);
});

// Wider than the site allows, then groups switched off one at a time.
await setLook({ readingWidth: 900, hideSidebar: false, bodySize: 20 });
await all(async (f, page) => t.check(`${f.id}: can exceed the site's own width`, (await look(page, `${f.prose} p`)).width === 900, String((await look(page, `${f.prose} p`)).width)));
await setLook({ fullWidth: true });
await all(async (f, page) => t.check(`${f.id}: full width`, (await look(page, `${f.prose} p`)).width > 950, String((await look(page, `${f.prose} p`)).width)));
await setLook({ fullWidth: false, typographyOn: false });
await all(async (f, page) => {
  const p = await look(page, `${f.prose} p`);
  t.check(`${f.id}: colors and layout work without typography`, p.size !== '20px' && p.color === 'rgb(200, 180, 160)' && p.width === 900, JSON.stringify(p));
});
await setLook({ typographyOn: true, colorsOn: false });
await all(async (f, page) => t.check(`${f.id}: typography works without colors`, (await look(page, `${f.prose} p`)).size === '20px' && (await look(page, `${f.prose} p`)).color !== 'rgb(200, 180, 160)'));

// Paper as anyone would pick it, then back to the edits above.
const edited = await session.read();
await session.useTheme('Paper');
await all(async (f, page) => {
  const faint = await faintText(page);
  t.check(`${f.id}: all text is readable on Paper`, faint.length === 0, faint.join('\n      '));
  await page.screenshot({ path: `${artifacts}light-${f.id}.png`, caret: 'initial' });
});
await session.write(edited);
await settled();

// A light theme on a dark site has to bring the site's own mode with it.
await setLook({ colorsOn: true, background: '#f4ecd8', text: '#242424', heading: '#242424', link: '#242424', codeBackground: '#e9dfc6', userBubble: '#e9dfc6', userText: '#242424' });
await all(async (f, page) => {
  const mode = await page.evaluate((k) => ({
    'color-scheme': getComputedStyle(document.documentElement).colorScheme, 'html.dark': document.documentElement.className,
    'body.dark-theme': document.body.className, 'html[data-mode]': document.documentElement.dataset.mode, 'html[data-theme]': document.documentElement.dataset.theme,
  })[k], f.scheme);
  t.check(`${f.id}: site follows into light mode`, mode.includes('light'), mode);
  const edges = await darkEdges(page);
  t.check(`${f.id}: a light theme reaches every edge`, Object.values(edges).every((n) => n < 10), JSON.stringify(edges));
  // Sites render new answers and menus with the mode they still believe in.
  const late = await page.evaluate(async () => {
    const copy = document.querySelector('body [data-theme], body .cds-root[data-mode]')?.cloneNode(false);
    if (!copy) return null;
    const key = copy.dataset.theme ? 'theme' : 'mode';
    copy.dataset[key] = 'dark';
    document.body.append(copy);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const result = copy.dataset[key];
    copy.remove();
    return result;
  });
  if (late) t.check(`${f.id}: parts added later follow too`, late === 'light', late);
});

// One site apart from the rest, plus custom CSS with shorthands and a broken rule.
await change((s) => ({
  ...s, customCss: '$prose p { text-indent: 7px !important; }', customCssOn: true,
  platforms: { ...s.platforms, claude: { enabled: true, presetId: null, overrides: { bodySize: 31 }, customCss: '$heading { font-style: italic !important; } } broken {' } },
}));
await all(async (f, page) => {
  const size = (await look(page, `${f.prose} p`)).size;
  t.check(`${f.id}: per-site override`, size === (f.id === 'claude' ? '31px' : '20px'), size);
  const extra = await page.evaluate((s) => [getComputedStyle(document.querySelector(`${s} p`)).textIndent, getComputedStyle(document.querySelector(`${s} h1`)).fontStyle].join(), f.prose);
  t.check(`${f.id}: custom CSS`, extra === (f.id === 'claude' ? '7px,italic' : '7px,normal'), extra);
});

// Off again: every element identical, and the markup untouched.
await change((s) => ({ ...s, enabled: false }));
await all(async (f, page, { before, html }) => {
  const now = await snapshot(page);
  const diff = now.findIndex((v, i) => v !== before[i]);
  t.check(`${f.id}: switching off restores every element`, diff === -1 && now.length === before.length, `${before[diff]}  ->  ${now[diff]}`);
  t.check(`${f.id}: page markup is untouched`, (await page.content()) === html, firstDifference(html, await page.content()));
});
await change((s) => ({ ...s, enabled: true, platforms: { ...s.platforms, gemini: { ...s.platforms.gemini, enabled: false } } }));
await all(async (f, page) => t.check(`${f.id}: per-site switch`, ((await look(page, `${f.prose} p`)).font === 'Georgia') === !f.id.startsWith('gemini')));

// A browser restart.
await session.context.close();
session = await launch({ profile });
await serve(session);
const reopened = await session.context.newPage();
await reopened.goto(FIXTURES.at(-1).url);
// A browser that has just started can take a moment to run its first content script.
for (let i = 0; i < 50 && (await look(reopened, '.answer p')).size !== '31px'; i++) await settled();
t.check('settings survive a browser restart', (await look(reopened, '.answer p')).size === '31px');

// The settings page and the popup.
const options = await session.context.newPage();
const errors = [];
options.on('pageerror', (e) => errors.push(e.message));
options.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await options.goto(`chrome-extension://${session.id}/options.html`);
await options.setViewportSize({ width: 1440, height: 900 });
await options.getByRole('button', { name: 'Use Medium Dark' }).click();
await options.getByRole('button', { name: 'Typography' }).click();
const size = options.getByRole('textbox', { name: 'Size, exact value', exact: true }).first();
await size.fill('57');
await settled();
t.check('options: a value beyond the slider is saved', (await session.read()).appearance.bodySize === 57);
t.check('options: the preview updates', await options.frameLocator('iframe').locator('.answer p').first().evaluate((e) => getComputedStyle(e).fontSize) === '57px');
await size.fill('abc');
t.check('options: nonsense is flagged and not saved', (await size.getAttribute('aria-invalid')) === 'true' && (await session.read()).appearance.bodySize === 57);
await options.getByRole('button', { name: 'Themes' }).click();
await options.getByRole('textbox', { name: 'New theme name' }).fill('Night study');
await options.getByRole('button', { name: 'Save as theme' }).click();
await settled();
let s = await session.read();
t.check('options: a theme can be saved', s.customPresets.length === 1 && s.customPresets[0].name === 'Night study' && s.activePresetId === s.customPresets[0].id);
const card = options.locator('article', { hasText: 'Night study' });
const [download] = await Promise.all([options.waitForEvent('download'), card.getByRole('button', { name: 'Export' }).click()]);
const file = await download.path();
t.check('options: a theme exports as JSON', JSON.parse(readFileSync(file, 'utf8')).preset.appearance.bodySize === 57);
await card.getByRole('button', { name: 'Delete' }).click();
await card.getByRole('button', { name: 'Confirm delete' }).click();
await settled();
t.check('options: a theme can be deleted', (await session.read()).customPresets.length === 0);
await options.getByRole('button', { name: 'Backup' }).click();
await options.getByTestId('import').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: readFileSync(file) });
await options.getByText('Added the theme').waitFor();
await settled();
t.check('options: a theme imports', (await session.read()).customPresets[0]?.name === 'Night study');
await options.getByTestId('import').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') });
await options.getByText("wasn't exported from chatreader").waitFor();
await options.getByRole('button', { name: 'Themes' }).click();
await options.getByRole('button', { name: 'Use Medium Dark' }).click();
for (const tab of ['Themes', 'Typography', 'Colors', 'Layout', 'Sites', 'Custom CSS', 'Shortcuts', 'Backup']) {
  await options.getByRole('button', { name: tab, exact: true }).click();
  await options.screenshot({ path: `${artifacts}options-${tab.toLowerCase().replace(' ', '-')}.png` });
}

// Shortcuts: recorded on the settings page, then pressed on a chat.
await options.getByRole('button', { name: 'Shortcuts', exact: true }).click();
const record = async (name, ...keys) => {
  await options.getByRole('button', { name: new RegExp(`^${name}`) }).click();
  for (const key of keys) await options.keyboard.press(key);
  await settled();
  return (await session.read()).shortcuts;
};
t.check('shortcuts: none until chosen', Object.values((await session.read()).shortcuts).every((v) => v === null));
t.check('shortcuts: a bare letter is refused', (await record('Turn', 'e')).toggle === null);
t.check('shortcuts: recorded', (await record('Turn', 'Control+Shift+Y')).toggle === 'Ctrl+Shift+KeyY');
t.check('shortcuts: moves to the last action given it', JSON.stringify(await record('Open', 'Control+Shift+Y')) === '{"panel":"Ctrl+Shift+KeyY","toggle":null}');
await record('Turn', 'Alt+Shift+K');
await options.screenshot({ path: `${artifacts}options-shortcuts.png` });
await reopened.bringToFront();
await reopened.keyboard.press('Alt+Shift+K');
await settled();
t.check('shortcuts: one turns chatreader off from the page', (await session.read()).enabled === false && (await look(reopened, '.answer p')).font !== 'Charter');
await reopened.locator('[contenteditable]').first().click();
await reopened.keyboard.press('Alt+Shift+K');
await settled();
t.check('shortcuts: works while typing, and types nothing', (await session.read()).enabled === true && (await reopened.locator('[contenteditable]').first().innerText()).trim() === 'Draft text');
await reopened.keyboard.press('Control+Shift+Y');
await new Promise((r) => setTimeout(r, 700));
t.check('shortcuts: the other opens the panel', (await session.contexts('POPUP')) === 1);
await reopened.bringToFront();
const popup = await session.context.newPage();
popup.on('pageerror', (e) => errors.push(e.message));
await popup.setViewportSize({ width: 340, height: 470 });
// As a tab, the popup would see itself as the active page; point it at the chat.
await popup.addInitScript(() => { const q = chrome.tabs.query.bind(chrome.tabs); chrome.tabs.query = async () => (await q({})).slice(-3).filter((_, i) => i === 0); });
await popup.goto(`chrome-extension://${session.id}/popup.html`);
await popup.getByRole('switch').first().waitFor();
await popup.screenshot({ path: `${artifacts}popup.png` });
t.note(`popup says: ${(await popup.locator('.site').innerText()).replace(/\n/g, ' / ')}`);
await popup.getByRole('slider', { name: 'Size' }).fill('27');
await settled();
s = await session.read();
t.check('popup: size slider saves', s.appearance.bodySize === 27 || Object.values(s.platforms).some((p) => p.overrides.bodySize === 27));
await popup.getByRole('button', { name: 'Native look' }).click();
await settled();
t.check('popup: one click to native', (await session.read()).activePresetId === 'native');
t.check('no errors in extension pages', errors.length === 0, errors.join(' / '));
t.check('nothing was requested from the network', outside.length === 0, outside.join(' '));

await session.context.close();
rmSync(profile, { recursive: true, force: true });
t.finish();
