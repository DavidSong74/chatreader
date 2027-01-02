// Capture the reading view after the one-time Esc tip has faded.
export async function enterReadingFocus(chat) {
  await chat.keyboard.press('Alt+Shift+F');
  await chat.locator('.composer').waitFor({ state: 'hidden' });
  const notice = chat.locator('[data-chatreader-focus-notices]');
  await notice.waitFor();
  await notice.waitFor({ state: 'detached', timeout: 6500 });
}

export async function showReadingSample(chat) {
  // Keep the fixture's message structure. Replace its stress-test content and
  // placeholder bubble styling without touching the extension's styles.
  await chat.evaluate(() => {
    // Use the preview's body font and colors for the unthemed example.
    document.head.querySelector('style').textContent += `
      body { background: #212121; color: #ececec; font: 16px/1.6 system-ui, sans-serif }
      h1 { font-size: 24px; margin: 0 }
      h2 { font-size: 20px; margin-top: 24px }
      h3 { font-size: 18px; margin-top: 20px }
      p { margin: 12px 0 0 }`;
    document.querySelector('main').style.paddingTop = '38px';
    const bubble = document.querySelector('[data-user-message-bubble]');
    bubble.style.cssText = 'width:fit-content;margin:0 0 30px auto;padding:10px 19px;border-radius:22px;background:#303030';
    const prompt = bubble.querySelector('p');
    prompt.style.margin = '0';
    prompt.textContent = 'What makes a page easy to read?';
    document.querySelector('[data-assistant-reasoning-summary]').remove();
    document.querySelector('[data-assistant-markdown-root] section').innerHTML = `
      <h1>The shape of a page</h1>
      <p>Open a paperback and hold it next to your laptop. A single line on the screen can span the width of two printed pages. Now imagine following that line for a whole chapter.</p>
      <h2>Finding the right width</h2>
      <p>Try narrowing the column until you can move from the end of one line to the start of the next without losing your place.</p>
      <h2>Making room for pauses</h2>
      <p>The space <em>between</em> words and paragraphs does some of the work of punctuation. It tells you where to pause and where to pick up again.</p>
      <h3>Line height</h3><p>Give each line enough room to follow it across the page.</p>
      <h3>Paragraph spacing</h3><p>Leave a little more space when the thought changes.</p>
      <h3>Letter spacing</h3><p>Watch how the spaces within a word compare to the gaps between words.</p>
      <h2>Choosing a typeface</h2><p>Compare the same passage in two fonts at your usual reading distance.</p>
      <h3>Body text</h3><p>Try a familiar book face for longer essays.</p>
      <h3>Headings</h3><p>Scan the page quickly. Can you find the section you just read?</p>
      <h2>Reading after dark</h2><p>Try warm paper in the afternoon and a dark background in the evening.</p>
      <h2>A one-minute reading test</h2><p>Read the first paragraph again. What would you change?</p>`;
  });
}
