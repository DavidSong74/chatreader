// Regenerate the README images with the built extension and a local sample chat.
import { fileURLToPath } from 'node:url';
import { launch } from './browser.mjs';
import { FIXTURES } from './fixtures/pages.mjs';

const sample = FIXTURES.find((f) => f.id === 'chatgpt-signed-out');
const path = (name) => fileURLToPath(new URL(`../docs/images/${name}.png`, import.meta.url));
const { context, id, useTheme, write } = await launch({ deviceScaleFactor: 2 });
try {
  context.setDefaultTimeout(5000);
  await context.route(/^https?:/, (route) => route.request().url() === sample.url
    ? route.fulfill({ contentType: 'text/html', body: sample.html }) : route.abort());
  await write({ shortcuts: {
    focus: 'Alt+Shift+KeyF', nextTheme: 'Alt+Shift+KeyT',
    larger: 'Alt+Shift+ArrowUp', smaller: 'Alt+Shift+ArrowDown',
    wider: 'Alt+Shift+ArrowRight', narrower: 'Alt+Shift+ArrowLeft',
  } });
  const chat = await context.newPage();
  // Capture the open outline without racing its slide transition.
  await chat.emulateMedia({ reducedMotion: 'reduce' });
  await chat.setViewportSize({ width: 1440, height: 799 });
  await chat.goto(sample.url);
  // Keep the fixture's message structure. Replace its stress-test content and
  // placeholder bubble styling without touching the extension's styles.
  await chat.evaluate(() => {
    // Use the preview's body font and colors for the unthemed example.
    document.head.querySelector('style').textContent += `
      body { background: #212121; color: #ececec; font: 16px/1.6 system-ui, sans-serif }
      h1 { font-size: 24px; margin: 0 }
      h2 { font-size: 20px; margin-top: 24px }
      h3 { font-size: 18px; margin-top: 20px }
      p { margin: 12px 0 0 }`;
    document.querySelector('main').style.paddingTop = '38px';
    const bubble = document.querySelector('[data-user-message-bubble]');
    bubble.style.cssText = 'width:fit-content;margin:0 0 30px auto;padding:10px 19px;border-radius:22px;background:#303030';
    const prompt = bubble.querySelector('p');
    prompt.style.margin = '0';
    prompt.textContent = 'What makes a page easy to read?';
    document.querySelector('[data-assistant-reasoning-summary]').remove();
    document.querySelector('[data-assistant-markdown-root] section').innerHTML = `
      <h1>The shape of a page</h1>
      <p>Open a paperback and hold it next to your laptop. A single line on the screen can span the width of two printed pages. Now imagine following that line for a whole chapter.</p>
      <h2>Finding the right width</h2>
      <p>Try narrowing the column until you can move from the end of one line to the start of the next without losing your place.</p>
      <h2>Making room for pauses</h2>
      <p>The space <em>between</em> words and paragraphs does some of the work of punctuation. It tells you where to pause and where to pick up again.</p>
      <h3>Line height</h3><p>Give each line enough room to follow it across the page.</p>
      <h3>Paragraph spacing</h3><p>Leave a little more space when the thought changes.</p>
      <h3>Letter spacing</h3><p>Watch how the spaces within a word compare to the gaps between words.</p>
      <h2>Choosing a typeface</h2><p>Compare the same passage in two fonts at your usual reading distance.</p>
      <h3>Body text</h3><p>Try a familiar book face for longer essays.</p>
      <h3>Headings</h3><p>Scan the page quickly. Can you find the section you just read?</p>
      <h2>Reading after dark</h2><p>Try warm paper in the afternoon and a dark background in the evening.</p>
      <h2>A one-minute reading test</h2><p>Read the first paragraph again. What would you change?</p>`;
  });

  const rail = chat.locator('[data-chatreader-outline]');
  await rail.waitFor();
  await chat.keyboard.press('Alt+Shift+F');
  await chat.locator('.composer').waitFor({ state: 'hidden' });
  await rail.hover();
  await chat.screenshot({ path: path('side-outline'), clip: { x: 280, y: 0, width: 1160, height: 799 } });
  await chat.mouse.move(0, 0);
  await chat.keyboard.press('Alt+Shift+F');
  await chat.locator('.composer').waitFor();

  // Compare the same slice of the conversation with the sidebar out of frame.
  await chat.locator('nav').first().evaluate((el) => el.parentElement.remove());
  await chat.setViewportSize({ width: 900, height: 471 });
  const themes = [
    ['Native', 'before'], ['Paper', 'paper'],
    ['Light Editorial', 'light-editorial'], ['Medium Dark', 'medium-dark'],
  ];
  for (const [theme, file] of themes) {
    await useTheme(theme);
    await chat.screenshot({ path: path(file) });
  }

  // A popup opened in a test tab would otherwise point at itself.
  await chat.bringToFront();
  const tabId = await context.serviceWorkers()[0].evaluate(async () =>
    (await chrome.tabs.query({ active: true, currentWindow: true }))[0].id);
  const popup = await context.newPage();
  await popup.addInitScript((id) => { chrome.tabs.query = async () => [await chrome.tabs.get(id)]; }, tabId);
  await popup.setViewportSize({ width: 340, height: 600 });
  await popup.goto(`chrome-extension://${id}/popup.html`);
  await popup.getByRole('switch', { name: 'Fullscreen in focus mode' }).click();
  await popup.mouse.move(0, 0);
  await popup.locator('main').screenshot({ path: path('popup'), animations: 'disabled' });
  await popup.getByRole('button', { name: 'Outline' }).click();
  await popup.getByRole('button', { name: 'The shape of a page' }).waitFor();
  await popup.mouse.move(0, 0);
  await popup.locator('main').screenshot({ path: path('outline') });

  const settings = await context.newPage();
  await settings.setViewportSize({ width: 1480, height: 881 });
  await settings.goto(`chrome-extension://${id}/options.html#typography`);
  await settings.frameLocator('iframe').locator('.answer p').first().waitFor();
  for (const [tab, file] of [['Typography', 'settings'], ['Layout', 'layout'], ['Shortcuts', 'shortcuts']]) {
    await settings.getByRole('button', { name: tab, exact: true }).click();
    await settings.mouse.move(0, 0);
    await settings.screenshot({ path: path(file), animations: 'disabled' });
  }
} finally {
  await context.close();
}
