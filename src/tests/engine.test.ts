import { describe, expect, it } from 'vitest';
import { ADAPTERS, adapterFor } from '@/adapters';
import { chatgpt } from '@/adapters/chatgpt';
import { readingFont } from '@/engine/bundled-fonts';
import { buildStylesheet, expandCustomCss } from '@/engine/stylesheet';
import { BUILT_IN_PRESETS, mediumDark } from '@/settings/presets';

const native = BUILT_IN_PRESETS.find((p) => p.id === 'native')!.appearance;

describe('offline fonts', () => {
  it('preserves the first choice of existing presets and supplies a bundled fallback', () => {
    expect(readingFont(mediumDark.bodyFont)).toBe('Charter, "chatreader Charter", Georgia, "Times New Roman", serif');
    expect(readingFont('"Iowan Old Style", serif')).toBe('"Iowan Old Style", "chatreader Source Serif 4", serif');
    expect(readingFont('"Inter", sans-serif')).toBe('"chatreader Inter", "Inter", sans-serif');
  });

  it('leaves custom families and commas inside quotes alone', () => {
    for (const stack of ['"Charter, Custom", serif', 'Arial, Inter', 'ui-monospace, monospace']) {
      expect(readingFont(stack)).toBe(stack);
    }
  });
});

describe('adapters', () => {
  it('match the supported hosts and nothing else', () => {
    expect(adapterFor('chatgpt.com')?.id).toBe('chatgpt');
    expect(adapterFor('gemini.google.com')?.id).toBe('gemini');
    expect(adapterFor('claude.ai')?.id).toBe('claude');
    expect(adapterFor('evilclaude.ai')).toBeUndefined();
  });
});

describe.each(ADAPTERS.map((a) => [a.id, a] as const))('stylesheet for %s', (_, adapter) => {
  const css = buildStylesheet(adapter, mediumDark);
  const rules = css.split('\n');

  it('is empty for the native look', () => {
    expect(buildStylesheet(adapter, native)).toBe('');
  });

  it('is balanced and scoped, with no universal or bare element rules', () => {
    expect(css.split('{').length).toBe(css.split('}').length);
    expect(css).not.toContain('undefined');
    for (const rule of rules) {
      expect(rule).toMatch(/^html:root/);
      expect(rule).not.toMatch(/^html:root body \*|body :is\((p|div|span)/);
    }
  });

  it('writes values once, as tokens', () => {
    const [tokens, ...rest] = rules;
    expect(tokens).toContain('--cr-body-size: 23px;');
    expect(tokens).toContain('--cr-gap: 33.35px;');
    expect(rest.join('')).not.toMatch(/23px|720px|#191919|Charter/);
  });

  it('emits only the groups that are on', () => {
    const only = (on: object) => buildStylesheet(adapter, { ...native, ...on });
    expect(only({ typographyOn: true })).not.toMatch(/background-color|max-width/);
    expect(only({ typographyOn: true })).not.toMatch(/--cr-(background|text|secondary):/);
    expect(only({ colorsOn: true })).not.toMatch(/font-size:|max-width/);
    expect(only({ layoutOn: true })).not.toMatch(/font-size:|background-color/);
  });

  it('expands shorthands in custom CSS and leaves the rest alone', () => {
    const out = expandCustomCss(adapter, '$prose p { color: red } .price::after { content: "$prosecco $5" }');
    expect(out).toContain('html:root body :is(');
    expect(out).toContain('"$prosecco $5"');
  });
});

describe('code tokens colored by a script', () => {
  const css = (codeBackground: string) => buildStylesheet(chatgpt, { ...mediumDark, codeBackground });
  it('are darkened on light code blocks and lightened on dark ones', () => {
    expect(css('#eadfc6')).toContain('oklch(from var(--x-color) min(l, 0.45) c h)');
    expect(css('#242424')).toContain('oklch(from var(--x-color) max(l, 0.65) c h)');
  });
  it('go by the page when the code background is see-through', () => {
    expect(css('rgba(255, 255, 255, 0.08)')).toContain('max(l, 0.65)');
  });
  it('leave plain code readable on a block unlike the page', () => {
    expect(css('#eadfc6')).toContain('color: #242424');
    expect(css('#242424')).not.toContain('color: #242424');
  });
});
