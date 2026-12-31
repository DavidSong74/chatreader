import { useEffect, useRef, useState } from 'react';
import type { OutlineItem } from '@/engine/outline';

export function Outline({ tabId, back }: { tabId: number; back: () => void }) {
  const [items, setItems] = useState<OutlineItem[]>();
  const [notice, setNotice] = useState('');
  const current = useRef<HTMLButtonElement>(null);

  async function refresh(message = '') {
    const result = await chrome.tabs.sendMessage(tabId, 'chatreader:outline').catch(() => null);
    setItems(result ?? []);
    setNotice(result ? message : 'Reload the chat and try again.');
  }
  useEffect(() => { void refresh(); }, [tabId]);
  useEffect(() => { current.current?.scrollIntoView({ block: 'center' }); }, [items]);

  async function jump(id: string) {
    const ok = await chrome.tabs.sendMessage(tabId, { jump: id }).catch(() => false);
    if (ok) window.close();
    else await refresh('The conversation changed. Choose a section again.');
  }

  let question = 0;
  return (
    <main className="pop outline">
      <header>
        <button type="button" onClick={back}>‹ Back</button>
        <h1>Outline</h1>
        <button type="button" onClick={() => void refresh()}>Refresh</button>
      </header>
      {notice && <small role="status">{notice}</small>}
      {!items?.length && !notice && <p className="lede">{items ? 'No questions or headings are loaded in this chat yet.' : 'Loading…'}</p>}
      <nav aria-label="Conversation outline">
        {items?.map(({ id, level, label, current: here }) => (
          <button key={id} type="button" ref={here ? current : undefined}
            className={level ? 'heading' : 'question'} aria-current={here ? 'location' : undefined}
            style={{ paddingInlineStart: level ? 30 + (level - 1) * 10 : 6 }} onClick={() => void jump(id)}>
            {!level && <span aria-hidden="true">{++question}</span>}
            <bdi title={label}>{label}</bdi>
          </button>
        ))}
      </nav>
    </main>
  );
}
