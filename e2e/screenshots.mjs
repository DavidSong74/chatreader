// Regenerate the README images with the built extension and a local sample chat.
import { fileURLToPath } from 'node:url';
import { launch } from './browser.mjs';
import { showReadingSample } from './fixtures/reading.mjs';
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
  await showReadingSample(chat);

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
