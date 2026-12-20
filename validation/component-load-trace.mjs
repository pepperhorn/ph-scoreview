// Install only in diagnostic pages. Keep worker URLs, messages and scheduling intact.
export function instrument() {
  const events = [];
  let workers = 0, active = 0, audio = 0;
  window.AudioContext = class extends AudioContext {
    constructor(...args) { super(...args); audio++; }
  };
  window.Worker = class extends Worker {
    constructor(url, options) {
      super(url, options);
      this.id = ++workers;
      active++;
      this.record('start', String(url).split('/').pop());
      this.addEventListener('message', ({ data }) => this.record('receive', data.kind || data.id, data.heap));
    }
    record(action, value, heap) {
      events.push([performance.timeOrigin + performance.now(), this.id, action, value, heap]);
    }
    postMessage(message, ...rest) {
      this.record('send', message.kind, message.id);
      super.postMessage(message, ...rest);
    }
    terminate() {
      this.record('stop');
      active--;
      super.terminate();
    }
  };
  window.trace = () => ({ events, active, audio, channels: window.__pepperscoreVerovioChannels });
}

export function resources() {
  return performance.getEntriesByType('resource').map(entry => [
    entry.name.split('/').pop(), performance.timeOrigin + entry.startTime, entry.duration, entry.transferSize, entry.decodedBodySize,
  ]);
}

// Independent fresh worker. Production does not expose a boundary between import() and createModule().
export async function replay({ urls, resourceSource }) {
  const blob = new Blob([`
    const start = performance.now();
    const [wasm] = await Promise.all(${JSON.stringify(urls)}.map(url => import(url)));
    const imported = performance.now();
    await wasm.default();
    const ready = performance.now();
    postMessage({ imports: imported - start, factory: ready - imported, resources: (${resourceSource})() });
  `], { type: 'text/javascript' });
  const worker = new Worker(URL.createObjectURL(blob), { type: 'module' });
  return new Promise((resolve, reject) => {
    worker.onmessage = event => { worker.terminate(); resolve(event.data); };
    worker.onerror = event => reject(new Error(event.message));
  });
}
