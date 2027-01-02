# Chrome Web Store listing

The [English description](description.txt) accompanies the title and summary in the extension package. The suggested category is **Accessibility** for the reading controls, keyboard shortcuts and outline. See [Chrome’s category guide](https://developer.chrome.com/docs/webstore/best-practices#choose-your-extensions-category-well).

| Field | File or URL |
| --- | --- |
| Store icon · 128 × 128 | [icon-128.png](icon-128.png) |
| Screenshot 1 · Reading with the popup | [01-reading.png](01-reading.png) |
| Screenshot 2 · Outline in Paper | [02-outline.png](02-outline.png) |
| Screenshot 3 · Typography and live preview | [03-typography.png](03-typography.png) |
| Screenshot 4 · Tables and code | [04-tables-and-code.png](04-tables-and-code.png) |
| Screenshot 5 · Themes | [05-themes.png](05-themes.png) |
| Small promo tile · 440 × 280 | [promo-small.png](promo-small.png) |
| Marquee promo tile · 1400 × 560 | [promo-marquee.png](promo-marquee.png) |
| Homepage | <https://github.com/DavidSong74/chatreader> |
| Support | <https://github.com/DavidSong74/chatreader/issues> |
| Privacy policy | <https://github.com/DavidSong74/chatreader/blob/main/PRIVACY.md> |

## Reproducing the images

After the [development setup](../../README.md#development), run these commands from the project root.

```sh
npm run build
node e2e/store.mjs
```

The script runs the built extension in Chromium. It uses invented text in a local chat fixture and the extension’s own settings page. The first image places the actual popup at its normal width over a capture of the chat it controls. No personal conversation or account is used.

All five screenshots are 1280 × 800. The script checks the dimensions and PNG color format of every image against [Chrome’s image guidelines](https://developer.chrome.com/docs/webstore/images). The screenshots and tiles use 24-bit RGB. The store icon has transparent padding. Review the captures visually after regenerating them, as system fonts can vary.
