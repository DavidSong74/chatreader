/**
 * One page per known build. Text is invented; elements, attributes and nesting
 * follow what each site served in December 2026. `evidence` says whether that
 * was seen live or taken from published reports. The native CSS is deliberately
 * unfriendly: fonts on spans, odd margins, width caps, `!important`.
 */
const base = `:root{color-scheme:dark} body{margin:0;font:16px/26px Arial;color:light-dark(#222,#eee);background:#000;display:flex} nav,aside{width:200px} main{flex:1;min-width:0}
 p,h1,h2,h3,ul,ol,blockquote,pre,table{margin:8px 0 0} h1{font-size:20px} h2{font-size:18px} pre{font:14px/20px monospace} button{font:13px Arial;color:light-dark(#444,#ccc)}
 .katex{font:1.21em KaTeX_Main,"Times New Roman",serif} .katex-display{display:block} .composer{font:16px/24px Arial;color:light-dark(#333,#ddd)}`;
const doc = ({ css = '', html = '', body = '', content }) => `<!doctype html><html ${html}><head><meta charset="utf-8"><title>Fixture</title><style>${base}${css}</style></head><body ${body}>${content}</body></html>`;
const math = '<span class="katex"><span class="katex-html" aria-hidden="true">E = mc</span></span>';
const composer = '<form class="composer"><div contenteditable="true" role="textbox"><p>Draft text</p></div><button type="button">Send</button></form>';

const span = (t, cls = '') => `<span class="${cls}" data-d-component="text" data-d-inline="">${t}</span>`;
const words = (t) => t.split(' ').map((w) => `<span data-d-streaming-word="">${w}</span>`).join(' ');
const dp = (t) => `<p class="xtext" data-d-component="text">${t}</p>`;
const octane = {
  id: 'chatgpt-signed-out', url: 'https://chatgpt.com/octane', evidence: 'live', scheme: 'color-scheme',
  prose: '[data-assistant-markdown-root]', stream: '[data-assistant-markdown-root] section', bubble: '[data-user-message-bubble]', sidebar: '#ds-sidebar',
  widget: '[data-cot-label]',
  paragraph: (t) => dp(words(t)),
  html: doc({
    css: `:root{color-scheme:light dark} .xcol,.xsec{max-width:768px;width:100%;margin:auto} ol[data-conversation-transcript]{display:grid;list-style:none;padding:0;margin:0}
      .tok{color:var(--x-color)} .xtext{font:16px/26px Helvetica;color:light-dark(#111,#fff)} .xb{font-weight:600} .xcell{font:14px/20px Helvetica} section[dir] li>div{display:inline-grid} section[dir]{display:flex;flex-direction:column}
      [data-user-message-bubble]{background:navy;padding:10px} [data-cot-label]{font:14px Arial;color:#999}`,
    content: `<div data-testid="ds-document-layout" style="display:flex;width:100%"><div><nav><aside id="ds-sidebar"><a href="#">New chat</a></aside></nav></div>
      <main data-slot="conversation"><div class="xcol"><section class="xsec" data-web-mobile-conversation=""><ol data-conversation-transcript="">
      <li data-message-role="user"><div><div data-user-message-bubble=""><p data-user-message-copy="">How do I brew tea?</p></div></div></li>
      <li data-message-role="assistant"><div data-assistant-markdown="" data-assistant-markdown-root=""><div data-assistant-reasoning-summary=""><div data-cot=""><span data-cot-label="">Worked for 4s</span></div></div>
      <div aria-busy="false"><section dir="auto"><h1 data-d-component="title">Tea</h1>${dp(words('Use fresh water and') + ' ' + span('good leaves', 'xb') + ` with <code data-d-component="code">steep()</code> or <a data-d-component="link" href="#">${span('a guide')}</a>.`)}
      <h2 data-d-component="title">Steps</h2>${dp('Second paragraph.')}
      <ul data-d-component="list"><li data-d-component="list-item"><div><div>${dp('Green')}<ul><li><div><div>${dp('Sencha')}</div></div></li></ul></div></div></li><li><div><div>${dp('Black')}</div></div></li></ul>
      <blockquote data-d-component="blockquote">${dp('A calm cup.')}</blockquote>
      <div data-d-component="table"><div style="overflow-x:auto"><table><tbody><tr><th><p class="xcell">Type</p></th><th><p class="xcell">Time</p></th></tr><tr><td><p class="xcell">Green</p></td><td><p class="xcell">2 min</p></td></tr></tbody></table></div></div>
      <div class="cb"><span data-message-content-controls=""><button aria-label="Copy code">Copy</button></span><div><span>python</span></div><pre><code data-code-language="python"><span class="tok" style="--x-color: #FF7B72;">def</span> <span class="tok" style="--x-color: #E6EDF3;">brew(): pass</span></code></pre></div>
      <div data-d-component="math" data-d-block="">${math}</div></section></div></div>
      <div data-message-actions=""><button>Copy</button></div></li></ol></section></div><footer data-ds-composer=""><span><span style="background:#000"></span></span>${composer}</footer></main></div>`,
  }),
};

const P = (t) => `<p class="Paragraph-kKnbIo">${t}</p>`;
const redesign = {
  id: 'chatgpt-2026-app', url: 'https://chatgpt.com/app', evidence: 'reported', scheme: 'html[data-theme]',
  prose: '[data-markdown-text-style="assistant-message"]:not([data-markdown-text-tone])', stream: '[data-markdown-text-style="assistant-message"]:not([data-markdown-text-tone])',
  bubble: '[data-user-message-bubble]', sidebar: 'nav.rail', widget: '[data-markdown-text-tone="tertiary"] p', paragraph: P,
  // Only the active mode's switches are shipped, every answer repeats the mode,
  // and the rail uses a color no adapter names, as an unknown surface would.
  html: doc({
    html: 'data-theme="dark"',
    css: `[data-theme=dark]{--lightningcss-light: ;--lightningcss-dark:initial;color-scheme:dark}
      :root,[data-theme]{--color-surface:var(--lightningcss-light,#fcfcfc) var(--lightningcss-dark,#000);--rail:var(--lightningcss-light,#f3f3f3) var(--lightningcss-dark,#000);--app-color-text-foreground:var(--lightningcss-light,#0d0d0d) var(--lightningcss-dark,#dfdfdf)}
      body{color:var(--app-color-text-foreground)} .bg-surface{background-color:var(--color-surface)} .rail{width:52px;height:100vh;background:var(--rail)} main{position:relative;height:100vh} [data-app-action-timeline-scroll]{height:100%;overflow:auto}
      .bar{position:absolute;inset:0 0 auto;height:40px;z-index:1} .bar::after{content:"";position:absolute;inset:100% 0 auto;height:30px;background-image:linear-gradient(var(--color-surface),transparent)} .foot{position:absolute;inset:auto 20px 0;height:60px;pointer-events:none}
      .col{max-width:48rem;margin:auto} .Paragraph-kKnbIo{font:15px/24px Helvetica;color:var(--app-color-text-foreground)} [data-markdown-text-tone]{opacity:.6} .sr-only{position:absolute;width:1px;height:1px;overflow:hidden}`,
    content: `<nav aria-label="App" class="rail">Chats</nav><main data-app-shell-main-surface="" class="bg-surface"><div data-app-shell-main-titlebar="" class="bar bg-surface">Tea</div><div class="foot bg-surface"></div><div data-app-action-timeline-scroll=""><div class="col"><div data-turn-key="1"><div><h4 class="sr-only">You said:</h4><div data-chatgpt-search-unit-key="0:0:user"><div data-user-message-bubble="true"><div class="whitespace-pre-wrap">How do I brew tea?</div></div></div></div>
      <div data-chatgpt-search-unit-key="0:2:assistant"><h4 data-conversation-role="assistant" class="sr-only">ChatGPT said:</h4>
      <div data-markdown-text-style="assistant-message" data-markdown-text-tone="tertiary">${P('Opening the guide now.')}</div>
      <div data-theme="dark"><div data-markdown-text-style="assistant-message" class="MarkdownRoot-rZKhxa"><h1>Tea</h1>${P('Use <strong>fresh</strong> water, <code>steep()</code> and <a href="#">a guide</a>.')}<h2>Steps</h2>${P('Second paragraph.')}
      <ul><li>Green<ul><li>Sencha</li></ul></li><li>Black</li></ul><blockquote>${P('A calm cup.')}</blockquote><table><tbody><tr><th>Type</th></tr><tr><td>Green</td></tr></tbody></table>
      <div data-code-block="true"><div><div>Bash</div><div data-code-block-controls=""><button aria-label="Copy">Copy</button></div></div><div data-code-block-source=""><code>ls -S</code></div></div><pre><code>plain</code></pre>
      <span class="katex-display">${math}</span></div></div><button>Copy</button></div></div></div></div>${composer}</main>`,
  }),
};

const legacy = {
  id: 'chatgpt-legacy', url: 'https://chatgpt.com/legacy', evidence: 'reported', scheme: 'html.dark',
  prose: '.markdown', stream: '.markdown', bubble: '.user-message-bubble-color', sidebar: '#stage-slideover-sidebar', widget: '[data-testid="webpage-citation-pill"]', paragraph: (t) => `<p>${t}</p>`,
  html: doc({
    html: 'class="dark"',
    css: `html.dark{--main-surface-primary:#212121;--text-primary:#ececec} html.light{--main-surface-primary:#fff;--text-primary:#111} main{background:var(--main-surface-primary);color:var(--text-primary);--thread-content-max-width:48rem}
      .wrap{max-width:var(--thread-content-max-width);margin:auto} .markdown p{font:16px/28px Helvetica!important} [data-testid="webpage-citation-pill"]{font:9px Arial}`,
    content: `<div id="stage-slideover-sidebar"><nav>Chats</nav></div><main><article data-testid="conversation-turn-1"><div class="wrap"><div data-message-author-role="user"><div class="user-message-bubble-color">How do I brew tea?</div></div></div></article>
      <article data-testid="conversation-turn-2"><div class="wrap"><div data-message-author-role="assistant"><div class="markdown prose"><h1>Tea</h1><p>Use <strong>fresh</strong> water, <code>steep()</code> and <a href="#">a guide</a>. <span data-testid="webpage-citation-pill"><a href="#">Source</a></span></p><h2>Steps</h2><p>Second paragraph.</p>
      <ul><li><p>Green</p></li><li><p><i>Black</i></p></li></ul><blockquote><p>A calm cup.</p></blockquote><table><thead><tr><th>Type</th></tr></thead><tbody><tr><td>Green</td></tr></tbody></table>
      <pre><div><div><button>Copy code</button></div><div><code class="hljs">def brew(): pass</code></div></div></pre><span class="katex-display">${math}</span></div></div><button>Copy</button></div></article>${composer}</main>`,
  }),
};

const gp = (t) => `<p dir="ltr" data-path-to-node="1">${t}</p>`;
const angular = {
  id: 'gemini-angular', url: 'https://gemini.google.com/app/angular', evidence: 'live', scheme: 'body.dark-theme',
  prose: 'model-response .markdown', stream: 'model-response .markdown', bubble: '.user-query-bubble-with-background', sidebar: 'bard-sidenav', widget: '.code-block-decoration', paragraph: gp,
  html: doc({
    body: 'class="dark-theme theme-host"',
    css: `body.dark-theme{--gem-sys-color--surface:#0f0f0f;--gem-sys-color--on-surface:#e3e3e3} body.light-theme{--gem-sys-color--surface:#fff;--gem-sys-color--on-surface:#1f1f1f} body{background:var(--gem-sys-color--surface);color:var(--gem-sys-color--on-surface)}
      model-response,.conversation-container{display:block} .markdown>*{margin:16px 130px 0} .markdown p{font-size:17px;line-height:24px} i{font-style:normal;font-variation-settings:"slnt" -10} p b{font-variation-settings:"wght" 540} .formatted-code-block-internal-container{background:#141414;color:#eee} code-block{--lumi-sys-color--code-yellow-text:#ffbe00} .hljs-keyword{color:var(--lumi-sys-color--code-yellow-text)} .code-block-decoration{font:15px Arial;color:light-dark(#111,#fff)} .user-query-bubble-with-background{background:#222}`,
    content: `<main class="chat-app"><div style="display:flex"><bard-sidenav>Chats</bard-sidenav><chat-window style="flex:1;min-width:0"><infinite-scroller class="chat-history" style="display:block"><div class="conversation-container" id="a1"><user-query><span class="user-query-bubble-with-background"><p class="query-text-line">How do I brew tea?</p></span></user-query>
      <model-response><structured-content-container><message-content><div class="markdown markdown-main-panel"><h1 data-path-to-node="0">Tea</h1>${gp('Use <b data-path-to-node="1">fresh</b> water, <code>steep()</code> and <response-element><link-block><a href="#">a guide</a></link-block></response-element>.')}<h2>Steps</h2>${gp('Second paragraph.')}
      <ul data-path-to-node="5"><li>${gp('Green')}<ul><li>${gp('Sencha')}</li></ul></li><li>${gp('Black')}</li></ul><blockquote>${gp('A calm cup.')}</blockquote>
      <div class="horizontal-scroll-wrapper"><table-block><table><thead><tr><th><span>Type</span></th></tr></thead><tbody><tr><td><span>Green</span></td></tr></tbody></table></table-block></div>
      <response-element><code-block><div class="code-block"><div class="code-block-decoration"><span>Python</span><button>Copy</button></div><div class="formatted-code-block-internal-container"><pre><code class="code-container"><span class="hljs-keyword">def</span> brew(): pass</code></pre></div></div></code-block></response-element>
      <div class="math-block"><span class="katex-display">${math}</span></div></div></message-content></structured-content-container><button>Copy</button></model-response></div></infinite-scroller><input-container class="input-gradient-overlay">${composer}</input-container></chat-window></div></main>`,
  }),
};

// Shared chats use the same parts, but the element around a turn is inline.
const angularShare = {
  ...angular, id: 'gemini-angular-share', url: 'https://gemini.google.com/share/angular',
  prose: 'share-turn-viewer .markdown', stream: 'share-turn-viewer .markdown',
  html: angular.html
    .replace('<div class="conversation-container" id="a1">', '<share-turn-viewer><div class="share-turn-viewer">').replace('</model-response></div>', '</response-container></div></share-turn-viewer>')
    .replace('<model-response>', '<response-container>')
    .replace('<structured-content-container>', '<structured-content-container><div class="container" style="padding:0 8px">').replace('</structured-content-container>', '</div></structured-content-container>'),
};

const w = (h) => `<div>${h}</div>`;
const rp = (t) => w(`<p dir="ltr"><span>${t}</span></p>`);
const react = {
  id: 'gemini-react', url: 'https://gemini.google.com/app/react', evidence: 'live', scheme: 'color-scheme', wrapped: true,
  prose: '[data-model-response-turn-id]', stream: '[data-model-response-turn-id] [data-inline-copy-host]', bubble: '[data-testid="user-prompt-bubble"]', sidebar: 'aside', widget: '[data-suppress-highlight-to-ask]', paragraph: rp,
  html: doc({
    // The page holds the light colors; a wrapper overrides them through hashed classes.
    html: 'data-theme="dark"',
    css: `:root{--x12ijoim:#fff;--xhrugro:#faf9f9;--x1lxru9b:#fff;--x183vj29:#1f1f1f} .xmtc9b4.xmtc9b4{--x12ijoim:#000;--xhrugro:#000;--x1lxru9b:#1c1c1c;--x183vj29:#e3e3e3;color-scheme:dark}
      .app{display:flex;width:100%;min-height:100vh;background:var(--x12ijoim);color:var(--x183vj29)} .rail{width:200px;background:var(--x1lxru9b)} main{background:var(--xhrugro)} section span{font:400 17px/24px "Google Sans",Arial} h1 span,h2 span{font-size:24px} .katex span{font:inherit} .col{max-width:708px;margin:auto} section{display:flex;flex-direction:column} [data-inline-copy-host]{display:flex;flex-direction:column} p,h1,h2,h3{margin:0} section li{display:grid;grid-template-columns:24px 1fr} i{font-style:normal;font-variation-settings:"slnt" -10} [data-suppress-highlight-to-ask]{font:15px Arial;color:light-dark(#111,#fff)} [data-testid="code-block"]{--xalsio7:#ffbe00} .xtok{color:var(--xalsio7)}`,
    content: `<div data-root-style="dark" class="app xmtc9b4"><aside class="rail" data-test-id="side-nav">Chats</aside><main><div data-chat-scrollport=""><article><div class="col"><div id="b2"><section data-test-id="user-query"><div data-testid="user-prompt-bubble"><div data-testid="user-prompt-content"><p>How do I brew tea?</p></div></div></section>
      <section data-test-id="model-response"><div data-model-response-turn-id="r_b2"><div><div data-inline-copy-host="">${w('<h1><span>Tea</span></h1>')}${rp('Use <b>fresh</b> water, <code>steep()</code> and <a href="#">a guide</a>.')}${w('<h2><span>Steps</span></h2>')}${rp('Second paragraph.')}
      ${w('<ul><li><div aria-hidden="true" data-hide-from-message-actions=""><span>1.</span></div><div><p>Green</p></div></li><li><div aria-hidden="true" data-hide-from-message-actions=""><span>2.</span></div><div><p><i>Black</i></p></div></li></ul>')}
      ${w('<blockquote><p>A calm cup.</p></blockquote>')}${w('<table><thead><tr><th>Type</th></tr></thead><tbody><tr><td>Green</td></tr></tbody></table>')}
      ${w('<div data-testid="code-block"><div data-suppress-highlight-to-ask=""><span>HTML</span><button><span aria-hidden="true">content_copy</span></button></div><pre><code data-testid="code-content"><span class="xtok">def</span> brew(): pass</code></pre></div>')}${w(`<span class="katex-display">${math}</span>`)}</div></div></div>
      <div data-testid="chat-response-action-bar"><button>Copy</button></div></section></div></div></article></div>${composer}</main></div>`,
  }),
};

const cp = (t) => `<p dir="ltr">${t}</p>`;
const claude = {
  id: 'claude', url: 'https://claude.ai/chat/current', evidence: 'live', scheme: 'html[data-mode]',
  prose: '[data-testid="assistant-message"] .answer', stream: '.answer', bubble: '.cds-message-bubble', sidebar: 'aside.dframe-sidebar', widget: '[data-cds="TurnStatus"] p', paragraph: cp,
  html: doc({
    // "system" follows the computer, and the app sits in a second root with its own mode.
    html: 'data-mode="system" data-theme="claude" class="cds-root"',
    css: `.cds-root{--cds-surface-1:#fff;--cds-surface-sidebar:#f5f5f5;--cds-text-primary:#111;--cds-page-bg:var(--cds-surface-1)} [data-mode=system].cds-root,.cds-root[data-mode=dark]{--cds-surface-1:#191919;--cds-surface-sidebar:#111;--cds-text-primary:#ffffffed}
      .shell{display:flex;width:100%;min-height:100vh;color:var(--cds-text-primary)} .dframe-sidebar{background:var(--cds-surface-sidebar)} .dframe-content{background:var(--cds-surface-1)} body{background:var(--cds-page-bg);color:var(--cds-text-primary)}
      .col,article{max-width:768px;margin:auto} .standard-markdown{display:grid;font:15px/21px Georgia} .standard-markdown p{margin:0;padding:0 56px 0 4px} .standard-markdown ul{padding:0 56px 0 30px} [data-cds=TurnStatus] p{font:13px Arial} [data-cds=Card]{font:13px Arial;color:light-dark(#555,#aaa)} .cds-message-bubble{background:#222;padding:12px 16px}`,
    content: `<div class="cds-root shell" data-mode="dark"><aside class="dframe-sidebar">Chats</aside><main class="dframe-content"><div data-autoscroll-container="true"><div class="col"><article data-transcript-row="true"><div data-cds="UserMessage"><div class="cds-message-bubble"><div class="cds-user-message-body"><div data-testid="user-message"><p>How do I brew tea?</p></div></div></div></div></article>
      <article data-transcript-row="true"><div data-cds="AssistantMessage" data-testid="assistant-message" data-is-streaming="false"><div data-cds="TurnStatus"><div class="standard-markdown"><p>Thinking about tea</p></div></div>
      <div data-cds="Prose"><div class="answer standard-markdown"><h1>Tea</h1>${cp('Use <strong>fresh</strong> water, <code>steep()</code> and <a href="#">a guide</a>.')}<h2>Steps</h2>${cp('Second paragraph.')}<ul><li>Green<ul><li>Sencha</li></ul></li><li>Black</li></ul><blockquote>${cp('A calm cup.')}</blockquote>
      <table><thead><tr><th>Type</th></tr></thead><tbody><tr><td>Green</td></tr></tbody></table><div data-not-prose=""><div role="group" aria-label="Code"><div><button data-testid="code-block-copy">Copy</button></div><div><pre><code>lead | A4</code></pre></div></div></div><span class="katex-display">${math}</span></div></div>
      <div data-cds="Card">tea-guide.md</div><div data-testid="message-actions"><button>Copy</button></div></div></article></div></div>${composer}</main></div>`,
  }),
};

export const FIXTURES = [octane, redesign, legacy, angular, angularShare, react, claude];
