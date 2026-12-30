export interface Rgba { r: number; g: number; b: number; a: number }

/** Parses hex and rgb()/rgba(). Other CSS colors are valid settings but return null here. */
export function parseColor(value: string): Rgba | null {
  const v = value.trim();
  const hex = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(v)?.[1];
  if (hex) {
    const full = hex.length <= 4 ? [...hex].map((c) => c + c).join('') : hex;
    const at = (i: number) => parseInt(full.slice(i, i + 2), 16);
    return { r: at(0), g: at(2), b: at(4), a: full.length === 8 ? at(6) / 255 : 1 };
  }
  const m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+)(%?))?\s*\)$/i.exec(v);
  if (!m) return null;
  const a = m[4] === undefined ? 1 : Number(m[4]) / (m[5] ? 100 : 1);
  return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a };
}

export function formatColor({ r, g, b, a }: Rgba): string {
  if (a >= 1) return '#' + [r, g, b].map((n) => Math.round(n).toString(16).padStart(2, '0')).join('');
  return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${a.toFixed(2)})`;
}

/** Whether a background calls for the site's dark or light mode. Null when it can't be told. */
export function schemeOf(background: string): 'dark' | 'light' | null {
  const c = parseColor(background);
  if (!c) return null;
  return (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255 < 0.5 ? 'dark' : 'light';
}
