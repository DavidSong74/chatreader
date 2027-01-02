// An open spread in Paper and Medium Dark. Hand-drawn vector artwork keeps
// both promotional formats sharp without requiring a graphics application.
import { readFileSync } from 'node:fs';

const charter = readFileSync(new URL('../public/fonts/charter-700-normal.woff2', import.meta.url)).toString('base64');

export function promo(width, height) {
  const wide = width > 440;
  const spread = wide ? 'translate(1027 279) scale(.92)' : 'translate(220 138) scale(.51)';
  const grid = Array.from({ length: 22 }, (_, i) =>
    `<path d="M-150 ${20 + i * 13} C 135 ${-170 + i * 16} 236 ${372 + i * 13} 582 ${49 + i * 11}"/>`).join('');
  const waves = wide
    ? Array.from({ length: 22 }, (_, i) => `
      <path d="M-50 ${80 - i * 7} C130 ${68 - i * 7} 200 ${-5 - i * 6} 355 ${25 - i * 7} S618 ${207 - i * 8} 760 ${69 - i * 8}"/>
      <path d="M-50 ${156 + i * 7} C123 ${191 + i * 7} 199 ${319 + i * 8} 383 ${235 + i * 7} S579 ${51 + i * 7} 770 ${126 + i * 7}"/>`).join('')
    : `<g transform="translate(0 96)">${grid}</g><g transform="translate(440 162) rotate(180)">${grid}</g>`;
  // Shape a deck of leaves under each curved page.
  function leaves(side) {
    return Array.from({ length: 11 }, (_, i) => {
      const x = 313 - i * 1.5;
      const y = 191 - i * 2.5;
      return `<path d="M0 -152 Q${x / 2} ${-193 - i * 4} ${x} ${y - 346} V${y}
        Q${x / 2} ${191 - 8.4 * i} 0 193Z" fill="url(#${side})" stroke="#281b1440" stroke-width="1.2"/>`;
    }).join('');
  }
  const page = 'M0 -163 C85 -213 190 -210 294 -181 Q298 -180 298 -176 V164 Q298 168 294 167 C174 133 84 141 0 191Z';
  return `<!doctype html><meta charset="utf-8"><style>
    @font-face {font-family: CharterArt; src:url(data:font/woff2;base64,${charter}); font-weight:700}
    body {margin:0} svg {display:block} text {font-family:CharterArt,serif;font-weight:700}
  </style>
  <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="ground" x2="1" y2=".7">
        <stop stop-color="#ff9160"/><stop offset=".57" stop-color="#fa6842"/><stop offset="1" stop-color="#ea4f2f"/>
      </linearGradient>
      <linearGradient id="paper">
        <stop stop-color="#a7967b"/><stop offset=".05" stop-color="#decdb3"/><stop offset=".22" stop-color="#f9ecd6"/>
        <stop offset=".64" stop-color="#fff5df"/><stop offset="1" stop-color="#f6e7cb"/>
      </linearGradient>
      <linearGradient id="ink">
        <stop stop-color="#0b0909"/><stop offset=".15" stop-color="#1a1818"/>
        <stop offset=".56" stop-color="#272627"/><stop offset="1" stop-color="#191919"/>
      </linearGradient>
      <linearGradient id="ribbon" x2="0" y2="1">
        <stop stop-color="#d63817"/><stop offset=".12" stop-color="#ff7446"/><stop offset="1" stop-color="#f74b28"/>
      </linearGradient>
      <filter id="shadow" x="-30%" y="-30%" width="160%" height="170%">
        <feDropShadow dx="3" dy="21" stdDeviation="18" flood-color="#48140d" flood-opacity=".33"/>
        <feDropShadow dx="1" dy="5" stdDeviation="4" flood-color="#44150b" flood-opacity=".27"/>
      </filter>
      <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".66" numOctaves="3" stitchTiles="stitch"/></filter>
    </defs>
    <rect width="100%" height="100%" fill="url(#ground)"/>
    <g fill="none" stroke="#fff8d9" stroke-width=".7" opacity=".22" transform="scale(${height / 280})">
      ${waves}
    </g>
    ${wide ? '<text x="348" y="316" text-anchor="middle" font-size="112" letter-spacing="-2" fill="#211916">chatreader</text>' : ''}
    <g transform="${spread}">
      <path filter="url(#shadow)" d="M-312 -164H312Q326 -164 326 -150V188Q326 202 312 202H31
        Q0 222 -31 202H-312Q-326 202 -326 188V-150Q-326 -164 -312 -164Z" fill="#1b1413"/>
      <g transform="scale(-1 1)">${leaves('paper')}
        <path d="${page}" fill="url(#paper)" stroke="#fff1d8" stroke-width="1.25"/>
      </g>
      ${leaves('paper')}<path d="${page}" fill="url(#ink)"/>
      <text x="-151" y="43" text-anchor="middle" font-size="166" letter-spacing="-3" fill="#231f1b">Aa</text>
      <path d="M218 -196l39 5v91l-19 -15 -20 11Z" fill="#0005" transform="translate(2 5)"/>
      <path d="M218 -197q19 2 39 6v91l-19 -15 -20 11Z" fill="url(#ribbon)"/>
      <g fill="#f9efdc" transform="translate(64 -88)">
        <rect width="115" height="35" rx="6"/>
        <g opacity=".88"><rect y="70" width="170" height="20" rx="5"/>
        <rect y="110" width="170" height="20" rx="5"/>
        <rect y="150" width="105" height="20" rx="5"/></g>
      </g>
    </g>
    <rect width="100%" height="100%" opacity=".115" filter="url(#grain)" style="mix-blend-mode:multiply"/>
  </svg>`;
}
