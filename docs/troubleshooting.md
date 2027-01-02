# When something looks wrong

**Nothing is styled.** Reload the tab. Open the popup: it should name the site and count the answers on the page.

- "Not a supported page": the extension isn't running there. Check that it's enabled in `chrome://extensions`, then reload the tab.
- "No answers recognized on this page", in a chat that has answers: the site changed its markup. See below.
- Answers are counted but look native: check the switches in the popup and on the Typography, Colors and Layout pages.

**An ! appears on the icon.** The page has answer-like blocks but no recognized prose after two checks. Reload the chat. If it persists on a finished answer, inspect the surrounding message and update the adapter. Empty chats and loading screens normally stay quiet. A missing warning does not prove that every element is styled correctly.

**The side outline is missing.** Check Settings → Layout → Side outline. Select Left or Right, use a theme other than Native and open a chat with questions or headings. The toolbar popup still offers Outline when the side markers are off.

**Tabs stay visible in focus mode.** Check **Fullscreen in focus mode** in the popup. It's on for new installs starting with 1.2.4. Updates keep your saved preference. If you just turned it on, exit focus mode and enter it again. If **Enter fullscreen** appears, click it in the chat. On Windows, check that `chrome://extensions` shows chatreader 1.2.3 or newer. You can also press [F11](https://support.google.com/chrome/answer/157179?hl=en) to enter or exit Chrome fullscreen manually. On Comet, allow a moment for the browser window to expand.

**A font is missing.** Extract the entire ZIP, including the `fonts` folder beside `manifest.json`. Reload chatreader and the chat tab. Select a font under **Included with chatreader**. Those fonts work offline. A font under **on this device** may be specific to that computer. If a saved theme displays “fallback”, choose a bundled font to get a consistent result.

**Focus mode is hiding the message box.** Press Escape on the page or choose Exit focus in the popup. If the sidebar stays hidden, check Layout → Hide sidebar.

**A shortcut does nothing.** Click the page first, since shortcuts need it to have focus. If it still fails, Chrome or macOS may use the combination: record another.

**One thing is off** (a black strip, a card in the wrong font). Turn off Typography, Colors and Layout one at a time to see which causes it. Custom CSS can fix it at once; the adapter is the lasting fix.

## Updating an adapter

1. Right-click a paragraph in an answer and choose **Inspect**. Walk up to the element that holds the whole answer and nothing else.
2. Pick something stable that identifies it. Prefer `data-*` attributes, `data-testid`, roles and custom element names. Avoid hashed classes such as `x1a2b3c`, which change with each release.
3. Try it in the console. It should give one match per answer, and none in your messages, the sidebar or the message box:

   ```js
   document.querySelectorAll('[data-your-selector]').length
   ```

4. Edit `src/adapters/chatgpt.ts`, `gemini.ts` or `claude.ts`. **Add** the new selector and keep the old ones; sites roll changes out gradually.

   | Symptom | List |
   | --- | --- |
   | Answers not styled | `prose`, and `builds` for the popup's count |
   | Width or centering ignored | `turns`: the element around one message. `threads`: the area around them all. `gutters`: site padding that makes the text narrower than you set |
   | A card, citation or tool row is restyled | `widgets` |
   | Bold or links in the wrong font | `inlineText`; also `plainText` for spans that only repeat the paragraph's font |
   | Code blocks | `codeBlocks` is the box, `codeText` the text. Unreadable token colors: `tokenColors`, or `tokenVariable` if they are set inline |
   | A strip or panel in the old background | `canvas`, `fades` for a gradient, or `variables` if the site uses a CSS variable; `colorScopes` for elements that set the variable again |
   | Dark parts left on a light theme | `scheme`: the attribute that holds the mode, and `nested` for copies of it. `modeVariables` if there is no attribute to switch |
   | Your message bubble | `userBubble`: the element that has the background; `bubbleFades` for a fade over a folded question |
   | Hiding the sidebar | `sidebar` |
   | Focus mode leaves a header or composer | `focusChrome` |
   | Self-check misses a changed answer | `assistantTurns` should identify outer turns independently of `prose` |

5. Update that site's page in `e2e/fixtures/pages.mjs` to the new structure, so the change stays tested.
6. Run `npm run build && npm test && npm run test:e2e`, then reload the extension and the site.

`npm run test:live` checks the real sites signed out and saves screenshots to `e2e/artifacts`. A page it can't reach is reported as skipped, not passed. ChatGPT's new chat and Claude are normally skipped, because Cloudflare blocks automated browsers.
