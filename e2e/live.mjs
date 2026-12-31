/**
 * Runs the built extension against the real sites, signed out. Every page is
 * public: either a share link its author published or an empty chat that gets
 * one neutral prompt. Sites change and rate-limit, so an unreachable page is
 * reported as skipped, never as passed.
 */
import { artifacts, darkEdges, faintText, launch, reporter, wordsIn } from './browser.mjs';

const t = reporter();
const { context, read, useTheme, write } = await launch();
const PROMPT = 'Write a short formatting sample about tea using markdown: an H1, an H2, an H3, two paragraphs with bold, italics, inline code and a link to https://example.com, a nested bullet list, a numbered list, a blockquote, a 3 column table, a python code block and one display LaTeX equation. Do not search the web.';

const measure = (page, prose) => page.evaluate((root) => {
  const nested = (e) => ['li', 'td', 'th', 'blockquote'].some((x) => e.closest(`${root} ${x}`));
  const pick = (s) => [...document.querySelectorAll(`${root} ${s}`)].find((e) => e.getClientRects().length && (s !== 'p' || !nested(e)));
  const read = (s) => {
    const e = pick(s);
    if (!e) return null;
    const c = getComputedStyle(e);
    return { font: c.fontFamily, size: c.fontSize, line: c.lineHeight, weight: c.fontWeight, color: c.color, bg: c.backgroundColor, width: Math.round(e.getBoundingClientRect().width), top: c.marginTop };
  };
  // Which ancestor takes the space, should the column be off.
  const chain = [];
  for (let e = pick('p'); e && chain.length < 14; e = e.parentElement) chain.push(`${e.tagName}.${String(e.className).slice(0, 30)} ${e.getBoundingClientRect().width} ${getComputedStyle(e).paddingInline}`);
  return Object.fromEntries(['p', 'h1', 'h2', 'h3', 'li', 'li p', 'blockquote', 'td', 'pre code', 'p code', 'a', '.katex'].map((s) => [s, read(s)])
    .concat([['chain', chain.join(' < ')], ['body', { bg: getComputedStyle(document.body).backgroundColor }]]));
}, prose);

async function open(url, ready) {
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.waitForSelector(ready, { state: 'attached', timeout: 12000 });
  return page;
}

async function chat(url, input, reply) {
  const page = await open(url, input);
  await page.locator(input).first().click();
  await page.keyboard.type(PROMPT);
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${reply} p`, { timeout: 25000 });
  // Read while text is still arriving, then again when the answer is complete.
  const streaming = await page.evaluate((s) => getComputedStyle(document.querySelector(`${s} p`)).fontSize, reply);
  await page.waitForSelector(`${reply} pre`, { timeout: 30000 });
  await page.waitForSelector(`${reply} .katex`, { timeout: 15000 }).catch(() => {});
  return { page, streaming };
}

async function verify(name, page, prose) {
  // Reading a page that is still loading measures the loading, not the result.
  await page.waitForFunction(() => getComputedStyle(document.body).backgroundColor === 'rgb(25, 25, 25)', null, { timeout: 5000 }).catch(() => {});
  await page.locator(`${prose} p`).first().waitFor({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(500);
  const m = await measure(page, prose);
  t.check(`${name}: body is Charter 23px / 1.7`, m.p?.font.startsWith('Charter') && m.p.size === '23px' && m.p.line === '39.1px', JSON.stringify(m.p));
  t.check(`${name}: column is 720px`, m.p?.width === 720, `${m.p?.width}, ${m.chain}`);
  t.check(`${name}: page is #191919`, m.body.bg === 'rgb(25, 25, 25)', m.body.bg);
  const words = await wordsIn(page, `${prose} p`);
  t.check(`${name}: the words themselves are Charter 23px`, /^Charter \| 23px/.test(words), words);
  const slants = await page.evaluate((s) => [...document.querySelectorAll(`${s} :is(em, i)`)].filter((e) => e.textContent.trim()).map((e) => getComputedStyle(e).fontStyle), prose);
  if (slants.length) t.check(`${name}: italics are italic`, slants.every((v) => v === 'italic'), slants.join());
  const h = m.h1 ?? m.h2 ?? m.h3;
  if (h) t.check(`${name}: headings are system sans, bold`, h.font.startsWith('system-ui') && h.weight === '700', JSON.stringify(h));
  const title = await wordsIn(page, `${prose} :is(h1, h2, h3)`);
  if (h) t.check(`${name}: so are the headings' words`, /^system-ui .*\| 700/.test(title), title);
  if (m.h2) t.check(`${name}: H2 is 29px`, m.h2.size === '29px', m.h2.size);
  if (m.li) t.check(`${name}: list items match the body`, (m['li p'] ?? m.li).size === '23px' && (m['li p'] ?? m.li).font.startsWith('Charter'), JSON.stringify(m['li p'] ?? m.li));
  if (m.td) t.check(`${name}: tables are 16px sans`, m.td.size === '16px' && m.td.font.startsWith('system-ui'), JSON.stringify(m.td));
  if (m['pre code']) t.check(`${name}: code blocks are 15px mono`, m['pre code'].size === '15px' && m['pre code'].font.startsWith('ui-monospace'), JSON.stringify(m['pre code']));
  if (m['.katex']) t.check(`${name}: math keeps its own font`, m['.katex'].font.includes('KaTeX'), m['.katex'].font);
  const strips = await page.evaluate(() => [...document.querySelectorAll('footer[data-ds-composer] span[aria-hidden="true"]:empty')]
    .map((e) => getComputedStyle(e).backgroundColor).filter((c) => c !== 'rgba(0, 0, 0, 0)' && c !== 'rgb(25, 25, 25)'));
  t.check(`${name}: fades match the page`, strips.length === 0, strips.join());
  // Gemini fades its first render into the next, so an early shot shows both.
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${artifacts}live-${name.replace(/\W+/g, '-')}.png` });

  // Survives only if the page isn't reloaded.
  await page.evaluate(() => { window.__marker = true; });
  return m;
}

const run = async (name, task) => {
  try { await task(); } catch (e) { t.note(`${name}: skipped, ${e.message.split('\n')[0]}`); }
};

const GPT = '[data-assistant-markdown-root]';
const ANGULAR = ':is(model-response, share-turn-viewer) .markdown';
const REACT = '[data-model-response-turn-id]';
const pages = [];
const sharesOnly = process.argv.includes('--shares-only');
await Promise.all([
  !sharesOnly && run('ChatGPT chat', async () => {
    const { page, streaming } = await chat('https://chatgpt.com/', '[contenteditable="true"], textarea', GPT);
    t.check('ChatGPT chat: styled while streaming', streaming === '23px', streaming);
    await verify('ChatGPT chat', page, GPT);
    pages.push(['ChatGPT chat', page, GPT]);
  }),
  run('ChatGPT share', async () => {
    const page = await open('https://chatgpt.com/share/69b1fc93-f360-8006-b8b7-22c3da639367', `${GPT} p`);
    await verify('ChatGPT share', page, GPT);
    pages.push(['ChatGPT share', page, GPT]);
  }),
  !sharesOnly && run('Gemini chat', async () => {
    const reply = `:is(${ANGULAR}, ${REACT})`;
    const { page, streaming } = await chat('https://gemini.google.com/app', '[contenteditable="true"][role="textbox"], textarea', reply);
    t.check('Gemini chat: styled while streaming', streaming === '23px', streaming);
    t.note(`Gemini chat served the ${(await page.$(REACT)) ? 'React' : 'Angular'} build`);
    await verify('Gemini chat', page, reply);
    pages.push(['Gemini chat', page, reply]);
  }),
  run('Gemini share', async () => {
    const reply = `:is(${ANGULAR}, ${REACT})`;
    const page = await open('https://gemini.google.com/share/dd0fba5a83c4', `${reply} p`);
    t.note(`Gemini share served the ${(await page.$(REACT)) ? 'React' : 'Angular'} build`);
    await verify('Gemini share', page, reply);
    pages.push(['Gemini share', page, reply]);
  }),
  run('Claude share', async () => {
    const reply = ':is(.standard-markdown, .progressive-markdown)';
    const page = await open('https://claude.ai/share/1f721c20-2499-4d23-b368-3ab57146d956', `${reply} p`);
    await verify('Claude share', page, reply);
    pages.push(['Claude share', page, reply]);
  }),
]);

// A light theme on these dark pages. Dark text and buttons at the edges are fine; dark strips are not.
await useTheme('Paper');
await Promise.all(pages.map(async ([name, page]) => {
  await page.waitForTimeout(600);
  const edges = await darkEdges(page);
  t.check(`${name}: a light theme reaches every edge`, Object.values(edges).every((n) => n < 20), JSON.stringify(edges));
  const faint = await faintText(page);
  t.check(`${name}: all text is readable on a light theme`, faint.length === 0, faint.join('\n      '));
  await page.screenshot({ path: `${artifacts}live-light-${name.replace(/\W+/g, '-')}.png` });
}));

await write({ ...(await read()), enabled: false });
for (const [name, page, prose] of pages) {
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${artifacts}live-native-${name.replace(/\W+/g, '-')}.png` });
  const m = await measure(page, prose);
  t.check(`${name}: switching off restores the site without a reload`, !m.p.font.startsWith('Charter') && m.body.bg !== 'rgb(25, 25, 25)' && (await page.evaluate(() => window.__marker)), JSON.stringify([m.p, m.body]));
}
await context.close();
t.finish();
