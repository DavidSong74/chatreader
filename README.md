# <img src="public/icon/icon.svg" width="36" height="36" alt=""> chatreader

Read long answers in **ChatGPT, Gemini and Claude** with the type, spacing and colors you like. Jump between sections or hide the chat controls while you read. Everything happens in the original conversation.

Free and open source. No chatreader account, tracking or subscription.

[Install](#install) · [Compare themes](#compare-themes) · [Reading tools](#reading-tools) · [Customize](#customize) · [Troubleshooting](docs/troubleshooting.md)

![Medium Dark in focus mode with the side outline open and the current section highlighted](docs/images/side-outline.png)

*The built extension running in Chromium on a local sample conversation. The screenshots use invented text so you can compare the same passage across themes.*

## Install

Use Chrome or a Chromium browser such as Comet.

**If someone sent you a built ZIP**, extract the whole archive into a folder you can keep. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and choose the folder containing `manifest.json`. Refresh your chat tabs. Leave the `fonts` folder in place. No font installation is needed.

To update, exit focus mode, replace the contents of the same folder, click **Reload** on the chatreader card and refresh your chat tabs. Keeping the folder path preserves the settings of the unpacked extension.

**To build from source**, install Git and Node.js with npm. Node 26 is a good choice.

```sh
git clone https://github.com/DavidSong74/chatreader.git
cd chatreader
npm ci
npm run build
```

1. Open `chrome://extensions` or your browser’s **Manage extensions** page. Turn on **Developer mode**.
2. Click **Load unpacked** and select `.output/chrome-mv3` inside the cloned folder. On macOS, press **⌘⇧.** in the file picker to show hidden folders.
3. Reload any open ChatGPT, Gemini or Claude tabs. Pin **chatreader** from the Extensions menu for quick access.

To update a cloned copy, run `git pull --ff-only`, `npm ci` and `npm run build` in the same folder. Click **Reload** on the extension card, then refresh your chat tabs. Everyday changes to reading settings take effect immediately.

## Compare themes

**Medium Dark** is the default. It starts with 23 px Charter, a line height of 1.7 and a 720 px column on `#191919`. When Charter is missing from the computer, chatreader uses its bundled copy. **Paper** uses Source Serif 4 when Iowan Old Style is unavailable.

| Native · sample page styles | Medium Dark · 720 px |
| :--- | :--- |
| ![Sample page with its original sans-serif text](docs/images/before.png) | ![Large serif text and sans-serif headings on charcoal](docs/images/medium-dark.png) |
| **Paper · 660 px** | **Light Editorial · 680 px** |
| ![Serif headings and brown text on warm paper](docs/images/paper.png) | ![Dark text and sans-serif headings on white](docs/images/light-editorial.png) |

Open **chatreader** in the toolbar to switch themes or adjust the font, text size and column width. The top switch pauses chatreader everywhere. The switch beside the site name pauses it on that site alone. Both keep your settings.

**Reset to default** brings back Medium Dark with 23 px Charter and a 720 px column. If the site has its own theme or appearance edits, only that site resets. Otherwise the button resets the shared appearance. Saved themes, shortcuts and custom CSS stay intact. To use the site's original appearance, choose **Native** in the Theme menu.

## Reading tools

<p align="center">
  <img src="docs/images/popup.png" width="340" alt="Toolbar popup with Medium Dark selected and optional fullscreen enabled">
  &nbsp;
  <img src="docs/images/outline.png" width="340" alt="Popup outline with a question and nested answer headings">
</p>

### Jump to a section

Hover over the marks on the right edge of a chat. The outline slides out and highlights your current section. Click a question or heading to jump there, or move away to dismiss the preview. You can also click the marks to open the list. The animation respects reduced motion.

Under **Settings → Layout → Side outline**, choose **Right**, **Left** or **Popup only**. The toolbar’s **Outline** button works even when the marks are hidden. Use **Refresh** there to pick up new headings as an answer streams.

### Read in focus mode

Focus mode starts off. Choose **Focus mode** in the popup or use your shortcut to hide the sidebar, header and message box in the current tab. Your draft stays in place. The first time you enter focus mode, a four-second tip shows how to exit.

By default, focus mode also asks the browser to hide its **tabs and address bar**. To keep them visible, turn off **Fullscreen in focus mode** in the popup or under **Settings → Layout**. Updates keep your saved preference. If the browser asks for another click, choose **Enter fullscreen** on the page. Comet may take a moment to expand the window.

Press **Esc** on the page, repeat the shortcut or choose **Exit focus** to bring the controls back. Focus works with the Native theme and stays on when you follow a link to a section in the same chat. Switching conversations ends focus mode.

On Windows, chatreader asks Chrome to put the active window in fullscreen. Press **Esc** in the chat to restore the window. If the tabs stay visible, [F11 toggles Chrome fullscreen](https://support.google.com/chrome/answer/157179?hl=en).

<details>
<summary>See the outline and fullscreen settings</summary>

![Layout settings with the side outline on the right and fullscreen enabled](docs/images/layout.png)

</details>

### Set your shortcuts

Shortcuts start unassigned. In **Settings → Shortcuts**, click **Set shortcut** beside an action and press the keys you want. They work on supported pages and in the popup.

- Open the panel, toggle chatreader or enter and leave focus mode.
- Adjust text size by 1 px or column width by 40 px. The width keys leave full-width mode.
- Cycle through themes in menu order. Save edits you want to keep before switching.

If you pause chatreader globally, only the shortcut to turn it back on stays active. Turning off a site releases all chatreader shortcuts on that site.

<details>
<summary>See an example keyboard setup</summary>

![Example shortcuts using Option and Shift with F for focus, arrows for size and width, and T for the next theme](docs/images/shortcuts.png)

</details>

## Customize

Click the **Settings** gear at the bottom right of the popup to see a live preview. You can switch **Typography**, **Colors** and **Layout** on or off independently. For example, turn off Colors to keep the site’s palette while using your own type and spacing.

![Typography controls alongside a live preview of prose, headings, lists and a quotation](docs/images/settings.png)

- **Typography** lets you set body, heading, table and code styles separately. The **Included with chatreader** group offers Charter, Source Serif 4, Literata, Merriweather, Inter, Atkinson Hyperlegible and JetBrains Mono offline. The other groups show detected local fonts. You can also type a font name or enter an exact number beside a slider, even beyond its range.
- **Sites** lets you give one site its own theme or change a single setting. For example, choose **ChatGPT only** in Layout and widen the column. Gemini and Claude keep the shared width. Choose **Use shared** under Sites to remove the overrides.
- **Themes** lets you save your current look, duplicate a preset, reset edits or export a theme. **Restore native look everywhere** clears appearance overrides and switches off custom CSS.
- **Backup** exports settings, themes and custom CSS as JSON. Importing a theme adds it to your collection. A full restore checks the file and asks before replacing your settings. Imported CSS stays off until you review it and turn on **Apply custom CSS**.

<details>
<summary>Write custom CSS</summary>

In **Custom CSS**, choose all sites or just one. Use `$prose` for assistant answers, `$heading` for their headings, `$code` for code blocks and `$user` for your messages. For example, this rule enables automatic hyphenation in answer paragraphs.

```css
$prose p {
  hyphens: auto !important;
}
```

</details>

## Privacy and compatibility

chatreader requests the `storage` permission and runs only on `chatgpt.com`, `gemini.google.com` and `claude.ai`. Settings stay in your browser. The extension makes no network requests. URLs in custom CSS you add can load remote files. See the [privacy policy](PRIVACY.md) for details.

The side marks track page elements. Opening an outline reads short question and heading labels into memory for display. Chat text is never saved or sent by chatreader. To restore a window after fullscreen, chatreader temporarily records the tab ID, a session token, the previous window state and how fullscreen started.

An exclamation mark on the icon means the page appears to contain an answer that chatreader couldn’t recognize. Reload the chat and check the answer count in the popup. The check can miss partial layout changes. See [troubleshooting](docs/troubleshooting.md).

Public ChatGPT and Gemini chats have been tested with the extension. Live Claude testing was limited, and signed-in sessions remain unverified. See the [compatibility report](docs/compatibility.md) for the checks on each site and Comet.

## Development

After installation, run these commands from the project folder. Rebuild before running browser checks or capturing screenshots.

```sh
npm run dev                  # Watch for changes
npm run typecheck
npm test                     # Unit tests
npm run build
npm run zip                  # Make a ready-to-share Chrome ZIP in .output
npx playwright install chromium
npm run test:e2e             # Local browser checks
node e2e/windows.mjs         # Test the Windows path in a visible Chromium window
node e2e/screenshots.mjs     # Refresh README screenshots
node e2e/store.mjs           # Render and validate Chrome Web Store images
```

For public conversations only, run `npm run test:live -- --shares-only`. Running `npm run test:live` without that flag can submit a sample prompt. To check fullscreen on macOS with Comet installed, run `node e2e/comet.mjs` and leave the test window in front.

[Architecture](docs/architecture.md) · [Compatibility](docs/compatibility.md) · [Updating a site adapter](docs/troubleshooting.md#updating-an-adapter) · [Store listing assets](docs/store/) · [MIT license](LICENSE) · [Bundled font sources and licenses](public/fonts/)
