import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  publicDir: 'public',
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'chatreader',
    description: 'A customizable reading layer for ChatGPT, Gemini and Claude. Local only.',
    // Site access comes solely from the content script's `matches`.
    permissions: ['storage'],
    // No default keys: people choose their own on the settings page. Listed so
    // the panel can also be given a browser-wide one at chrome://extensions/shortcuts.
    commands: { _execute_action: { description: 'Open the chatreader panel' } },
  },
});
