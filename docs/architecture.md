# How it works

chatreader turns settings into CSS and attaches it to the page. It leaves conversation content untouched. The side outline and temporary fullscreen button each use an isolated shadow root outside the transcript.

```
settings (chrome.storage.local)
   │  resolve: active theme + shared edits + this site's edits
   ▼
appearance ──► design tokens (--cr-*) ─┐
                                       ├─► stylesheet ─► document.adoptedStyleSheets
adapter (this site's selectors) ───────┘
```

| Folder | Role |
| --- | --- |
| `src/settings` | What can be set. `schema.ts` lists every field once; defaults, validation and controls all read from it. `operations.ts` holds every change as a pure function |
| `src/adapters` | What each site looks like inside. Data only, no logic |
| `src/engine` | Builds the CSS and attaches or removes it |
| `src/components`, `src/entrypoints` | Popup, settings page, content script, and a background script that serializes shortcut edits and manages per-tab badges |

## Decisions

**Constructed stylesheets, not `<style>` tags.** They leave the DOM alone, so they can't break a site's hydration, and they come last in the cascade. Removing them restores the site exactly, without a reload. If a site replaces its sheet list, chatreader reattaches after navigation or when the tab becomes visible.

**Outline on demand.** The popup asks the content script for short labels from the same user bubbles and heading selectors used for styling. It renders labels as plain text. A weak map assigns random IDs to DOM elements. The jump handler checks that the chosen element still exists, so a new message inserted earlier cannot redirect a jump. Closing the popup drops its list.

**Side outline.** A filtered observer refreshes the list of elements when question bubbles or headings arrive or disappear. Nested scrolling updates the current mark with a binary search on the next animation frame. Only opening the panel reads labels, and closing it removes the rows. The display condenses long conversations into at most 64 marks while keeping all the loaded sections in the list.

**Focus mode belongs to one document.** An extra constructed sheet hides the adapter's sidebar and page controls. The composer stays mounted. Escape, a change of URL path and disabling the extension detach the sheet. The optional fullscreen preference uses the Fullscreen API during a user gesture. If the popup cannot transfer the gesture, a temporary button lets the user confirm in the chat. The extension releases only fullscreen it requested. The preference persists, while each focus session stays in memory.

**Comet fallback.** If the document reports fullscreen but the browser still takes up at least 60 pixels above or below the page after 750 ms, the worker checks zoom and window state. It can request window fullscreen only for the active tab of a focused normal or maximized window. A tab ID, a random token and the previous window state live in extension session storage until exit. The worker checks ownership before restoring the window on exit, tab switch, detachment or closure.

**Self-check.** CSS styles streamed text automatically. A separate observer watches structural changes and selected attributes while styling is enabled. After a pause, the check compares independent assistant turn markers with the recognized prose selectors, without reading text. Two failed checks trigger a tab-specific badge. Recovery, navigation or disabling styling clears it.

**The site's light or dark mode follows the theme.** Paper on a site in dark mode would leave dark menus, edges and code, so chatreader switches the mode attribute on `<html>` or `<body>`, remembers what the site had, and puts it back afterwards. ChatGPT and Claude repeat the mode on elements inside the page. Those copies are switched too, and only while theme and site disagree does an observer look for new ones, at most once per frame. It reads that attribute, never text.

**Code colors keep their hue.** Some builds use one palette for code in both modes, or pick it in a script. Their token colors are kept, with the lightness limited to suit the code background.

**Shortcuts are listened for on the page.** Chrome doesn't let an extension change its own `commands`, so a shortcut recorded in the settings has to be a key listener in the content script. It compares each key press with the saved combination and keeps nothing.

**Every known build at once.** Sites serve several versions of their page, sometimes alternating between loads. An adapter lists the selectors of all of them; those that match nothing do nothing.

**Scoped to answers.** Each rule starts from the adapter's `prose` selectors and skips its `widgets` (citations, tool output, cards, buttons). Color rules also cover the page surfaces listed in `canvas`.

**Top margins only.** Sites lay text out in blocks, flex columns and grids. Margins collapse only in the first, so spacing that uses one side is the same in all three.

**Custom CSS has its own sheet.** A mistake in it can't damage the generated rules.

**Values are checked on the way in.** Stored and imported settings go through `validate.ts`. Text that could end a CSS declaration or load a file is refused in fonts and colors.

**A full restore requires confirmation.** Existing storage can recover a missing field with a default. Imports first migrate known older exports, then reject backups that would lose values during validation. A confirmed restore keeps imported CSS inactive until the user turns it on.

## Adding things

- **A setting:** add it to `FIELDS` in `schema.ts` and to each theme in `presets.ts`, give it a token in `design-tokens.ts`, use the token in `stylesheet.ts`, and list it on its page in `options/main.tsx`.
- **A site:** add an adapter, include it in `adapters/index.ts`, add its id in `schema.ts` and its address in `entrypoints/content.ts`, then add a page to `e2e/fixtures/pages.mjs`.
