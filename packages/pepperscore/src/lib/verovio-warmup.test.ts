import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** A stand-in Worker that records what the runtime sends it. */
class FakeWorker {
  static started: FakeWorker[] = [];
  messages: any[] = [];
  terminated = false;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  constructor(readonly url: URL | string) { FakeWorker.started.push(this); }
  postMessage(message: unknown) { this.messages.push(message); }
  terminate() { this.terminated = true; }
  reply(data: Record<string, unknown> = {}) {
    this.onmessage!({ data: { id: this.messages.at(-1).id, heap: 128 * 2 ** 20, value: {}, ...data } } as MessageEvent);
  }
  crash() { this.onerror!({ message: 'worker crashed', preventDefault() {} } as ErrorEvent); }
}

const runtime = () => import('./verovio-runtime');
const view = { breakEvery: 0, hiddenStaves: [], chordSymbols: true };
const doc = (text = '<score-partwise/>') => ({ engravingBytes: () => new TextEncoder().encode(text) }) as never;

describe('Verovio warm-up (main thread)', () => {
  beforeEach(() => {
    vi.resetModules();
    FakeWorker.started = [];
    vi.stubGlobal('Worker', FakeWorker);
    vi.stubGlobal('window', {});
  });
  afterEach(() => vi.unstubAllGlobals());

  it('starts the worker and configures it before any import request', async () => {
    const { openVerovioChannel, warmVerovio, prepareVerovio } = await runtime();
    const channel = openVerovioChannel();
    warmVerovio();
    expect(FakeWorker.started).toHaveLength(1);
    expect(FakeWorker.started[0].messages).toEqual([{ kind: 'configure', files: expect.objectContaining({ module: expect.stringMatching(/verovio-module\.mjs$/) }) }]);
    void prepareVerovio(doc(), channel).catch(() => {});
    // The import reuses the warmed worker rather than starting another.
    expect(FakeWorker.started).toHaveLength(1);
    expect(FakeWorker.started[0].messages.map(message => message.kind)).toEqual(['configure', 'import']);
  });

  it('applies verovioBaseUrl set before warming', async () => {
    const { setVerovioBaseUrl, warmVerovio } = await runtime();
    setVerovioBaseUrl('https://cdn.example/verovio/');
    warmVerovio();
    expect(FakeWorker.started[0].messages[0].files).toEqual({ module: 'https://cdn.example/verovio/verovio-module.mjs', toolkit: 'https://cdn.example/verovio/verovio.mjs' });
  });

  it('replaces a warm-only worker when the base URL changes, but never one already serving requests', async () => {
    const { openVerovioChannel, setVerovioBaseUrl, warmVerovio, prepareVerovio } = await runtime();
    const channel = openVerovioChannel();
    warmVerovio();
    setVerovioBaseUrl('https://cdn.example/a/');
    expect(FakeWorker.started[0].terminated).toBe(true);
    warmVerovio();
    expect(FakeWorker.started).toHaveLength(2);
    expect(FakeWorker.started[1].messages[0].files.module).toBe('https://cdn.example/a/verovio-module.mjs');
    void prepareVerovio(doc(), channel).catch(() => {});
    setVerovioBaseUrl('https://cdn.example/b/');
    expect(FakeWorker.started[1].terminated).toBe(false);
  });

  it('still stops a warmed worker when the last reader channel closes', async () => {
    const { openVerovioChannel, closeVerovioChannel, warmVerovio } = await runtime();
    const first = openVerovioChannel(), second = openVerovioChannel();
    warmVerovio();
    closeVerovioChannel(first);
    expect(FakeWorker.started[0].terminated).toBe(false);
    closeVerovioChannel(second);
    expect(FakeWorker.started[0].terminated).toBe(true);
  });

  async function prepared() {
    const api = await runtime();
    const channel = api.openVerovioChannel();
    const source = doc();
    const imported = api.prepareVerovio(source, channel);
    const worker = FakeWorker.started.at(-1)!;
    worker.reply();
    await imported;
    return { api, channel, worker, source };
  }

  it('reuses a proven idle generation across A/B/C and disposes it before the next frame', async () => {
    const { api, channel, worker, source } = await prepared();
    api.closeVerovioChannel(channel);
    expect(Reflect.get(globalThis, '__pepperscoreVerovioChannels')).toBe(0);
    const b = api.openVerovioChannel();
    api.closeVerovioChannel(b);
    const c = api.openVerovioChannel();
    api.warmVerovio();
    expect(worker.terminated).toBe(false);
    await api.prepareVerovio(source, c);
    expect(worker.terminated).toBe(false);
    expect(worker.messages.map(m => m.kind)).toEqual(['configure', 'import']);
    await expect(api.prepareVerovio(source, channel)).rejects.toMatchObject({ code: 'superseded' });
    api.closeVerovioChannel(c);
    expect(worker.terminated).toBe(false);
    await Promise.resolve();
    expect(worker.terminated).toBe(true);
    expect(FakeWorker.started).toHaveLength(1);
  });

  it('checks resolved files on open, before warmup, and ignores the previous disposal', async () => {
    const { api, channel, worker } = await prepared();
    api.closeVerovioChannel(channel);
    api.setVerovioBaseUrl('https://cdn.example/a/');
    const b = api.openVerovioChannel();
    expect(worker.terminated).toBe(true);
    expect(FakeWorker.started).toHaveLength(1);
    api.warmVerovio();
    const second = FakeWorker.started[1];
    expect(second.messages[0].files.module).toBe('https://cdn.example/a/verovio-module.mjs');
    const pending = api.prepareVerovio(doc(), b);
    second.reply();
    await pending;
    api.closeVerovioChannel(b);
    api.setVerovioBaseUrl('https://cdn.example/scores/../a');
    api.openVerovioChannel();
    await Promise.resolve();
    expect(second.terminated).toBe(false);
  });

  it('recycles after 32 takeovers, only when the last reader leaves', async () => {
    const { api, channel, worker } = await prepared();
    let current = channel;
    for (let i = 0; i < 32; i++) {
      api.closeVerovioChannel(current);
      current = api.openVerovioChannel();
      await Promise.resolve();
      expect(worker.terminated).toBe(false);
    }
    const other = api.openVerovioChannel();
    api.closeVerovioChannel(current);
    expect(worker.terminated).toBe(false);
    api.closeVerovioChannel(other);
    expect(worker.terminated).toBe(true);
  });

  it('retains at most two unused baselines and counts outstanding releases as busy', async () => {
    const { api, channel, worker } = await prepared();
    let current = channel;
    for (let i = 1; i <= 3; i++) {
      api.closeVerovioChannel(current);
      current = api.openVerovioChannel();
      const pending = api.prepareVerovio(doc(String(i)), current);
      worker.reply();
      await pending;
      if (i >= 2) {
        expect(worker.messages.at(-1)).toMatchObject({ kind: 'release', revision: i - 1 });
        if (i === 2) worker.reply();
      }
    }
    api.closeVerovioChannel(current);
    expect(worker.terminated).toBe(true);
  });

  it.each([384 * 2 ** 20, 385 * 2 ** 20, undefined])('disposes immediately with heap %s', async heap => {
    const { api, channel, worker } = await prepared();
    const pending = api.prepareVerovio(doc(), channel);
    worker.reply({ heap });
    await pending;
    api.closeVerovioChannel(channel);
    expect(worker.terminated).toBe(true);
  });

  it('terminates during a shared import even after its first reader has left', async () => {
    const { api, channel, worker } = await prepared();
    const b = api.openVerovioChannel(), next = doc();
    const first = api.prepareVerovio(next, channel), second = api.prepareVerovio(next, b);
    api.closeVerovioChannel(channel);
    expect(worker.terminated).toBe(false);
    api.closeVerovioChannel(b);
    expect(worker.terminated).toBe(true);
    await expect(first).rejects.toThrow('disposed');
    await expect(second).rejects.toThrow('disposed');
  });

  it('does not revive a stopped import when its restart races a keyed change', async () => {
    const { api, channel, worker } = await prepared();
    const first = api.prepareVerovio(doc(), channel);
    api.reduceChunkSize();
    api.closeVerovioChannel(channel);
    api.openVerovioChannel();
    api.warmVerovio();
    await expect(first).rejects.toMatchObject({ code: 'superseded' });
    expect(worker.terminated).toBe(true);
    expect(FakeWorker.started[1].messages.map(m => m.kind)).toEqual(['configure']);
  });

  it('does not spend the layout retry on a second failed baseline import', async () => {
    const { api, channel, worker } = await prepared();
    const layout = api.probeVerovio(doc(), channel, 1, view, {}, 1);
    worker.reply({ error: 'restart', code: 'restarted' });
    await vi.waitFor(() => expect(worker.messages.filter(m => m.kind === 'import')).toHaveLength(3));
    worker.reply({ error: 'restart', code: 'restarted' });
    await expect(layout).rejects.toMatchObject({ code: 'restarted' });
    expect(worker.messages.filter(m => m.kind === 'import')).toHaveLength(3);
  });

  it('does not post a layout after closing while awaiting a cached baseline', async () => {
    const { api, channel, worker, source } = await prepared();
    const layout = api.probeVerovio(source, channel, 1, view, {}, 1);
    api.closeVerovioChannel(channel);
    expect(worker.terminated).toBe(true);
    api.openVerovioChannel();
    api.warmVerovio();
    await expect(layout).rejects.toMatchObject({ code: 'superseded' });
    expect(FakeWorker.started[1].messages).toHaveLength(1);
  });

  it('terminates immediately with an outstanding render on an already closed channel', async () => {
    const { api, channel, worker, source } = await prepared();
    const b = api.openVerovioChannel();
    const layout = api.renderVerovioPages(source, channel, 1, view, {}, [1]);
    await vi.waitFor(() => expect(worker.messages.at(-1).kind).toBe('render'));
    api.closeVerovioChannel(channel);
    expect(worker.terminated).toBe(false);
    api.closeVerovioChannel(b);
    expect(worker.terminated).toBe(true);
    await expect(layout).rejects.toThrow('disposed');
  });

  it('does not keep a failed generation even after a subsequent successful import', async () => {
    const { api, channel, worker } = await prepared();
    const other = api.openVerovioChannel();
    const failed = api.prepareVerovio(doc(), channel);
    worker.reply({ error: 'invalid score' });
    await expect(failed).rejects.toThrow('invalid score');
    api.closeVerovioChannel(channel);
    expect(worker.terminated).toBe(false);
    const retry = api.prepareVerovio(doc(), other);
    worker.reply();
    await retry;
    api.closeVerovioChannel(other);
    expect(worker.terminated).toBe(true);
  });

  it('allows a completed superseded layout on a healthy worker', async () => {
    const { api, channel, worker, source } = await prepared();
    const layout = api.probeVerovio(source, channel, 1, view, {}, 1);
    await vi.waitFor(() => expect(worker.messages.at(-1).kind).toBe('probe'));
    worker.reply({ code: 'superseded', error: 'older ticket', heap: undefined });
    await expect(layout).rejects.toMatchObject({ code: 'superseded' });
    api.closeVerovioChannel(channel);
    api.openVerovioChannel();
    await Promise.resolve();
    expect(worker.terminated).toBe(false);
  });

  it.each(['reply', 'error'])('ignores a stale %s while the replacement has a live request', async kind => {
    const { api, channel, worker } = await prepared();
    const failed = api.prepareVerovio(doc(), channel);
    worker.crash();
    await expect(failed).rejects.toThrow('worker crashed');
    const live = api.prepareVerovio(doc(), channel);
    const current = FakeWorker.started[1];
    if (kind === 'reply') worker.reply({ id: current.messages.at(-1).id, value: { wrong: true } });
    else worker.crash();
    current.reply({ value: { measureIds: ['correct'] } });
    await expect(live).resolves.toEqual({ measureIds: ['correct'] });
    expect(current.terminated).toBe(false);
  });

  it('starts fresh after silent warmup and first-request module failures', async () => {
    const api = await runtime();
    const first = api.openVerovioChannel();
    api.warmVerovio();
    // Configure swallows module rejection. Without a request there is no reply to inspect.
    api.closeVerovioChannel(first);
    const second = api.openVerovioChannel();
    const pending = api.prepareVerovio(doc(), second);
    expect(FakeWorker.started[0].terminated).toBe(true);
    FakeWorker.started[1].reply({ error: 'Could not load Verovio', heap: undefined });
    await expect(pending).rejects.toThrow('Could not load Verovio');
    api.closeVerovioChannel(second);
    expect(FakeWorker.started[1].terminated).toBe(true);
    const fresh = api.prepareVerovio(doc(), api.openVerovioChannel());
    FakeWorker.started[2].reply();
    await fresh;
  });

  it('preloadVerovio(base) warms with the host files and does nothing on a server', async () => {
    const { preloadVerovio } = await runtime();
    preloadVerovio('https://cdn.example/v/');
    expect(FakeWorker.started[0].messages[0].files.toolkit).toBe('https://cdn.example/v/verovio.mjs');
    vi.resetModules();
    vi.stubGlobal('window', undefined);
    (await runtime()).preloadVerovio();
    expect(FakeWorker.started).toHaveLength(1);
  });
});

describe('Verovio warm-up (worker)', () => {
  const flag = '__pepperscoreTestModuleCreated';
  beforeEach(() => {
    vi.resetModules();
    vi.stubGlobal('self', { postMessage: () => {} });
    delete (globalThis as Record<string, unknown>)[flag];
  });
  afterEach(() => vi.unstubAllGlobals());

  it('swallows a failed module import at configure and reports it on the first request', async () => {
    const reply = vi.fn();
    const scope = { postMessage: reply, onmessage: (_event: { data: unknown }) => {} };
    vi.stubGlobal('self', scope);
    await import('./verovio.worker');
    const module = `data:text/javascript,${encodeURIComponent(`globalThis.${flag} = true; throw Error('unavailable');`)}`;
    const toolkit = 'data:text/javascript,export class VerovioToolkit {}';
    scope.onmessage({ data: { kind: 'configure', files: { module, toolkit } } });
    await vi.waitFor(() => expect(Reflect.get(globalThis, flag)).toBe(true));
    expect(reply).not.toHaveBeenCalled();
    const bytes = new TextEncoder().encode('<score-partwise/>').buffer;
    scope.onmessage({ data: { id: 1, kind: 'import', revision: 1, bytes } });
    await vi.waitFor(() => expect(reply).toHaveBeenCalledWith(expect.objectContaining({
      id: 1, error: expect.stringContaining('Could not load Verovio'),
    })));
  });

  it('imports and instantiates Verovio on configure, before any request', async () => {
    await import('./verovio.worker');
    const module = `data:text/javascript,${encodeURIComponent(`export default async () => { globalThis.${flag} = true; return {}; };`)}`;
    const toolkit = `data:text/javascript,${encodeURIComponent('export class VerovioToolkit {} export function enableLogToBuffer() {}')}`;
    const self = (globalThis as unknown as { self: { onmessage: (event: { data: unknown }) => void } }).self;
    self.onmessage({ data: { kind: 'configure', files: { module, toolkit } } });
    await vi.waitFor(() => expect((globalThis as Record<string, unknown>)[flag]).toBe(true));
  });
});
