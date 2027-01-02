/** WOFF2 files supplied with the extension. A range denotes a variable font. */
const families = {
  'Charter': ['400', '700'],
  'Source Serif 4': ['200 900'],
  'Literata': ['200 900'],
  'Merriweather': ['300 900'],
  'Inter': ['100 900'],
  'Atkinson Hyperlegible': ['400', '700'],
  'JetBrains Mono': ['100 800'],
};
export const bundledNames = Object.keys(families);
const alias = (name: string) => 'chatreader ' + name;

/** Keep the saved stack portable and leave unrelated site fonts untouched. */
export function readingFont(stack: string): string {
  const match = /^\s*(?:"([^"]+)"|'([^']+)'|([^,'"]+?))\s*(?=,|$)/.exec(stack);
  if (!match) return stack;
  const first = match[0].trim();
  const family = match[1] ?? match[2] ?? match[3]!;
  // Keep the original Mac presets where those fonts are available.
  if (family === 'Iowan Old Style') return stack.replace(first, `${first}, "${alias('Source Serif 4')}"`);
  const bundled = bundledNames.find((name) => name.toLowerCase() === family.toLowerCase());
  if (!bundled) return stack;
  const file = `"${alias(bundled)}"`;
  return stack.replace(first, bundled === 'Charter' ? `${first}, ${file}` : `${file}, ${first}`);
}

/** Use a removable sheet so font rules and layout are restored together.
 * The browser loads only faces used by text. */
export function bundledFontCss(): string {
  const faces: string[] = [];
  for (const [name, weights] of Object.entries(families)) {
    const slug = name.toLowerCase().replaceAll(' ', '-');
    for (const weight of weights) {
      for (const style of ['normal', 'italic']) {
        const file = `${slug}-${weight.includes(' ') ? 'wght' : weight}-${style}.woff2`;
        const url = chrome.runtime.getURL('fonts/' + file);
        faces.push(`@font-face {
          font-family: "${alias(name)}"; src: url("${url}") format("woff2");
          font-style: ${style}; font-weight: ${weight}; font-display: swap;
        }`);
      }
    }
  }
  return faces.join('\n');
}

export function createFontSheet(): CSSStyleSheet {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(bundledFontCss());
  return sheet;
}
