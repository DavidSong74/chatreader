import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  publicDir: 'public',
  modules: ['@wxt-dev/module-react'],
  hooks: {
    'build:publicAssets'(wxt, files) {
      files.push({ absoluteSrc: wxt.config.root + '/LICENSE', relativeDest: 'LICENSE.txt' });
    },
  },
  manifest: {
    name: 'chatreader',
    description: 'A customizable reading layer for ChatGPT, Gemini and Claude. Local only.',
    // Site access comes solely from the content script's `matches`.
    permissions: ['storage'],
    web_accessible_resources: [{
      resources: ['fonts/*.woff2'],
      matches: ['https://chatgpt.com/*', 'https://gemini.google.com/*', 'https://claude.ai/*'],
    }],
    // No default keys: people choose their own on the settings page. Listed so
    // the panel can also be given a browser-wide one at chrome://extensions/shortcuts.
    commands: { _execute_action: { description: 'Open the chatreader panel' } },
  },
});
