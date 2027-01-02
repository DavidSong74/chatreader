# Compatibility

Checked on 30 and 31 December 2026, with additional checks on 1 January 2027. "Extension, live" means the built extension ran on the real site. "CSS, live" means the same generated stylesheet was attached by hand to the real page, because Cloudflare turns away the automated browser there. "Recreated" means a local page built from the site's published structure.

| Site and build | Extension, live | CSS, live | Recreated |
| --- | --- | --- | --- |
| ChatGPT, signed out: shared chat | Yes | | Yes |
| ChatGPT, signed out: new chat, while streaming | No (Cloudflare) | Yes | Yes |
| ChatGPT, signed in: 2026 app | **No** | **No** | Yes, from published reports |
| ChatGPT, older markup | **No** | **No** | Yes, from published reports |
| Gemini, Angular: new chat, while streaming | Yes | | Yes |
| Gemini, Angular: shared chat | Yes | | Yes |
| Gemini, React: shared chat; new chat, while streaming | Yes | | Yes |
| Claude, shared chat | No (Cloudflare) | Yes | Yes |
| Claude, signed in | **No** | **No** | Yes, from published reports |
| Claude, older markup | **No** | **No** | Yes, from published reports |

**No signed-in page has been tested on any site.** If you use one and something looks native, see [troubleshooting](troubleshooting.md).

Light themes (Paper, Light Editorial) on a site in dark mode:

| Site | Result |
| --- | --- |
| ChatGPT shared chat; Gemini, both builds | Checked live with the extension: the color reaches every edge and all text is readable |
| Claude | Checked with Claude's real stylesheets on a copy of its app frame, not on a signed-in page |
| ChatGPT, signed in | Recreated page only |

The live Claude chat had paragraphs, lists and code, but no headings, tables or quotes. Those are covered only by the recreated page.

## Reading tools in 1.1

Tested Outline and Focus mode in Chromium on public ChatGPT and Gemini share pages. Questions and headings appeared, jumping worked, and the visible page controls disappeared and returned. Claude's public answer did not load. Tests on seven recreated pages cover these tools, including preserving drafts. Shortcut edits and simulated layout changes were checked locally. Signed-in sessions remain unverified.

## Side outline and fullscreen in 1.2

On public ChatGPT and Gemini share pages, the new side outline expanded on hover and the focus shortcut entered and left document fullscreen in Chromium. The Claude share page did not load. The local fixture suite also covers moving the outline, jumping to sections, keyboard use, streaming, fullscreen fallback, and preserving a pre-existing fullscreen session. Signed-in sessions remain unverified.

## Comet and outline motion in 1.2.1

On macOS with Comet 159, the extension ran on a recreated chat in a disposable profile. The browser controls occupied 90 pixels before Control+F, zero in fullscreen focus mode and 90 again after Escape. The composer returned as well. Chromium fixture tests check slide-in, slide-out, rapid re-entry and reduced motion.

## Version 1.2.2

On 1 January 2027, 25 checks passed on public ChatGPT and Gemini share pages. These included Medium Dark, Paper and disabling without a reload. Claude returned no recognizable answer before the timeout. Signed-in sessions remain unverified.

On macOS, the Comet test measured 90 pixels of browser controls before focus, zero during fullscreen and 90 again after Escape. The test uses a local conversation and keeps the disposable window in front. A background window can keep its browser controls.

Local Chromium tests cover same-chat history changes, switching conversations, Native focus, late site theme changes, the ChatGPT sidebar, keyboard shortcuts while disabled, invalid fonts and incomplete backups.

## Version 1.2.3

The Windows path was exercised in a visible Chromium window on macOS with the platform string set to Win32 and the page Fullscreen API disabled. The browser controls measured 87 pixels before focus, zero during reading and 87 again after Escape. The test also checks external fullscreen exit, switching tabs and preserving a window already in fullscreen. Run `node e2e/windows.mjs` on Windows to use the actual platform. Native Windows Chrome remains unverified.

On local fixtures for each of the three sites, Chromium loaded all 18 bundled font files with a page policy blocking web fonts. The browser reported using glyphs from packaged Charter when the system face was excluded. The preview, the font menu and removal of the font sheet on disable were also tested.

## Version 1.2.4

In a fresh Chromium profile, the packaged extension started with focus mode off and its fullscreen preference on. Two profiles upgraded in place from the 1.2.3 ZIP retained all their saved settings, including one fullscreen opt-in and one opt-out. Local chat tests covered the four-second Esc hint, the fallback fullscreen button, and keeping the hint dismissed across tabs and restarts.

On macOS, browser controls disappeared during focus and returned after Esc in both Comet and Chromium. The Chromium test used the Windows path with an emulated Win32 platform. Native Windows Chrome and live signed-in conversations remain unverified.

### Checking a signed-in conversation

After building and installing Playwright Chromium, run one command per site in a terminal.

```sh
node e2e/signed-in.mjs chatgpt
node e2e/signed-in.mjs gemini
node e2e/signed-in.mjs claude
```

Each run opens a temporary browser profile with chatreader paused. Sign in directly in that browser and open a sample conversation in the original tab. Choose a finished answer with a paragraph and a visible question. Press Enter in the terminal. The check verifies answer detection, the side outline, live text resizing and removal of the extension styles. It sends no prompts and records no screenshots or chat text. A pass applies only to the page you selected.

Run `node e2e/signed-in.mjs --fixtures` to exercise the same checks against the local samples without an account.

## Known limits

- Leave fullscreen before reloading or updating the extension. Reloading clears its record of which window to restore. You can still exit fullscreen through the browser's View menu.

- The browser decides which controls disappear in fullscreen. A page cannot individually hide its browser's tab strip. When fullscreen is unavailable, regular focus mode still works.

- Outline can only list questions and headings the site has loaded. Bold paragraphs are not headings.
- Focus mode may leave controls visible on an unfamiliar layout. It exits when the URL path changes, including when a site assigns a new chat its first permanent URL. Changes to the query, fragment or history state alone keep focus active.
- The warning needs evidence of an answer. It can miss a redesign that removes all known turn markers, a partial failure affecting only some replies, or a style change that leaves markup intact.

- Seven families are bundled. Other named fonts depend on local installation. The Fontsource files include Latin characters. Other scripts use the next suitable font in the stack or the system fallback. Paper uses Source Serif 4 if Iowan Old Style is missing.
- Tabs open before the extension was installed or updated need one reload.
- Deep Research reports, Canvas, artifacts and other side panels keep their own look. So do citations, cards, charts and code syntax colors. A light theme on a dark site switches the site to its light mode, so its colors suit the page. Gemini and signed-out ChatGPT don't adapt their code colors, so chatreader darkens or lightens them. Claude's code colors on a light theme haven't been checked.
- If you hide the sidebar, bring it back from chatreader's Layout page. The site's own button won't show it.
- Inline code scales with the text, at 0.8 of its size. Only code blocks use the 15px size.
- Below about 760px wide, the column fills the window minus your margins.
- Shortcuts work only while a ChatGPT, Gemini or Claude page or the popup has focus. Chrome keeps some combinations, such as ⌘T and ⌘W, for itself.
- Gemini's React build has no switch for light mode, so its light colors are listed in `gemini-palette.ts` by hashed variable names. If Google renames them, light themes there will show dark parts until the list is updated.
- Chrome and other Chromium browsers only.

## Sources for the builds not seen live

[Clio](https://github.com/martymcenroe/Clio/pull/401) and [Margin](https://github.com/fakitson/Margin/pull/1) (ChatGPT 2026 app), [obsidian-AI-exporter](https://github.com/sho7650/obsidian-AI-exporter/issues/638) (Gemini React), [decant](https://github.com/Covai-Labs/decant/pull/50), [image-use](https://github.com/leeguooooo/image-use/pull/42), and [Claude.ai-CSS-fixes](https://github.com/danslabs/Claude.ai-CSS-fixes) (Claude). For light and dark modes: [ophel](https://github.com/urzeye/ophel), [voyager](https://github.com/voyager-crew/voyager), [CodexPlusPlus](https://github.com/BigPizzaV3/CodexPlusPlus), [code-codex](https://github.com/Rice-dog/code-codex) and [chatgpt-exporter](https://github.com/pionxzh/chatgpt-exporter).

They were used to learn page structure; no code was copied.
