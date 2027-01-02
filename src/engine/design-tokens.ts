import { readingFont } from './bundled-fonts';
import { schemeOf } from '@/settings/color';
import type { Appearance } from '@/settings/schema';

const n = (value: number, unit = '') => `${Number(value.toFixed(4))}${unit}`;

/** The appearance as CSS custom properties. Rules only ever refer to these. */
export function designTokens(a: Appearance): Record<string, string> {
  const px = (v: number) => n(v, 'px');
  return {
    '--cr-body-font': readingFont(a.bodyFont),
    '--cr-body-size': px(a.bodySize),
    '--cr-body-weight': n(a.bodyWeight),
    '--cr-line-height': n(a.lineHeight),
    '--cr-tracking': n(a.letterSpacing, 'em'),
    '--cr-gap': px(a.bodySize * a.paragraphSpacing),
    '--cr-list-gap': px(a.bodySize * a.listSpacing),
    '--cr-heading-font': readingFont(a.headingFont),
    '--cr-heading-weight': n(a.headingWeight),
    '--cr-heading-line-height': n(a.headingLineHeight),
    '--cr-heading-tracking': n(a.headingLetterSpacing, 'em'),
    '--cr-h1': px(a.h1Size),
    '--cr-h2': px(a.h2Size),
    '--cr-h3': px(a.h3Size),
    '--cr-h4': px(a.h4Size),
    '--cr-heading-before': n(a.headingBefore),
    '--cr-heading-after': px(a.bodySize * a.headingAfter),
    '--cr-table-font': readingFont(a.tableFont),
    '--cr-table-size': px(a.tableSize),
    '--cr-table-line-height': n(a.tableLineHeight),
    '--cr-code-font': readingFont(a.codeFont),
    '--cr-code-size': px(a.codeSize),
    '--cr-code-line-height': n(a.codeLineHeight),
    '--cr-inline-code-size': n(a.inlineCodeSize, 'em'),
    ...(a.colorsOn && {
      '--cr-background': a.background,
      '--cr-surface': a.codeBackground,
      '--cr-text': a.text,
      '--cr-secondary': a.textSecondary,
      '--cr-heading': a.heading,
      '--cr-link': a.link,
      '--cr-border': a.border,
      '--cr-quote-text': a.quoteText,
      '--cr-quote-border': a.quoteBorder,
      '--cr-bubble': a.userBubble,
      '--cr-bubble-text': a.userText,
    }),
    '--cr-width': a.fullWidth ? '100%' : px(a.readingWidth + 2 * a.paddingX),
    '--cr-margin': px(a.marginX),
    '--cr-padding': px(a.paddingX),
  };
}

/** The light/dark mode the site needs so its own colors suit the background. */
export const wantedScheme = (a: Appearance) => (a.colorsOn ? schemeOf(a.background) : null);
