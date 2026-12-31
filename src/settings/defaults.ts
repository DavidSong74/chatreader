import { readShortcuts } from './shortcuts';
import { DEFAULT_PRESET_ID, mediumDark } from './presets';
import type { PlatformSettings, Settings } from './schema';

const platform = (): PlatformSettings => ({ enabled: true, presetId: null, overrides: {}, customCss: '' });

export const createDefaults = (): Settings => ({
  version: 1,
  enabled: true,
  activePresetId: DEFAULT_PRESET_ID,
  appearance: { ...mediumDark },
  customPresets: [],
  platforms: { chatgpt: platform(), gemini: platform(), claude: platform() },
  customCssOn: true,
  customCss: '',
  outlineSide: 'right',
  fullscreenFocus: false,
  shortcuts: readShortcuts(),
});
