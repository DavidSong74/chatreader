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

**Shortcuts** are yours to choose; none are set at first. On the Shortcuts page, click a button and press the keys you want, for opening the popup or for turning chatreader on and off. They work while a ChatGPT, Gemini or Claude page has focus.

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

The extension asks for one permission, `storage`, and runs only on `chatgpt.com`, `gemini.google.com` and `claude.ai`. It makes no network requests, and never stores or sends conversation text. Custom CSS you write can load remote files if you put a URL in it.

## Develop

```sh
npm run dev         # rebuild on change
npm run typecheck
npm test            # unit tests
npm run test:e2e    # the built extension on recreated pages, in Chromium
npm run test:live   # the built extension on the real sites, signed out
```

The browser tests need Chromium once: `npx playwright install chromium`. Run `npm run build` before either of them.

- [How it works](docs/architecture.md)
- [What has been tested, and known limits](docs/compatibility.md)
- [Fixing it when a site changes](docs/troubleshooting.md)

## License

[MIT](LICENSE)
