import { adapterFor } from '@/adapters';
import { createEngine } from '@/engine/lifecycle';
import { availableShortcuts } from '@/settings/operations';
import type { Settings } from '@/settings/schema';
import { listenForShortcuts, type Shortcuts } from '@/settings/shortcuts';
import { loadSettings, watchSettings } from '@/settings/storage';

export default defineContentScript({
  matches: ['https://chatgpt.com/*', 'https://gemini.google.com/*', 'https://claude.ai/*'],
  runAt: 'document_start',
  async main(ctx) {
    const adapter = adapterFor(location.hostname);
    if (!adapter) return;
    const engine = createEngine(adapter, document, (warning) => {
      if (ctx.isValid) void chrome.runtime.sendMessage({ type: 'chatreader:badge', warning });
    });

    let shortcuts: Partial<Shortcuts> | undefined;
    const apply = (settings: Settings) => {
      shortcuts = availableShortcuts(settings, adapter.id);
      engine.apply(settings);
    };
    const unwatch = watchSettings(apply);
    const unlisten = listenForShortcuts(window, () => ctx.isValid ? shortcuts : undefined, (id) => {
      if (id === 'focus') engine.toggleFocus();
      else void chrome.runtime.sendMessage({ type: 'chatreader:shortcut', id });
    }, engine.canToggleFocus);
    const onMessage = (message: unknown, _: unknown, reply: (r: unknown) => void) => {
      if (message === 'chatreader:status') reply(engine.status());
      if (message === 'chatreader:fullscreen') reply(engine.enterFullscreen());
      if (message === 'chatreader:focus') reply(engine.toggleFocus());
      if (typeof message === 'object' && message && 'type' in message) {
        if (message.type === 'chatreader:focus' && 'fullscreen' in message && typeof message.fullscreen === 'boolean') {
          reply(engine.toggleFocus(message.fullscreen));
        }
        if (message.type === 'chatreader:window-exit' && 'token' in message && typeof message.token === 'string') {
          engine.windowExited(message.token);
        }
      }
      if (message === 'chatreader:outline') reply(engine.outline());
      if (typeof message === 'object' && message && 'jump' in message && typeof message.jump === 'string') {
        reply(engine.jump(message.jump));
      }
    };
    chrome.runtime.onMessage.addListener(onMessage);

    ctx.onInvalidated(() => {
      engine.dispose();
      unwatch();
      unlisten();
      if (chrome.runtime?.id) chrome.runtime.onMessage.removeListener(onMessage);
    });

    const initial = await loadSettings();
    if (ctx.isValid && !shortcuts) apply(initial);
  },
});
