<img src="public/icon/icon.svg" width="64" height="64" alt="">

# chatreader

A Chrome extension that makes ChatGPT, Gemini and Claude comfortable to read. It restyles answers in place, so the conversation, the message box and every button keep working as before.

It opens with **Medium Dark**: Charter at 23px, 1.7 line height, a 720px column on `#191919`. That is only a starting point. Every font, size, color and margin can be changed, saved as a theme, and set separately for each site.

Free, no account, no tracking. Settings stay in your browser.

![A Gemini answer in Medium Dark](docs/images/medium-dark.png)

| Before | Paper theme |
| --- | --- |
| ![The same answer as Gemini shows it](docs/images/before.png) | ![The same answer in the Paper theme](docs/images/paper.png) |

## Install

You need Node 22 or later and a current version of Chrome or another Chromium browser.

```sh
git clone https://github.com/DavidSong74/chatreader.git
cd chatreader
npm install
npm run build
```

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Choose **Load unpacked** and select `.output/chrome-mv3`. On a Mac, press ⌘⇧. in the file picker to see the hidden folder.
3. Reload any ChatGPT, Gemini or Claude tab that was already open. This is needed only once.

After changing the code, run `npm run build` again, press the reload arrow on the extension's card, and reload the site.

## Use

<img src="docs/images/popup.png" width="300" align="right" alt="The popup">

**Popup** (toolbar icon): turn chatreader on or off everywhere or on this site, pick a theme, and set the font, size and width. **Native look** puts the site back. If the site has settings of its own, the popup changes those; otherwise it changes the shared ones.

**Side outline** shows a small stack of marks on the right edge of the chat. Hover or click to slide the outline into view. Move away to dismiss a hover preview. The panel skips animations when you prefer reduced motion. The brighter mark follows your reading position. Click a row to jump. In **All settings → Layout → Side outline**, choose Right, Left or Popup only. The toolbar popup still has its own **Outline** with a Refresh button.

![Expanded side outline in Medium Dark](docs/images/side-outline.png)

**Focus mode** hides the sidebar, header and message box in this tab. Press **Escape** on the chat page, use the same shortcut again or click **Exit focus** in the popup. Drafts stay in the message box. Navigating to another chat exits focus mode.

**Fullscreen** is optional. Turn on **Fullscreen in focus mode** in the toolbar popup or under **All settings → Layout** to hide the tabs and address bar too. The focus shortcut is the most direct way in. If the popup needs another click, choose **Enter fullscreen** on the chat. Leave with Escape or the same shortcut.

**Shortcuts** start unassigned. Go to **All settings → Shortcuts**, click **Set shortcut** and press the keys you want. They work on supported pages and in the popup.

- Open the popup, switch chatreader on or off, or toggle focus mode.
- Change text size by 1 px or column width by 40 px. Width keys leave full-width mode. These actions follow the popup's site overrides and respect the Typography and Layout switches.
- Cycle through all themes in menu order. Save any edits you want to keep as a theme first.

**An ! on the icon** means chatreader sees a possible answer but can’t recognize the layout. Reload the tab and check the popup. The [troubleshooting guide](docs/troubleshooting.md) explains the limits of this check.

<img src="docs/images/outline.png" width="300" alt="Outline showing a question and nested headings">

**All settings** opens the full page, with a live preview:

| Page | What it does |
| --- | --- |
| Themes | Medium Dark, Paper, Light Editorial and Native, plus your own. Save, duplicate, rename, export, delete |
| Typography, Colors, Layout | Every property. Each page has its own switch, so you can keep the type and leave the site's colors alone |
| Sites | Turn a site off, or give it its own settings |
| Custom CSS | Your own rules, for all sites or one |
| Shortcuts | Record your own keys |
| Backup | Export, import, reset |

![The Typography page with its live preview](docs/images/settings.png)

Sliders cover the useful range. The box beside each one takes any valid number, such as 60px text or a 1600px column. The font menu also accepts any font installed on your computer: choose the custom option and type its name.

In custom CSS, `$prose`, `$heading`, `$code` and `$user` stand for the right selector on each site:

```css
$prose p { hyphens: auto !important; }
```

## Privacy

The extension asks for one permission, `storage`, and runs only on `chatgpt.com`, `gemini.google.com` and `claude.ai`. The side markers track elements without reading their labels. Opening either outline reads short question and heading labels for display. They stay in memory inside the browser and are never saved. The self-check looks at page structure and sends only a yes/no warning to the extension worker. The extension makes no network requests. Custom CSS you write can load remote files if you put a URL in it.

## Develop

```sh
npm run dev         # rebuild on change
npm run typecheck
npm test            # unit tests
npm run test:e2e    # the built extension on recreated pages, in Chromium
npm run test:live   # the built extension on the real sites, signed out
node e2e/comet.mjs  # macOS only, checks the installed Comet with a temporary profile
```

The browser tests need Chromium once: `npx playwright install chromium`. Run `npm run build` before either of them.

- [How it works](docs/architecture.md)
- [What has been tested, and known limits](docs/compatibility.md)
- [Fixing it when a site changes](docs/troubleshooting.md)

## License

[MIT](LICENSE)
