// Runs in the page. Keep only the live generation and numeric request metadata.
// A retained Worker object or a history of event payloads would bias the GC samples.
export function observe() {
  let generation = 0, active = 0, audio = 0, channels = 0, current, interrupt, interrupted;
  window.AudioContext = class extends AudioContext {
    constructor(...args) { super(...args); audio++; }
  };
  Object.defineProperty(window, '__pepperscoreVerovioChannels', {
    get: () => channels,
    set(count) {
      channels = count;
      if (count || !interrupted || interrupted.closed) return;
      const old = interrupted;
      old.closed = true;
      // Queued before a possible runtime disposal microtask. Only synchronous
      // termination with the designated request still pending can pass.
      queueMicrotask(() => { old.immediate = old.stopped; });
    },
  });
  window.Worker = class extends Worker {
    constructor(...args) {
      super(...args);
      active++;
      if (!String(args[0]).includes('verovio.worker')) return;
      const state = this.renderer = current = {
        generation: ++generation, pending: new Map(), baselines: new Set(), peak: 0, imports: 0,
      };
      this.addEventListener('message', ({ data }) => {
        const request = state.pending.get(data.id);
        if (!request) throw new Error('unmatched renderer reply');
        state.pending.delete(data.id);
        if (data.error !== undefined && data.code !== 'superseded') throw new Error(data.error);
        if (request.kind === 'import') state.baselines.add(request.revision);
        if (request.kind === 'release') state.baselines.delete(request.revision);
        if (data.heap) {
          state.heap = data.heap;
          state.peak = Math.max(state.peak, data.heap);
        }
      });
    }
    postMessage(message, ...rest) {
      const { kind, id, revision } = message;
      if (this.renderer && id !== undefined) {
        this.renderer.pending.set(id, { kind, revision });
        if (kind === 'import') this.renderer.imports++;
      }
      super.postMessage(message, ...rest);
      if (!this.renderer || kind !== interrupt?.kind) return;
      const { resolve, args } = interrupt;
      interrupt = undefined;
      interrupted = { kind, generation, id, stopped: false };
      queueMicrotask(() => resolve(window.begin(args)));
    }
    terminate() {
      if (this.renderer) {
        if (interrupted?.generation === this.renderer.generation) {
          interrupted.stopped = this.renderer.pending.has(interrupted.id);
        }
        if (current === this.renderer) current = undefined;
      }
      active--;
      super.terminate();
    }
  };
  window.replaceBusy = ({ kind, xml, args }) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('missing large score ' + kind)), args.timeout);
    interrupt = { kind, args, resolve(point) { clearTimeout(timer); resolve(point); } };
    interrupted = undefined;
    window.startLarge(xml);
  });
  window.reuseState = () => ({
    generation, active, audio, channels, interrupted, subscriptions: window.inspectTrial().subscriptions,
    pending: current?.pending.size, baselines: current?.baselines.size, imports: current?.imports,
    wasm: current?.heap, peak: current?.peak,
  });
}

// Playwright's page CDP session reports only the main isolate. Attach directly
// to the live dedicated worker for both collection and the used JS heap.
export async function workerHeap(browserSession) {
  const { targetInfos } = await browserSession.send('Target.getTargets');
  const targets = targetInfos.filter(t => t.type === 'worker' && t.url.includes('verovio.worker'));
  if (targets.length !== 1) throw new Error('expected one live engraving worker, got ' + targets.length);
  const targetId = targets[0].targetId;
  const { sessionId } = await browserSession.send('Target.attachToTarget', { targetId });
  async function send(id, method) {
    const event = 'Target.receivedMessageFromTarget';
    let listener, timer;
    try {
      return await new Promise((resolve, reject) => {
        timer = setTimeout(() => reject(new Error(method + ' timed out')), 15000);
        listener = packet => {
          if (packet.sessionId !== sessionId) return;
          const reply = JSON.parse(packet.message);
          if (reply.id !== id) return;
          if (reply.error) reject(new Error(reply.error.message));
          else resolve(reply.result);
        };
        browserSession.on(event, listener);
        browserSession.send('Target.sendMessageToTarget', { sessionId, message: JSON.stringify({ id, method }) }).catch(reject);
      });
    } finally {
      clearTimeout(timer);
      browserSession.off(event, listener);
    }
  }
  try {
    await send(1, 'HeapProfiler.collectGarbage');
    const { usedSize } = await send(2, 'Runtime.getHeapUsage');
    return { targetId, worker: usedSize };
  } finally {
    await browserSession.send('Target.detachFromTarget', { sessionId });
  }
}
