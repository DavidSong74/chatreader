import { adapterFor } from '@/adapters';
import { createEngine } from '@/engine/lifecycle';
import type { Settings } from '@/settings/schema';
import { listenForShortcuts, type Shortcuts } from '@/settings/shortcuts';
import { loadSettings, watchSettings } from '@/settings/storage';

export default defineContentScript({
  matches: ['https://chatgpt.com/*', 'https://gemini.google.com/*', 'https://claude.ai/*'],
  runAt: 'document_start',
  async main(ctx) {
    const adapter = adapterFor(location.hostname);
    if (!adapter) return;
    const engine = createEngine(adapter, document);

    let shortcuts: Shortcuts | undefined;
    const apply = (settings: Settings) => {
      shortcuts = settings.shortcuts;
      engine.apply(settings);
    };
    const unwatch = watchSettings(apply);
    const unlisten = listenForShortcuts(window, () => shortcuts, (id) => { void chrome.runtime.sendMessage(`chatreader:${id}`); });
    const onMessage = (message: unknown, _: unknown, reply: (r: unknown) => void) => {
      if (message === 'chatreader:status') reply(engine.status());
    };
    chrome.runtime.onMessage.addListener(onMessage);

    // Updating or removing the extension orphans this script; leave no trace.
    ctx.onInvalidated(() => {
      engine.dispose();
      unwatch();
      unlisten();
    });

    apply(await loadSettings());
  },
});
