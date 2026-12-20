// Only loaded by the diagnostic arm. The archived runner still launches the
// browser, owns the clock and checks the screenshots, seek and cursor.
import { appendFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { instrument, resources } from './component-load-trace.mjs';

function observePage() {
  const transitions = [], requests = [];
  for (const type of ['transitionrun', 'transitionstart', 'transitionend', 'transitioncancel']) {
    document.addEventListener(type, event => {
      if (!event.target.matches?.('.score-content')) return;
      transitions.push({
        at: performance.timeOrigin + performance.now(), type, property: event.propertyName,
        elapsed: event.elapsedTime * 1000, painting: event.target.classList.contains('is-painting'),
      });
    }, true);
  }
  window.Worker = class extends Worker {
    constructor(...args) {
      super(...args);
      this.addEventListener('message', ({ data }) => {
        if (!data.id) return;
        const request = requests.find(row => row.worker === this.id && row.id === data.id);
        if (request) request.reply = {
          error: data.error, measures: data.value?.measures, pageCount: data.value?.pageCount,
          pages: data.value?.pages?.map(page => page.page),
        };
      });
    }
    postMessage(message, ...rest) {
      if (message.id) {
        const { id, kind, revision, channel, ticket, view, options, measures, pages } = message;
        requests.push({ worker: this.id, id, kind, revision, channel, ticket, view, options, measures, pages });
      }
      return super.postMessage(message, ...rest);
    }
  };
  window.readProfile = () => {
    const { events, ...state } = window.trace();
    return { ...window.inspectTrial(), ...state, events: events.splice(0),
      requests: requests.splice(0), transitions: transitions.splice(0) };
  };
}

// Playwright can attach after configure. Never stall a request for the observer.
// Entries use the worker's own time origin, translated to the page clock.
function observeRenderer() {
  const now = () => performance.timeOrigin + performance.now();
  const events = [];
  const mark = (kind, id) => events.push({ kind, id, at: now() });
  self.readRenderer = () => events.splice(0);
  mark('attached');
  self.addEventListener('message', ({ data }) => mark('arrival', data.id), true);
  // step() shifts one request from the serialized queue. Other arrays in
  // the worker may shift too. Only count protocol requests with an id.
  const shift = Array.prototype.shift;
  Array.prototype.shift = function () {
    const item = shift.call(this);
    if (item?.id && ['import', 'release', 'probe', 'render'].includes(item.kind)) mark('step', item.id);
    return item;
  };
  const send = self.postMessage;
  self.postMessage = function (reply, ...rest) {
    mark('reply', reply.id);
    return send.call(this, reply, ...rest);
  };

  // At instantiate both ES modules have already evaluated. Resolve the
  // existing toolkit namespace from the worker module map to time its
  // synchronous methods. No new URL, toolkit instance or factory invocation.
  const instantiate = WebAssembly.instantiate;
  WebAssembly.instantiate = function (...args) {
    mark('instantiate');
    const promise = instantiate.apply(this, args);
    promise.then(() => mark('instantiated'), () => mark('wasmError'));
    const toolkit = performance.getEntriesByType('resource').find(entry =>
      /\/verovio-(?!module-)[^/]+\.mjs$/.test(entry.name));
    if (toolkit) import(toolkit.name).then(({ VerovioToolkit }) => {
      for (const method of ['loadData', 'getMEI', 'redoLayout', 'renderToSVG']) {
        const original = VerovioToolkit.prototype[method];
        VerovioToolkit.prototype[method] = function (...params) {
          const at = now();
          try { return original.apply(this, params); }
          finally {
            const call = { kind: method, at, end: now() };
            if (method === 'loadData') call.inputLength = params[0].length;
            events.push(call);
          }
        };
      }
      mark('toolkitAttached');
    }).catch(() => mark('toolkitUnavailable'));
    return promise;
  };
}

const launch = chromium.launch.bind(chromium);
chromium.launch = async (...args) => {
  const browser = await launch(...args);
  const open = browser.newPage.bind(browser);
  browser.newPage = async options => {
    const page = await open(options);
    await page.addInitScript({ content: `(${instrument})(); (${observePage})();` });
    const hooks = new Map();
    page.on('worker', worker => {
      if (worker.url().includes('verovio.worker')) {
        hooks.set(worker, worker.evaluate(observeRenderer).catch(error => error.message));
      }
    });
    const save = record => appendFileSync('profile.ndjson', JSON.stringify(record) + '\n');
    const screenshot = page.screenshot.bind(page);
    page.screenshot = async (...params) => {
      const image = await screenshot(...params);
      const state = await page.evaluate(() => window.readProfile());
      const renderer = page.workers().find(worker => hooks.has(worker));
      if (!renderer) throw new Error('missing renderer');
      const error = await hooks.get(renderer);
      if (error) throw new Error(error);
      save({ ...state, renderer: await renderer.evaluate(() => self.readRenderer()),
        resources: await renderer.evaluate(resources), page: await page.evaluate(resources) });
      return image;
    };
    const close = browser.close.bind(browser);
    browser.close = async (...params) => {
      try { save({ teardown: await page.evaluate(() => window.trace()) }); }
      finally { await close(...params); }
    };
    return page;
  };
  return browser;
};
