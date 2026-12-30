import { loadSettings, saveSettings } from '@/settings/storage';

/** Shortcuts are caught on the page, which has no way to open the panel itself. */
export default defineBackground(() => {
  chrome.runtime.onMessage.addListener((message: unknown, sender) => {
    if (message === 'chatreader:toggle') void toggle();
    if (message === 'chatreader:panel') void openPanel(sender.tab?.windowId);
  });
});

async function toggle() {
  const settings = await loadSettings();
  await saveSettings({ ...settings, enabled: !settings.enabled });
}

async function openPanel(windowId?: number) {
  try {
    await chrome.action.openPopup(windowId === undefined ? undefined : { windowId });
  } catch {
    // Older versions of Chrome won't open the panel for us.
    await chrome.runtime.openOptionsPage();
  }
}
