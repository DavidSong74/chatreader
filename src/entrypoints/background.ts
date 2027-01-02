import { adapterFor } from '@/adapters';
import { createWindowFocus } from '@/engine/window-focus';
import { applyShortcut } from '@/settings/operations';
import { SHORTCUT_IDS } from '@/settings/shortcuts';
import { loadSettings, saveSettings } from '@/settings/storage';

export default defineBackground(() => {
  // Serialize read-modify-write so rapid presses don't overwrite one another.
  let edits = Promise.resolve();
  const focus = createWindowFocus();
  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    const tabId = sender.tab?.id;
    if (tabId === undefined || !sender.url || sender.frameId !== 0) return;
    const site = adapterFor(new URL(sender.url).hostname);
    if (!site) return;
    if (message?.type === 'chatreader:window' && sender.tab && typeof message.token === 'string') {
      const result = message.enter
        ? focus.enter(sender.tab.windowId, tabId, message.token, message.viewportHeight)
        : focus.leave(sender.tab.windowId, tabId, message.token);
      void result.then(reply);
      return true;
    }
    if (message?.type === 'chatreader:badge') {
      const text = message.warning ? '!' : '';
      void chrome.action.setBadgeBackgroundColor({ tabId, color: '#ab481e' });
      void chrome.action.setBadgeText({ tabId, text });
      void chrome.action.setTitle({ tabId, title: text ? `chatreader can’t recognize answers on ${site.label}` : 'chatreader' });
    }
    if (message?.type !== 'chatreader:shortcut' || !SHORTCUT_IDS.includes(message.id)) return;
    if (message.id === 'panel') return void openPanel(sender.tab?.windowId);
    edits = edits.then(async () => {
      const settings = await loadSettings();
      const next = applyShortcut(settings, site.id, message.id);
      if (next !== settings) await saveSettings(next);
    }).catch((error) => console.error('Could not apply shortcut', error));
  });
});

async function openPanel(windowId?: number) {
  try {
    await chrome.action.openPopup(windowId === undefined ? undefined : { windowId });
  } catch {
    // Older versions of Chrome won't open the panel for us.
    await chrome.runtime.openOptionsPage();
  }
}
