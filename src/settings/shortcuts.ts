/** Shortcuts people choose themselves, kept as "Alt+Shift+KeyR". */
export const SHORTCUT_LABELS = {
  panel: 'Open the panel',
  toggle: 'Turn chatreader on or off',
  focus: 'Toggle focus mode',
  larger: 'Increase text size',
  smaller: 'Decrease text size',
  wider: 'Widen the column',
  narrower: 'Narrow the column',
  nextTheme: 'Next theme',
};
export type ShortcutId = keyof typeof SHORTCUT_LABELS;
export const SHORTCUT_IDS = Object.keys(SHORTCUT_LABELS) as ShortcutId[];
export type Shortcuts = Record<ShortcutId, string | null>;

export function readShortcuts(input: Record<string, unknown> = {}): Shortcuts {
  const shortcuts = {} as Shortcuts;
  const seen = new Set<string>();
  for (const id of SHORTCUT_IDS) {
    const key = input[id];
    shortcuts[id] = isShortcut(key) && !seen.has(key) ? key : null;
    if (shortcuts[id]) seen.add(shortcuts[id]);
  }
  return shortcuts;
}

const MODIFIERS = ['Ctrl', 'Alt', 'Shift', 'Meta'] as const;

type Keys = Pick<KeyboardEvent, 'code' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey'>;

/**
 * The combination being pressed, or null while it is only modifiers. Uses the
 * physical key, because Option on a Mac turns letters into symbols.
 */
export function comboOf(e: Keys): string | null {
  if (!e.code || /^(Control|Alt|Shift|Meta|OS|Fn|CapsLock)/.test(e.code)) return null;
  const held = [e.ctrlKey, e.altKey, e.shiftKey, e.metaKey];
  return [...MODIFIERS.filter((_, i) => held[i]), e.code].join('+');
}

/** Refuses anything people type: it needs Control, Option or Command, or a function key. */
export function isShortcut(v: unknown): v is string {
  if (typeof v !== 'string') return false;
  const parts = v.split('+');
  const code = parts.pop()!;
  const held = MODIFIERS.filter((m) => parts.includes(m));
  if (held.join() !== parts.join() || !/^[A-Z][A-Za-z0-9]*$/.test(code)) return false;
  return /^F\d{1,2}$/.test(code) || held.some((m) => m !== 'Shift');
}

const MAC: Record<string, string> = { Ctrl: '⌃', Alt: '⌥', Shift: '⇧', Meta: '⌘' };
const KEYS: Record<string, string> = {
  Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\',
  Minus: '-', Equal: '=', Backquote: '`', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
};

export function describeShortcut(combo: string, mac: boolean): string {
  const parts = combo.split('+');
  const code = parts.pop()!;
  const key = KEYS[code] ?? code.replace(/^(Key|Digit)/, '');
  return mac ? parts.map((p) => MAC[p]).join('') + key : [...parts.map((p) => (p === 'Meta' ? 'Win' : p)), key].join('+');
}

/** Runs an action when its shortcut is pressed. Returns a function that stops listening. */
export function listenForShortcuts(target: Window, current: () => Partial<Shortcuts> | undefined, run: (id: ShortcutId) => void, canFocus: () => boolean): () => void {
  const onKey = (e: KeyboardEvent) => {
    if (e.repeat || e.isComposing || !e.isTrusted) return;
    const shortcuts = current();
    const combo = comboOf(e);
    const id = combo && shortcuts && SHORTCUT_IDS.find((k) => shortcuts[k] === combo);
    if (!id || (id === 'focus' && !canFocus())) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    run(id);
  };
  target.addEventListener('keydown', onKey, true);
  return () => target.removeEventListener('keydown', onKey, true);
}
