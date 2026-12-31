import { afterEach, describe, expect, it, vi } from 'vitest';
import { createWindowFocus } from '@/engine/window-focus';

function setup(state = 'normal', zoom = 1) {
  const data: Record<string, unknown> = {};
  const win = { height: 900, state, focused: true };
  const updates: string[] = [];
  const activated = vi.fn();
  vi.stubGlobal('chrome', {
    storage: { session: {
      get: async () => data,
      set: async (values: object) => Object.assign(data, values),
      remove: async (key: string) => delete data[key],
    } },
    windows: {
      get: async () => win,
      update: async (_: number, next: { state: string }) => { updates.push(next.state); Object.assign(win, next); },
    },
    tabs: {
      query: async () => [{ id: 42 }],
      getZoom: async () => zoom,
      onActivated: { addListener: activated },
      onDetached: { addListener: vi.fn() },
      onRemoved: { addListener: vi.fn() },
    },
  });
  const worker = createWindowFocus();
  const switchTab = (tabId: number) => activated.mock.calls[0]![0]({ tabId, windowId: 1 });
  return { worker, win, updates, data, switchTab };
}

afterEach(() => vi.unstubAllGlobals());

describe('window fullscreen fallback', () => {
  it('leaves existing fullscreen, inactive windows and unrelated tabs alone', async () => {
    const { worker, win, updates } = setup('fullscreen');
    await worker.enter(1, 42, 'a', 810);
    win.state = 'normal';
    await worker.enter(1, 3, 'a', 810);
    win.focused = false;
    await worker.enter(1, 42, 'a', 810);
    expect(updates).toEqual([]);
  });

  it('uses browser zoom to distinguish visible controls from scaled content', async () => {
    const { worker, updates } = setup('normal', 1.5);
    await worker.enter(1, 42, 'a', 600);
    expect(updates).toEqual([]);
    await worker.enter(1, 42, 'a', 540);
    expect(updates).toEqual(['fullscreen']);
  });

  it('serializes an immediate exit and restores maximized windows', async () => {
    const { worker, updates, data } = setup('maximized');
    void worker.enter(1, 42, 'a', 810);
    await worker.leave(1, 42, 'a');
    expect(updates).toEqual(['fullscreen', 'maximized']);
    expect(data).toEqual({});
  });

  it('ignores stale exits, then releases the window on a real tab switch', async () => {
    const { worker, switchTab, updates, data } = setup();
    await worker.enter(1, 42, 'a', 810);
    switchTab(42);
    await worker.leave(1, 42, 'old');
    expect(updates).toEqual(['fullscreen']);
    switchTab(12);
    await worker.leave(1, 42, 'old');
    expect(updates).toEqual(['fullscreen', 'normal']);
    expect(data).toEqual({});
  });
});
