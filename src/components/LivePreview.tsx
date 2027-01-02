import { useEffect, useRef, useState } from 'react';
import { bundledFontCss } from '@/engine/bundled-fonts';
import { buildStylesheet, type StyleTarget } from '@/engine/stylesheet';
import type { Appearance } from '@/settings/schema';

/** The preview is one more site to the engine, so it shows exactly what pages get. */
export const PREVIEW: StyleTarget = {
  prose: ['.answer'], widgets: ['.bar'], inlineText: [], blockWrappers: [], mathBlocks: [],
  codeBlocks: ['pre'], codeText: ['pre', 'pre code'], tokenVariable: null, tokenColors: {}, bubbleFades: [],
  turns: ['.turn'], threads: ['main'], flushBlocks: [], gutters: [], plainText: [], colorScopes: [], modeVariables: {},
  canvas: [], fades: [], sidebar: [], userBubble: ['.bubble'], variables: {}, widthVariables: [],
};

const PAGE = `<!doctype html><html lang="en"><head><style>
  ${bundledFontCss()}
  :root { color-scheme: dark; } body { margin: 0; background: #212121; color: #ececec; font: 16px/1.6 system-ui, sans-serif; }
  main { padding: 40px 0 80px; } .turn { max-width: 768px; margin: 0 auto 40px; }
  .user { display: flex; justify-content: flex-end; } .bubble { background: #2f2f2f; padding: 10px 18px; border-radius: 20px; max-width: 75%; }
  pre { background: #171717; padding: 16px; border-radius: 8px; overflow-x: auto; margin: 16px 0; }
  code { border-radius: 4px; } :not(pre) > code { background: #3a3a3a; padding: .12em .35em; }
  table { border-collapse: collapse; width: 100%; } th, td { text-align: start; padding: 10px 12px 10px 0; border-bottom: 1px solid #444; }
  .k { color: #c586c0; } .f { color: #6cb6ff; } .n { color: #d19a66; } @media print { body { display: none } }
</style><style id="theme"></style></head><body><main>
  <div class="turn user"><div class="bubble">Why does the width of a column change how easily I read?</div></div>
  <div class="turn"><div class="answer">
    <h1>The measure of a line</h1>
    <p>Your eye doesn't glide across a page. It jumps, rests for about a quarter of a second, and jumps again. At the end of each line it has to travel all the way back and land on the <strong>right</strong> next one.</p>
    <p>Long lines make that return trip <em>harder to aim</em>. Short ones make it too frequent. Most books settle near <a href="#">sixty-five characters</a>, and the CSS unit <code>ch</code> exists largely for this reason.</p>
    <h2>What to adjust first</h2>
    <ul><li>Widen the line height before enlarging the text.</li><li>Set the column so a line holds ten to twelve words.<ul><li>Fewer on a narrow screen.</li></ul></li><li>Leave more space between paragraphs than between lines.</li></ul>
    <blockquote><p>Anything from 45 to 75 characters is widely regarded as a satisfactory length of line.</p></blockquote>
    <h3>Typical settings</h3>
    <table><thead><tr><th>Medium</th><th>Characters</th><th>Line height</th></tr></thead><tbody><tr><td>Paperback</td><td>60 to 70</td><td>1.35</td></tr><tr><td>Newspaper</td><td>30 to 40</td><td>1.2</td></tr><tr><td>Long-form web</td><td>65 to 75</td><td>1.6</td></tr></tbody></table>
    <h4>In code</h4>
    <pre><code><span class="k">def</span> <span class="f">measure</span>(width, font_size):
    <span class="k">return</span> width / (font_size * <span class="n">0.45</span>)</code></pre>
    <ol><li>Read a page you know well.</li><li>Change one thing, then read it again.</li></ol>
  </div></div>
</main></body></html>`;

export function LivePreview({ appearance }: { appearance: Appearance }) {
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const style = frame.current?.contentDocument?.getElementById('theme');
    if (ready && style) style.textContent = buildStylesheet(PREVIEW, appearance);
  }, [ready, appearance]);

  // Wide columns are scaled to fit rather than reflowed, so proportions hold.
  const { layoutOn, fullWidth, readingWidth, marginX, paddingX } = appearance;
  const needed = layoutOn && !fullWidth ? readingWidth + 2 * (marginX + paddingX) : 800;
  const scale = width ? Math.min(1, width / Math.min(needed, 2400)) : 1;

  return (
    <div className="preview" ref={box}>
      <iframe
        ref={frame} title="Live preview" srcDoc={PAGE} onLoad={() => setReady(true)}
        style={{ width: `${100 / scale}%`, height: `${100 / scale}%`, transform: `scale(${scale})` }}
      />
      {scale < 0.99 && <output>{Math.round(scale * 100)}% of actual size</output>}
    </div>
  );
}
