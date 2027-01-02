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
    if (page) return route.fulfill({
      contentType: 'text/html', body: page.html, headers: { 'Content-Security-Policy': "font-src 'none'" },
    });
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
async function eventually(test, timeout = 12000) {
  const end = Date.now() + timeout;
  do {
    if (await test()) return true;
    await settled();
  } while (Date.now() < end);
  return false;
}
async function change(edit) {
  const s = await session.read() ?? {};
  await session.write(edit(s));
  await settled();
}
const setLook = (patch) => change((s) => ({ ...s, appearance: { ...s.appearance, ...patch } }));
const notices = '[data-chatreader-focus-notices]';

await serve(session);
const initialOptions = await session.context.newPage();
await initialOptions.goto(`chrome-extension://${session.id}/options.html#layout`);
t.check('new profile: fullscreen preference starts on without writing settings',
  await initialOptions.getByRole('switch', { name: 'Fullscreen in focus mode' }).isChecked() && !(await session.read()));
await initialOptions.close();
await session.write({ enabled: false });
const pages = await Promise.all(FIXTURES.map(async (f) => {
  const page = await session.context.newPage();
  // These tests exercise document fullscreen. e2e/windows.mjs covers window fullscreen.
  if (f === FIXTURES[0] && process.platform === 'win32') {
    const cdp = await session.context.newCDPSession(page);
    await cdp.send('Emulation.setUserAgentOverride', { userAgent: await page.evaluate(() => navigator.userAgent), platform: 'MacIntel' });
  }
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

// Real extension messages and tab-specific toolbar state, with no tabs permission.
for (const entry of pages) {
  await entry.page.bringToFront();
  const worker = session.context.serviceWorkers()[0];
  const id = await worker.evaluate(async () => (await chrome.tabs.query({ active: true, currentWindow: true }))[0].id);
  entry.send = (message) => worker.evaluate(([tab, request]) => chrome.tabs.sendMessage(tab, request), [id, message]);
  entry.badge = () => worker.evaluate((tabId) => chrome.action.getBadgeText({ tabId }), id);
}
const railPage = pages[0].page;
await railPage.bringToFront();
const cdp = await session.context.newCDPSession(railPage);
const fullscreen = () => railPage.evaluate(() => document.fullscreenElement === document.documentElement);
const focusStatus = async () => (await pages[0].send('chatreader:status')).focused;
t.check('new profile: focus stays off until requested', !(await focusStatus()) && !(await fullscreen()) &&
  await railPage.locator('.composer').isVisible() && !(await railPage.locator(notices).count()));
await change((s) => ({ ...s, shortcuts: { focus: 'Alt+Shift+KeyF' } }));
await railPage.keyboard.press('Alt+Shift+F');
const hint = railPage.locator(notices);
await hint.waitFor({ timeout: 3000 });
const tree = await cdp.send('Accessibility.getFullAXTree');
const hintText = tree.nodes.filter((node) => node.role.value === 'StaticText').map((node) => node.name.value.trim()).join(' ');
t.check('first focus: opens fullscreen and explains Escape without intercepting clicks', await fullscreen() &&
  hintText.includes('Press Esc to exit focus mode') && await hint.evaluate((el) => getComputedStyle(el).pointerEvents === 'none'));
await railPage.waitForTimeout(250); // Capture the hint at full opacity.
await railPage.screenshot({ path: artifacts + 'first-focus.png' });
await hint.waitFor({ state: 'detached', timeout: 6000 });
t.check('first focus: hint expires while reading continues', await focusStatus() && await fullscreen());
await railPage.keyboard.press('Escape');
await settled();
t.check('first focus: Escape restores normal reading', !(await focusStatus()) && !(await fullscreen()));

// A saved opt-out must take effect on every site, even with fullscreen now the default.
await change((s) => ({ ...s, fullscreenFocus: false, shortcuts: {} }));
await all(async (f, page, { send }) => {
  await page.evaluate(([prose, widget]) => {
    document.querySelector('main').insertAdjacentHTML('afterbegin', '<header>Chat header</header>');
    document.querySelector(widget).insertAdjacentHTML('beforeend', '<h3>Skip this tool</h3>');
    document.querySelector(prose).insertAdjacentHTML('beforeend', '<h2 style="margin-top:2000px">Further reading</h2>');
  }, [f.prose, f.widget]);
  const items = await send('chatreader:outline');
  t.check(f.id + ': question and answer headings only', items.map((i) => i.level + i.label).join('|') === '0How do I brew tea?|1Tea|2Steps|2Further reading', JSON.stringify(items));
  t.check(f.id + ': jump reaches nested scroller', await send({ jump: items.at(-1).id }) &&
    await page.getByText('Further reading').evaluate((e) => e.getBoundingClientRect().top < innerHeight));
  await page.getByText('Further reading').evaluate((e) => e.remove());
  t.check(f.id + ': removed targets cannot redirect a jump', !(await send({ jump: items.at(-1).id })));
  await send('chatreader:focus');
  const sidebar = f.sidebar ?? 'nav.rail';
  t.check(f.id + ': focus hides controls and keeps prose', !(await page.locator(sidebar).first().isVisible()) &&
    !(await page.locator('main > header').isVisible()) && !(await page.locator('.composer').isVisible()) &&
    await page.locator(f.prose + ' p').first().isVisible());
  await page.keyboard.press('Escape');
  t.check(f.id + ': Escape restores the draft', await page.locator('.composer').isVisible() && await page.locator('.composer').innerText().then((v) => v.includes('Draft text')));
  await send('chatreader:focus');
  await page.evaluate(() => {
    history.replaceState({ scroll: 3 }, '', location.href);
    history.replaceState({}, '', '?view=reading#steps');
  });
  await settled();
  t.check(f.id + ': history updates within a chat keep focus', (await send('chatreader:status')).focused);
  t.check(f.id + ': saved windowed focus keeps the hint dismissed',
    !(await page.locator(notices).count()) && !(await page.evaluate(() => !!document.fullscreenElement)));
  await page.evaluate(() => history.pushState({}, '', '/focus-exit'));
  await settled();
  t.check(f.id + ': navigating exits focus', await page.locator('.composer').isVisible());
  await page.goto(f.url);
});
t.check('outline text is never saved', !JSON.stringify(await session.read()).includes('brew tea'));

// A closed shadow tree keeps the labels out of page scripts. Use Chromium's
// accessibility tree to find the same buttons a keyboard or screen reader sees.
await railPage.bringToFront();
const rail = railPage.locator('[data-chatreader-outline]');
// Load every packaged file on each origin. Use the browser's actual glyph
// source to check the default in the absence of the installed Charter face.
await all(async (f, page) => {
  const loaded = await page.evaluate(async () => {
    const faces = [...document.fonts].filter((face) => face.family.includes('chatreader '));
    return (await Promise.allSettled(faces.map((face) => face.load()))).filter((r) => r.status === 'fulfilled').length;
  });
  t.check(f.id + ': 18 local faces load with web fonts blocked', loaded === 18, loaded);
});
const word = '[data-assistant-markdown-root] .xtext [data-d-streaming-word]';
await railPage.locator(word).first().evaluate(async (e) => {
  const stack = getComputedStyle(e).fontFamily.replace(/^Charter,/, 'NoLocalCharter,');
  e.style.setProperty('font-family', stack, 'important');
  void e.offsetHeight;
  await document.fonts.ready;
});
await cdp.send('DOM.enable');
await cdp.send('CSS.enable');
const { root } = await cdp.send('DOM.getDocument');
const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: word });
const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
t.check('fonts: missing system Charter uses the bundled glyphs', fonts.some((f) =>
  f.isCustomFont && f.familyName === 'Charter' && f.glyphCount > 0), JSON.stringify(fonts));
await railPage.locator(word).first().evaluate((e) => e.removeAttribute('style'));
async function accessibleButton(name) {
  const tree = await cdp.send('Accessibility.getFullAXTree');
  return tree.nodes.find((n) => n.role.value === 'button' && n.name.value === name);
}
async function clickAccessible(button) {
  const { model } = await cdp.send('DOM.getBoxModel', { backendNodeId: button.backendDOMNodeId });
  const [x, y, , , x2, y2] = model.content;
  await railPage.mouse.click((x + x2) / 2, (y + y2) / 2);
}
await rail.waitFor({ timeout: 3000 });
t.check('side outline: default right, collapsed without labels', (await rail.boundingBox()).x > 1200 && !(await accessibleButton('Steps')));
await railPage.locator('[data-assistant-markdown-root] section').evaluate((el) => el.insertAdjacentHTML('beforeend',
  '<h2>Choosing the right temperature</h2><h3>Green tea</h3><h3>Black tea</h3><h2>Timing</h2><h2>Second infusion</h2><h2>Further reading</h2><div style="height:1200px"></div>'));
await railPage.waitForTimeout(350);
t.check('side outline: streamed headings add markers', (await rail.boundingBox()).height > 100);
const transitions = [];
await cdp.send('Animation.enable');
cdp.on('Animation.animationStarted', ({ animation }) => {
  if (animation.name === 'transform' && animation.type === 'CSSTransition') transitions.push(animation.source.duration);
});
await rail.hover();
await railPage.waitForTimeout(220);
await railPage.mouse.move(550, 200);
await railPage.waitForTimeout(245);
t.check('side outline: hover and leave both slide', transitions.includes(165) && transitions.includes(125), JSON.stringify(transitions));
await rail.hover();
await railPage.waitForTimeout(210);
await railPage.mouse.move(550, 200);
await railPage.waitForTimeout(95);
await rail.hover();
await railPage.waitForTimeout(240);
t.check('side outline: quick re-entry keeps labels', Boolean(await accessibleButton('Steps')));
const last = await accessibleButton('Further reading');
t.check('side outline: hover reveals headings and questions', Boolean(last && await accessibleButton('How do I brew tea?')));
await railPage.screenshot({ path: artifacts + 'side-outline.png' });
await clickAccessible(last);
await settled();
t.check('side outline: jumps and dismisses', Math.abs((await railPage.getByText('Further reading').boundingBox()).y - 450) < 50 && !(await accessibleButton('Steps')));
await change((s) => ({ ...s, outlineSide: 'left' }));
t.check('side outline: left stays beside the sidebar', (await rail.boundingBox()).x >= 200 && (await rail.boundingBox()).x < 240);
const app = pages.find(({ f }) => f.id === 'chatgpt-2026-app').page;
t.check('side outline: clears the 2026 app navigation', (await app.locator('[data-chatreader-outline]').boundingBox()).x >= 52);
await railPage.locator('nav').first().evaluate((el) => el.style.width = '0px');
await settled();
t.check('side outline: follows collapsing sidebar', (await rail.boundingBox()).x < 50);
await railPage.emulateMedia({ reducedMotion: 'reduce' });
const countBefore = transitions.length;
await rail.click();
await railPage.keyboard.press('Enter');
await settled();
t.check('side outline: respects reduced motion', transitions.length === countBefore);
await railPage.emulateMedia({ reducedMotion: 'no-preference' });
await settled();
t.check('side outline: keyboard opens on current heading', !(await accessibleButton('Steps')) && Math.abs((await railPage.getByText('Further reading').boundingBox()).y - 450) < 50);
await change((s) => ({ ...s, outlineSide: 'off' }));
t.check('side outline: popup only leaves no rail', (await rail.count()) === 0 && (await pages[0].send('chatreader:outline')).length === 9);
await change((s) => ({ ...s, outlineSide: 'right', fullscreenFocus: true, shortcuts: { focus: 'Alt+Shift+KeyF' } }));
await railPage.bringToFront();
await railPage.keyboard.press('Alt+Shift+F');
await settled();
t.check('fullscreen: focus shortcut requests page fullscreen', await fullscreen() && !(await railPage.locator('.composer').isVisible()));
await railPage.evaluate(() => history.replaceState({}, '', location.href));
await settled();
t.check('fullscreen: same URL keeps fullscreen', await fullscreen());
await railPage.keyboard.press('Alt+Shift+F');
await settled();
t.check('fullscreen: same shortcut restores page', !(await fullscreen()) && await railPage.locator('.composer').isVisible());
await railPage.keyboard.press('Alt+Shift+F');
await settled();
await railPage.evaluate(() => document.exitFullscreen());
await settled();
t.check('fullscreen: browser exit restores chat controls', await railPage.locator('.composer').isVisible());
await railPage.evaluate(() => document.documentElement.requestFullscreen());
await railPage.keyboard.press('Alt+Shift+F');
await railPage.keyboard.press('Alt+Shift+F');
await settled();
t.check('fullscreen: existing fullscreen belongs to the site', await fullscreen());
await railPage.evaluate(() => document.exitFullscreen());
// Simulate a first activation through the popup with no transferable gesture.
await session.context.serviceWorkers()[0].evaluate(() => chrome.storage.local.remove('focusHintSeen'));
await railPage.reload();
await settled();
await pages[0].send('chatreader:focus');
await settled();
if (!(await fullscreen())) {
  const fallback = await accessibleButton('Enter fullscreen');
  t.check('fullscreen: offers an in-page gesture if denied', Boolean(fallback));
  if (fallback) await clickAccessible(fallback);
  await settled();
}
t.check('fullscreen: direct or fallback entry works', await fullscreen());
t.check('fullscreen: the exit tip remains after entry', await hint.isVisible());
await change((s) => ({ ...s, enabled: false, shortcuts: {}, fullscreenFocus: false }));
t.check('fullscreen: disabling restores page and removes rail and hint',
  !(await fullscreen()) && (await rail.count()) === 0 && (await hint.count()) === 0);
t.check('fonts: disabling removes bundled faces', await railPage.evaluate(() => document.fonts.size === 0));
await change((s) => ({ ...s, enabled: true }));
await cdp.detach();

// Simulate renamed prose containers. Leave one empty chat and one intact chat open.
await all(async (f, page) => {
  if (f.id === 'chatgpt-legacy') return;
  if (f.id === 'gemini-angular-share') return page.evaluate(() => document.querySelector('main').replaceChildren());
  await page.evaluate((s) => {
    const root = document.querySelector(s);
    for (const attr of root.getAttributeNames()) root.removeAttribute(attr);
  }, f.prose);
});
// Background tabs may throttle the two 1.5s checks. Observe the badge before
// reloading any fixtures and still give negative cases both quiet intervals.
await new Promise((r) => setTimeout(r, 3000));
await all(async (f, page, { badge, send }) => {
  const broken = !['gemini-angular-share', 'chatgpt-legacy'].includes(f.id);
  t.check(f.id + ': self-check distinguishes changed answers from blank or healthy chats',
    await eventually(async () => await badge() === (broken ? '!' : '') && (await send('chatreader:status')).warning === broken));
});
await all(async (f, page) => {
  if (f.id === 'gemini-angular') await page.locator('message-content > div').evaluate((el) => el.className = 'markdown');
  else if (!['gemini-angular-share', 'chatgpt-legacy', 'claude'].includes(f.id)) await page.goto(f.url);
});
const recovered = pages.find(({ f }) => f.id === 'gemini-angular');
t.check('recognizing the answer again clears the badge', await eventually(async () => await recovered.badge() === ''));
await recovered.page.reload();
await change((s) => ({ ...s, enabled: false }));
t.check('disabling clears an active warning', await pages.at(-1).badge() === '');
await pages.at(-1).page.goto(pages.at(-1).f.url);
await pages.find(({ f }) => f.id === 'gemini-angular-share').page.reload();
await change((s) => ({ ...s, enabled: true }));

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
await setLook({ paddingX: 18 });
const legacy = pages.find(({ f }) => f.id === 'chatgpt-legacy').page;
t.check('legacy ChatGPT: turn padding applies', await legacy.locator('article').first().evaluate((el) => getComputedStyle(el).paddingLeft === '18px'));
await setLook({ paddingX: 0 });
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

// The site can initialize its mode after the content script and later select
// the same mode chatreader is already displaying.
const keep = await session.read();
const lateMode = await session.context.newPage();
const claude = FIXTURES.find((f) => f.id === 'claude');
await lateMode.route(claude.url, (r) => r.fulfill({
  contentType: 'text/html', body: claude.html.replace('data-mode="system"', ''),
}));
await session.write({ enabled: true });
await lateMode.goto(claude.url);
await lateMode.locator('[data-chatreader-outline]').waitFor();
const siteMode = (mode) => lateMode.evaluate((v) => { document.documentElement.dataset.mode = v; }, mode);
const modes = () => lateMode.evaluate(() => [document.documentElement, document.querySelector('body .cds-root')].map((el) => el.dataset.mode).join());
await siteMode('dark');
await setLook({ background: '#ffffff' });
t.check('late site mode: Paper colors reach nested elements', await modes() === 'light,light');
await change((s) => ({ ...s, enabled: false }));
t.check('late site mode: disabling restores both elements', await modes() === 'dark,dark');
await change((s) => ({ ...s, enabled: true }));
await siteMode('light');
await change((s) => ({ ...s, enabled: false }));
t.check('late site mode: explicit matching choice survives disabling', await modes() === 'light,light');
await lateMode.close();
await session.write(keep);

// A browser restart.
await session.context.close();
session = await launch({ profile });
await serve(session);
const reopened = await session.context.newPage();
// A fullscreen session can restore a smaller window on the next launch.
await reopened.setViewportSize({ width: 1280, height: 900 });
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
await options.getByRole('button', { name: 'Layout' }).click();
t.check('restart: the saved fullscreen opt-out survives', !(await options.getByRole('switch', { name: 'Fullscreen in focus mode' }).isChecked()));
await options.getByRole('combobox', { name: 'Side outline' }).selectOption('left');
await options.getByRole('switch', { name: 'Fullscreen in focus mode' }).click();
await settled();
t.check('options: side and fullscreen preferences are saved', (await session.read()).outlineSide === 'left' && (await session.read()).fullscreenFocus);
await options.getByRole('combobox', { name: 'Side outline' }).selectOption('right');
await options.getByRole('switch', { name: 'Fullscreen in focus mode' }).click();
await options.getByRole('button', { name: 'Typography' }).click();
const originalFont = (await session.read()).appearance.bodyFont;
const fontMenu = options.getByRole('combobox', { name: 'Font', exact: true }).first();
const included = fontMenu.locator('optgroup[label="Included with chatreader"] option');
t.check('options: all seven bundled families are selectable', await included.count() === 7);
await fontMenu.selectOption({ label: 'Literata' });
const previewFont = await options.frameLocator('iframe').locator('.answer p').first().evaluate(async (e) => {
  const doc = e.ownerDocument;
  const faces = await doc.fonts.load('23px "chatreader Literata"');
  return faces.length > 0 && getComputedStyle(e).fontFamily.includes('chatreader Literata');
});
t.check('options: live preview uses the packaged typeface', previewFont);
await fontMenu.selectOption(originalFont);
await settled();
await options.getByRole('combobox', { name: 'Font', exact: true }).first().selectOption('__other');
const font = options.getByRole('textbox', { name: 'Font, font name' }).first();
for (const bad of ['Georgia, [', 'Georgia,,serif']) {
  await font.fill(bad);
  await font.press('Enter');
  await settled();
  t.check('options: invalid font reverts to the last valid stack ' + bad,
    await font.inputValue() === originalFont && (await session.read()).appearance.bodyFont === originalFont);
}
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
const beforeImport = await session.read();
const upload = (settings) => options.getByTestId('import').setInputFiles({
  name: 'backup.json', mimeType: 'application/json',
  buffer: Buffer.from(JSON.stringify({ format: 'chatreader', version: 1, kind: 'settings', settings })),
});
await upload({});
await options.getByText(/incomplete or invalid/).waitFor();
t.check('backup: empty settings leave saved themes intact', JSON.stringify(await session.read()) === JSON.stringify(beforeImport));
const backup = { ...beforeImport, customCss: 'body { outline: solid red }', customCssOn: true, customPresets: [] };
await upload(backup);
await options.getByRole('button', { name: 'Cancel' }).click();
t.check('backup: cancellation changes nothing', JSON.stringify(await session.read()) === JSON.stringify(beforeImport));
await upload(backup);
await options.getByRole('button', { name: 'Replace all settings', exact: true }).click();
await options.getByText(/Settings restored/).waitFor();
await settled();
const restored = await session.read();
t.check('backup: confirmed restore keeps imported CSS inactive',
  restored.customCss === backup.customCss && !restored.customCssOn && !restored.customPresets.length);
await session.write(beforeImport);
await settled();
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
t.check('shortcuts: moves to the last action given it', (await record('Open', 'Control+Shift+Y')).panel === 'Ctrl+Shift+KeyY' && (await session.read()).shortcuts.toggle === null);
await record('Turn', 'Alt+Shift+K');
await record('Toggle focus', 'Alt+Shift+F');
await record('Increase', 'Alt+Shift+I');
await record('Decrease', 'Alt+Shift+D');
await record('Widen', 'Alt+Shift+W');
await record('Narrow', 'Alt+Shift+N');
await record('Next theme', 'Alt+Shift+T');
await options.screenshot({ path: `${artifacts}options-shortcuts.png` });
await reopened.bringToFront();
const press = async (letter) => { await reopened.keyboard.press('Alt+Shift+' + letter); await settled(); };
await press('F');
t.check('focus shortcut hides composer', !(await reopened.locator('.composer').isVisible()));
await press('F');
t.check('focus shortcut restores composer', await reopened.locator('.composer').isVisible());
await press('I');
t.check('text shortcut follows site override', (await look(reopened, '.answer p')).size === '32px' && (await session.read()).appearance.bodySize === 23);
await press('D');
await press('W');
const width = (await look(reopened, '.answer p')).width;
t.check('width shortcut follows global value', width === 760, JSON.stringify({ width, saved: (await session.read()).appearance.readingWidth, viewport: await reopened.evaluate(() => innerWidth) }));
await press('N');
await press('T');
t.check('theme shortcut picks Paper', (await session.read()).activePresetId === 'paper');
await session.useTheme('Medium Dark');
await reopened.bringToFront();
await reopened.keyboard.press('Alt+Shift+K');
await settled();
t.check('shortcuts: one turns chatreader off from the page', (await session.read()).enabled === false && (await look(reopened, '.answer p')).font !== 'Charter');
await reopened.evaluate(() => {
  window.keys = [];
  window.addEventListener('keydown', (e) => { if (e.code === 'KeyI' && !e.defaultPrevented) window.keys.push(e.code); });
});
await press('I');
t.check('shortcuts: disabled extension gives reading keys back to the page', await reopened.evaluate(() => window.keys.length === 1));
await reopened.locator('[contenteditable]').first().click();
await reopened.keyboard.press('Alt+Shift+K');
await settled();
t.check('shortcuts: works while typing, and types nothing', (await session.read()).enabled === true && (await reopened.locator('[contenteditable]').first().innerText()).trim() === 'Draft text');
await reopened.locator('[contenteditable]').first().blur();
const siteOn = await session.read();
await change((s) => ({ ...s, platforms: { ...s.platforms, claude: { ...s.platforms.claude, enabled: false } } }));
await press('I');
await press('K');
t.check('shortcuts: disabled site gets keys back and cannot change global state',
  await reopened.evaluate(() => window.keys.length === 2) && (await session.read()).enabled);
await session.write(siteOn);
await settled();
await reopened.keyboard.press('Control+Shift+Y');
await new Promise((r) => setTimeout(r, 700));
t.check('shortcuts: the other opens the panel', (await session.contexts('POPUP')) === 1);
await reopened.bringToFront();
const popup = await session.context.newPage();
popup.on('pageerror', (e) => errors.push(e.message));
await popup.setViewportSize({ width: 340, height: 520 });
// As a tab, the popup would see itself as the active page; point it at the chat.
await popup.addInitScript(() => { const q = chrome.tabs.query.bind(chrome.tabs); chrome.tabs.query = async () => (await q({})).slice(-3).filter((_, i) => i === 0); });
await popup.goto(`chrome-extension://${session.id}/popup.html`);
await popup.getByRole('switch').first().waitFor();
await popup.locator('main').screenshot({ path: `${artifacts}popup.png` });
const fullscreenToggle = popup.getByRole('switch', { name: 'Fullscreen in focus mode' });
await fullscreenToggle.click();
await settled();
t.check('popup: fullscreen preference saves', (await session.read()).fullscreenFocus);
await fullscreenToggle.click();
await settled();
await popup.getByRole('button', { name: 'Focus mode' }).click();
await popup.getByRole('button', { name: 'Exit focus' }).waitFor();
t.check('popup: toggles focus in the right tab', !(await reopened.locator('.composer').isVisible()));
await settled();
t.check('popup: restart and theme changes do not replay the exit hint', !(await reopened.locator(notices).count()));
await popup.getByRole('button', { name: 'Exit focus' }).click();
await popup.getByRole('button', { name: 'Outline' }).click();
await popup.getByRole('button', { name: 'Steps' }).waitFor();
t.check('popup: shows an outline', await popup.locator('nav button').count() === 3);
await reopened.locator('.answer').evaluate((e) => e.insertAdjacentHTML('beforeend', '<h3>Brewing times</h3>'));
await popup.getByRole('button', { name: 'Refresh' }).click();
await popup.getByRole('button', { name: 'Brewing times' }).waitFor();
await popup.locator('main').screenshot({ path: `${artifacts}outline.png` });
await popup.getByRole('button', { name: /Back/ }).click();
await popup.keyboard.press('Alt+Shift+I');
await settled();
t.check('popup: size shortcut adjusts text and leaves extension on', (await session.read()).enabled && (await look(reopened, '.answer p')).size === '32px');
t.note(`popup says: ${(await popup.locator('.site').innerText()).replace(/\n/g, ' / ')}`);
await popup.getByRole('slider', { name: 'Size' }).fill('27');
await settled();
s = await session.read();
t.check('popup: size slider saves', s.appearance.bodySize === 27 || Object.values(s.platforms).some((p) => p.overrides.bodySize === 27));
const reset = popup.getByRole('button', { name: 'Reset to default', exact: true });
const theme = popup.getByRole('combobox', { name: 'Theme', exact: true });
await reset.click();
await settled();
t.check('popup: reset clears the local size and restores the live default', await reset.isDisabled() &&
  (await look(reopened, '.answer p')).size === '23px' && (await session.read()).platforms.claude.overrides.bodySize === undefined);
await theme.selectOption('paper');
await popup.getByRole('slider', { name: 'Width' }).fill('800');
const popupFont = popup.getByRole('combobox', { name: 'Font', exact: true });
await popupFont.selectOption('__other');
const typedFont = popup.getByRole('textbox', { name: 'Font, font name' });
await typedFont.fill('Custom Font');
await typedFont.press('Enter');
await reset.click();
await settled();
const defaults = await session.read();
t.check('popup: reset returns a custom font field to the Charter menu', await typedFont.count() === 0 &&
  (await popupFont.locator('option:checked').innerText()) === 'Charter');
t.check('popup: reset returns to Medium Dark and preserves shortcuts and saved themes',
  defaults.activePresetId === 'medium-dark' && defaults.appearance.bodySize === 23 && defaults.appearance.readingWidth === 720 &&
  defaults.shortcuts.focus === s.shortcuts.focus && JSON.stringify(defaults.customPresets) === JSON.stringify(s.customPresets));
await theme.selectOption('native');
await settled();
t.check('popup: Native stays in the theme menu', (await session.read()).activePresetId === 'native');
await popup.getByRole('button', { name: 'Focus mode' }).click();
await popup.getByRole('button', { name: 'Exit focus' }).waitFor();
await change((s) => ({ ...s, outlineSide: 'left' }));
t.check('Native: focus survives unrelated preferences', !(await reopened.locator('.composer').isVisible()));
await options.close();
const opened = session.context.waitForEvent('page', { timeout: 5000 });
await popup.getByRole('button', { name: 'Settings', exact: true }).click();
const settingsPage = await opened;
await settingsPage.getByRole('navigation', { name: 'Settings' }).waitFor({ timeout: 5000 });
t.check('popup: gear opens extension settings', settingsPage.url().startsWith(`chrome-extension://${session.id}/options.html`));
t.check('no errors in extension pages', errors.length === 0, errors.join(' / '));
t.check('nothing was requested from the network', outside.length === 0, outside.join(' '));

await session.context.close();
rmSync(profile, { recursive: true, force: true });
t.finish();
