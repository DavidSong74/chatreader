import type { Adapter, ColorToken } from '@/adapters/types';
import { parseColor, schemeOf } from '@/settings/color';
import type { Appearance } from '@/settings/schema';
import { designTokens, wantedScheme } from './design-tokens';

/** The parts of an adapter that shape CSS. The live preview supplies its own. */
export type StyleTarget = Omit<Adapter, 'id' | 'label' | 'hosts' | 'builds' | 'scheme' | 'assistantTurns' | 'focusChrome'>;

/** Outranks single-class and single-attribute rules, including `!important` ones. */
const PREFIX = 'html:root body';

const is = (list: readonly string[]) => `:is(${list.join(', ')})`;
const important = (decls: Record<string, string>) =>
  Object.entries(decls).map(([k, v]) => `${k}: ${v} !important;`).join(' ');

/** Selectors for each part of a page, shared by the rules below and by custom CSS. */
export function selectorsFor(t: StyleTarget) {
  const prose = is(t.prose);
  const outside = (list: readonly string[]) => `:not(:where(${list.flatMap((s) => [s, `${s} *`]).join(', ')}))`;
  const keepOut = outside(t.widgets);
  /**
   * `parent` is spelled out as its own step on purpose. Inside :is() or :not(),
   * "li p" also matches an <li> *around* the answer, and ChatGPT wraps every
   * answer in one.
   */
  const inProse = (tags: string, extra = '', parent = '') =>
    `${PREFIX} ${prose}${parent && ` ${parent}`} :is(${tags})${extra}${keepOut}`;
  const notIn = (...parents: string[]) => `:not(:where(${parents.map((x) => `${prose} ${x} *`).join(', ')}))`;
  const notInTable = notIn('table');
  const notInCode = `:not(:where(${[...t.codeText, ...t.codeBlocks].map((s) => `${s} *`).join(', ')}))`;
  return {
    prose, inProse, notIn, notInTable, notInCode,
    text: inProse('p, li, dt, dd, blockquote', notInTable),
    headings: inProse('h1, h2, h3, h4, h5, h6'),
    inline: inProse(['strong', 'b', 'em', 'i', 'a', 'del', 's', 'u', 'mark', ...t.inlineText].join(', '), notInCode),
    links: inProse('a', notInCode),
    cells: inProse('th, td, caption'),
    cellText: inProse('p, li', '', 'table'),
    inlineCode: inProse('code, kbd, samp', notInCode),
    codeText: `${PREFIX} ${prose} ${is(t.codeText)}`,
    codeBlocks: `${PREFIX} ${prose} ${is(t.codeBlocks)}`,
    math: t.mathBlocks.length ? `${PREFIX} ${prose} ${is(t.mathBlocks)}` : '',
    turns: `${PREFIX} ${is(t.turns)}`,
    user: `${PREFIX} ${is(t.userBubble)}`,
  };
}

function typography(t: StyleTarget): string {
  const s = selectorsFor(t);
  const { inProse, notInTable } = s;
  const blocks = 'p, ul, ol, dl, blockquote, table, hr';
  const headings = 'h1, h2, h3, h4, h5, h6';
  const sizes = [['h1', '--cr-h1'], ['h2', '--cr-h2'], ['h3', '--cr-h3'], ['h4, h5, h6', '--cr-h4']] as const;
  const inherit = important({
    'font-family': 'inherit', 'font-size': 'inherit', 'line-height': 'inherit', 'letter-spacing': 'inherit',
  });

  // Vertical rhythm uses top margins only: the sites lay prose out in blocks,
  // flex columns and grids, and margins collapse in just the first of those.
  const rules = [
    `${s.text} { ${important({
      'font-family': 'var(--cr-body-font)', 'font-size': 'var(--cr-body-size)', 'font-weight': 'var(--cr-body-weight)',
      'line-height': 'var(--cr-line-height)', 'letter-spacing': 'var(--cr-tracking)',
      // Variable-font axes would silently override the chosen weight.
      'font-variation-settings': 'normal',
    })} }`,
    `${s.headings} { ${important({
      'font-family': 'var(--cr-heading-font)', 'font-weight': 'var(--cr-heading-weight)',
      'line-height': 'var(--cr-heading-line-height)', 'letter-spacing': 'var(--cr-heading-tracking)',
      'font-variation-settings': 'normal',
      'margin-block': 'calc(var(--cr-heading-before) * 1em) 0',
    })} }`,
    ...sizes.map(([tag, token]) => `${inProse(tag)} { ${important({ 'font-size': `var(${token})` })} }`),
    `${s.inline} { ${inherit} }`,
    t.plainText.length && `${inProse(t.plainText.join(', '), s.notInCode)} { ${important({ 'font-weight': 'inherit', 'font-variation-settings': 'normal' })} }`,
    // Google slants its own variable font instead, which no other font can follow.
    `${inProse('em, i')} { ${important({ 'font-style': 'italic', 'font-variation-settings': 'normal' })} }`,
    `${inProse('strong, b')} { ${important({ 'font-weight': 'bolder', 'font-variation-settings': 'normal' })} }`,

    `${inProse(blocks, notInTable)} { ${important({ 'margin-block': 'var(--cr-gap) 0' })} }`,
    `${inProse('li', notInTable)} { ${important({ 'margin-block': 'var(--cr-list-gap) 0' })} }`,
    `${inProse('p, ul, ol', notInTable, 'li')} { ${important({ 'margin-block': 'var(--cr-list-gap) 0' })} }`,
    `${inProse(`:is(${headings}) + *`)} { ${important({ 'margin-block-start': 'var(--cr-heading-after)' })} }`,
    `${inProse(`:is(${blocks}, ${headings}, li):first-child`)} { ${important({ 'margin-block-start': '0' })} }`,

    `${s.cells}, ${s.cellText} { ${important({
      'font-family': 'var(--cr-table-font)', 'font-size': 'var(--cr-table-size)',
      'line-height': 'var(--cr-table-line-height)', 'letter-spacing': 'normal',
    })} }`,
    `${s.cellText} { ${important({ 'margin-block': '0' })} }`,

    `${s.inlineCode} { ${important({
      'font-family': 'var(--cr-code-font)', 'font-size': 'var(--cr-inline-code-size)', 'letter-spacing': 'normal',
    })} }`,
    `${s.codeText} { ${important({
      'font-family': 'var(--cr-code-font)', 'font-size': 'var(--cr-code-size)',
      'line-height': 'var(--cr-code-line-height)', 'letter-spacing': 'normal',
    })} }`,
  ];

  if (s.math) rules.push(`${s.math} { ${important({ 'font-size': 'var(--cr-body-size)' })} }`);

  if (t.blockWrappers.length) {
    const wrapper = `${PREFIX} ${is(t.blockWrappers)}`;
    rules.push(`${wrapper} + div { ${important({ 'margin-block': 'var(--cr-gap) 0' })} }`);
    for (const [tag, token] of sizes) {
      rules.push(`${wrapper} + div:has(> :is(${tag})) { ${important({ 'margin-block-start': `calc(var(--cr-heading-before) * var(${token}))` })} }`);
    }
    rules.push(`${wrapper}:has(> :is(${headings})) + div { ${important({ 'margin-block-start': 'var(--cr-heading-after)' })} }`);
  }
  return rules.filter(Boolean).join('\n');
}

/** Blockquotes read as quotes through both type and color, so either group styles them. */
function quotes(t: StyleTarget, a: Appearance): string {
  const { inProse } = selectorsFor(t);
  const rules: string[] = [];
  if (a.typographyOn) {
    rules.push(
      `${inProse('blockquote')} { ${important({ 'border-inline-start': '3px solid', 'padding-inline': '1.1em 0', 'padding-block': '0' })} }`,
      `${inProse('blockquote')}, ${inProse('p, li', '', 'blockquote')} { ${important({ 'font-style': a.quoteItalic ? 'italic' : 'normal' })} }`,
    );
  }
  if (a.colorsOn) {
    rules.push(
      `${inProse('blockquote')} { ${important({ 'border-color': 'var(--cr-quote-border)' })} }`,
      `${inProse('blockquote')}, ${inProse('p, li', '', 'blockquote')} { ${important({ color: 'var(--cr-quote-text)' })} }`,
    );
  }
  return rules.join('\n');
}

const COLOR_VARS: Record<ColorToken, string> = {
  background: '--cr-background', surface: '--cr-surface', text: '--cr-text', secondary: '--cr-secondary',
  border: '--cr-border', link: '--cr-link', bubble: '--cr-bubble',
};

function colors(t: StyleTarget, a: Appearance): string {
  const s = selectorsFor(t);
  const mapped: Record<string, string> = {};
  for (const [token, names] of Object.entries(t.variables) as [ColorToken, readonly string[]][]) {
    for (const name of names) mapped[name] = `var(${COLOR_VARS[token]})`;
  }
  const scheme = wantedScheme(a);
  // Token colors keep their hue; only a lightness meant for the other mode is pulled back.
  const solid = (parseColor(a.codeBackground)?.a ?? 0) > 0.5;
  const codeScheme = solid ? schemeOf(a.codeBackground) : scheme;
  const token = (color: string) => `oklch(from ${color} ${codeScheme === 'light' ? 'min(l, 0.45)' : 'max(l, 0.65)'} c h)`;
  const tokens = Object.fromEntries(Object.entries(t.tokenColors).map(([name, color]) => [name, token(color)]));
  // A dark code block on a light page, or the reverse, can't use the page's text color.
  const codeText = codeScheme === scheme ? 'var(--cr-text)' : codeScheme === 'light' ? '#242424' : '#e6e6e6';
  const page = ['html:root', PREFIX, ...t.canvas.map((c) => `${PREFIX} ${c}`)];
  return [
    // Declared on both elements because sites define their variables on either.
    `${['html:root', PREFIX, ...t.colorScopes.map((c) => `${PREFIX} ${c}`)].join(', ')} { ${scheme ? `color-scheme: ${scheme} !important; ` : ''}${important({ ...(scheme && t.modeVariables[scheme]), ...mapped })} }`,
    `${page.join(', ')} { ${important({ 'background-color': 'var(--cr-background)', 'background-image': 'none' })} }`,
    // Listed one by one: :is() can't contain the pseudo-elements these often are.
    ...t.fades.map((f) => `${PREFIX} ${f} { ${important({ 'background-image': 'linear-gradient(transparent, var(--cr-background))' })} }`),
    `${s.text}, ${s.cells}, ${s.cellText}${s.math && `, ${s.math}`} { ${important({ color: 'var(--cr-text)' })} }`,
    `${s.headings} { ${important({ color: 'var(--cr-heading)' })} }`,
    `${s.inline} { ${important({ color: 'inherit' })} }`,
    `${s.links} { ${important({ color: 'var(--cr-link)', 'text-decoration-color': 'color-mix(in srgb, var(--cr-link) 45%, transparent)' })} }`,
    `${s.inProse('li')}::marker { ${important({ color: 'var(--cr-secondary)' })} }`,
    `${s.inlineCode} { ${important({ color: 'inherit', 'background-color': 'var(--cr-surface)', 'border-color': 'var(--cr-border)' })} }`,
    `${s.codeBlocks} { ${important({ 'background-color': 'var(--cr-surface)', 'border-color': 'var(--cr-border)' })} }`,
    `${s.codeBlocks}, ${s.codeText} { ${important({ ...tokens, color: codeText })} }`,
    t.tokenVariable && `${PREFIX} ${s.prose} pre [style*="${t.tokenVariable}:"] { ${important({ color: token(`var(${t.tokenVariable})`) })} }`,
    `${s.inProse('table, thead, tbody, tr, th, td, hr')} { ${important({ 'border-color': 'var(--cr-border)' })} }`,
    ...t.bubbleFades.map((f) => `${PREFIX} ${f} { ${important({ 'background-image': 'linear-gradient(to right, transparent, var(--cr-bubble) 56px)' })} }`),
    `${s.user} { ${important({ 'background-color': 'var(--cr-bubble)', color: 'var(--cr-bubble-text)' })} }`,
  ].filter(Boolean).join('\n');
}

function layout(t: StyleTarget, a: Appearance): string {
  const s = selectorsFor(t);
  const rules = [
    `${s.turns} { ${important({
      'box-sizing': 'border-box', width: '100%',
      'max-width': 'min(var(--cr-width), 100% - 2 * var(--cr-margin))',
      'margin-inline': 'auto', 'padding-inline': 'var(--cr-padding)',
    })} }`,
    // The caps above a turn are lifted so the width set here is the only one.
    `${PREFIX} ${is(t.threads)} :is(div, section, article, ol, ul):has(${is(t.turns)}) { ${important({ 'max-width': '100%' })} }`,
    `${s.inProse('p, h1, h2, h3, h4, h5, h6', s.notIn('li', 'table'))} { ${important({ 'margin-inline': '0', 'padding-inline': '0', 'max-width': 'none' })} }`,
    `${s.inProse('ul, ol, blockquote, hr')} { ${important({ 'margin-inline': '0', 'padding-inline-end': '0', 'max-width': 'none' })} }`,
    `${s.text} { ${important({ 'text-align': a.textAlign })} }`,
  ];
  if (t.flushBlocks.length) {
    rules.push(`${PREFIX} ${s.prose} ${is(t.flushBlocks)} { ${important({ 'margin-inline': '0' })} }`);
  }
  if (t.gutters.length) {
    rules.push(`${PREFIX} ${is(t.gutters)} { ${important({ 'padding-inline': '0' })} }`);
  }
  if (t.widthVariables.length) {
    rules.push(`${PREFIX} ${is(t.threads)} { ${important(Object.fromEntries(t.widthVariables.map((v) => [v, 'var(--cr-width)'])))} }`);
  }
  if (a.hideSidebar && t.sidebar.length) {
    rules.push(`${PREFIX} ${is(t.sidebar)} { display: none !important; }`);
  }
  return rules.join('\n');
}

export function buildStylesheet(target: StyleTarget, a: Appearance): string {
  if (!a.typographyOn && !a.colorsOn && !a.layoutOn) return '';
  const tokens = Object.entries(designTokens(a)).map(([k, v]) => `${k}: ${v};`).join(' ');
  return [
    `html:root { ${tokens} }`,
    a.typographyOn && typography(target),
    a.colorsOn && colors(target, a),
    quotes(target, a),
    a.layoutOn && layout(target, a),
  ].filter(Boolean).join('\n');
}

/**
 * Custom CSS runs as written, plus four shorthands that resolve to the right
 * selectors on each site: $prose, $heading, $code and $user.
 */
export function expandCustomCss(target: StyleTarget, css: string): string {
  const s = selectorsFor(target);
  const names: Record<string, string> = {
    prose: `${PREFIX} ${s.prose}`,
    heading: `:is(${s.headings})`,
    code: `:is(${s.codeText})`,
    user: s.user,
  };
  return css.replace(/\$(prose|heading|code|user)\b/g, (_, name: string) => names[name]!);
}
