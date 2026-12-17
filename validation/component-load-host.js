import { createElement } from 'react';
import { createRoot } from 'react-dom/client';

const root = createRoot(document.querySelector('#host'));
const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
const listeners = new Set();
let time = -1;
const clock = {
  now: () => time,
  playing: false,
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
function tick(seconds) {
  time = seconds;
  for (const listener of listeners) listener({ type: 'seek', time });
}

let PepperScore, song, target, layout, marks, ready, seeks, start;
const elapsed = () => Math.round((performance.now() - start) * 10) / 10;
const errors = [];
function assert(condition, message) {
  if (!condition) throw new Error(message);
}
function render(next, keyed, control) {
  const onReady = info => {
    ready.push(info);
    marks.ready ??= elapsed();
  };
  if (control === 'stale') return onReady(next); // Lie about the new score but keep the previous SVG.
  root.render(createElement(PepperScore, {
    key: keyed ? next.title : 'reader', musicXml: next.xml, chrome: 'minimal', clock,
    assetBaseUrl: '/local/', onReady, onError: error => errors.push(String(error)),
    onSeek: seconds => { if (control !== 'seek') seeks.push(seconds); },
  }));
}

function visible(element) {
  return element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
}
function fullyShown(heads) {
  const checked = new Set();
  for (const head of heads) {
    for (let node = head; node && !checked.has(node); node = node.parentElement) {
      checked.add(node);
      const style = getComputedStyle(node);
      if (style.opacity !== '1' || style.filter.includes('opacity(') || style.visibility !== 'visible') return false;
      for (const animation of node.getAnimations()) {
        if (animation.playState === 'finished') continue;
        if (animation.effect.getKeyframes().some(key => ['opacity', 'transform', 'scale', 'rotate', 'translate'].some(name => name in key))) return false;
      }
    }
  }
  return true;
}
// Hit testing ignores pointer-transparent siblings and pseudo-elements.
// Check the whole document for active fades, including during the click.
function fading() {
  return document.getAnimations().some(animation => animation.playState !== 'finished' &&
    animation.effect.getKeyframes().some(key => 'opacity' in key));
}
function geometry() {
  const svg = document.querySelector('.score-system[data-system="0"] svg');
  if (!svg || document.querySelectorAll('.score-system[data-system="0"] svg[data-music-font]').length !== 1) return;
  const heads = [...svg.querySelectorAll('.reader-note .notehead')];
  if (heads[0]?.dataset.pitch !== song.first || heads[1]?.dataset.pitch !== song.second) return;
  marks.svg ??= elapsed();
  if (document.querySelector('.score-loading,.font-load-progress')) return;
  const content = svg.closest('.score-content');
  const style = getComputedStyle(content);
  if (!visible(heads[0]) || content.classList.contains('is-painting')) return;
  marks.visible ??= elapsed();
  if (style.transform !== 'none' || content.getAnimations().length || !fullyShown(heads) || fading()) return;
  const fonts = [...document.fonts];
  if (document.fonts.status !== 'loaded' || fonts.some(face => face.status === 'error') ||
      !fonts.some(face => face.family === 'Bravura' && face.status === 'loaded') || svg.dataset.musicFont !== 'Bravura') return;
  const viewport = svg.closest('.score-viewport').getBoundingClientRect();
  const bounds = svg.getBoundingClientRect();
  assert(bounds.top >= viewport.top - 1 && bounds.bottom <= viewport.bottom + 1 &&
    bounds.left >= viewport.left - 1 && bounds.right <= viewport.right + 1, 'clipped first system');
  const boxes = heads.map(head => head.getBoundingClientRect());
  assert(bounds.top >= -1 && bounds.bottom <= innerHeight + 1 && bounds.left >= -1 && bounds.right <= innerWidth + 1, 'first SVG outside screen');
  for (const [index, box] of boxes.entries()) {
    assert(visible(heads[index]) && box.width > 2 && box.height > 2 &&
      box.left >= Math.max(viewport.left, bounds.left) - 1 && box.right <= Math.min(viewport.right, bounds.right) + 1 &&
      box.top >= Math.max(viewport.top, bounds.top) - 1 && box.bottom <= Math.min(viewport.bottom, bounds.bottom) + 1, 'clipped or hidden first-system note');
  }
  target = heads[1];
  return JSON.stringify([bounds, ...boxes]);
}

function checkCallbacks() {
  assert(!errors.length, errors.join(', '));
  assert(ready.length === 1 && ready[0].title === song.title && ready[0].measures === song.measures, 'wrong or duplicate onReady');
  assert(listeners.size === 1 && window.__pepperscoreVerovioChannels === 1, 'expected one clock and channel');
}
window.begin = async ({ next, hostAssets, keyed, control, timeout }) => {
  song = next;
  ready = [];
  seeks = [];
  marks = {};
  start = performance.now();
  if (!PepperScore) {
    const early = performance.getEntriesByType('resource').find(entry => !hostAssets.includes(new URL(entry.name).pathname));
    assert(!early, 'unexpected pre-clock resource: ' + early?.name);
    [{ PepperScore }] = await Promise.all([import('pepperscore'), import('pepperscore/style.css')]);
  }
  marks.mount = elapsed();
  render(song, keyed, control);
  let previous;
  while (elapsed() < timeout) {
    await frame();
    assert(!errors.length, errors.join(', '));
    let current = geometry();
    if (control === 'fade' && current && marks.cover === undefined) {
      const style = document.createElement('style');
      style.textContent = '@keyframes veil { from { opacity: 1 } to { opacity: 0 } } .reader-area::after { content:""; position:fixed; inset:0; background:white; z-index:999999; pointer-events:none; animation:veil 120ms linear forwards }';
      document.head.append(style);
      marks.cover = elapsed();
      assert(fading(), 'missing fade control');
      current = geometry();
    }
    if (current && current === previous && ready.length) {
      checkCallbacks();
      assert(!document.querySelector('.playback-line,.reader-note.is-playing'), 'stale cursor');
      const box = target.getBoundingClientRect();
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      assert(document.elementFromPoint(x, y)?.closest('.reader-note') === target.closest('.reader-note'), 'blocked note');
      layout = current;
      marks.stable = elapsed();
      if (control === 'fade') {
        const opacity = getComputedStyle(document.querySelector('.reader-area'), '::after').opacity;
        assert(opacity === '0' && marks.stable - marks.cover >= 120, 'stable before cover cleared');
        marks.coverOpacity = Number(opacity);
      }
      return { x, y };
    }
    previous = current;
  }
  if (marks.visible && !fullyShown([...document.querySelectorAll('.score-system[data-system="0"] .notehead')])) {
    throw new Error('notation opacity or animation prevented stability');
  }
  throw new Error('no stable requested notation, expected ' + song.first + ', saw ' + document.querySelector('.notehead')?.dataset.pitch);
};

window.finish = async timeout => {
  const sought = () => seeks.length === 1 && Math.abs(seeks[0] - song.onset) < 0.001;
  assert(sought(), 'missing, duplicate or wrong seek: ' + JSON.stringify(seeks));
  marks.seek = elapsed();
  tick(song.onset + 0.01);
  while (elapsed() < timeout) {
    await frame();
    const line = document.querySelector('.playback-line');
    if (!line || !target.closest('.reader-note.is-playing')) continue;
    const box = target.getBoundingClientRect();
    const cursor = line.getBoundingClientRect();
    assert(visible(line) && cursor.height && cursor.width && cursor.x >= box.left - 2 && cursor.x <= box.right + 2 &&
      cursor.top <= box.y && cursor.bottom >= box.bottom && document.querySelectorAll('.reader-note.is-playing').length === 1, 'wrong cursor');
    marks.end = elapsed();
    marks.component = Math.round((marks.end - marks.mount) * 10) / 10;
    assert(geometry() === layout, 'layout shifted during interaction');
    assert(document.querySelectorAll('.playback-line').length === 1, 'duplicate cursor');
    await frame();
    assert(layout === geometry() && sought(), 'layout or seek changed after interaction');
    checkCallbacks();
    tick(-1);
    await frame();
    await frame();
    return marks;
  }
  throw new Error('host tick did not highlight the clicked note');
};
window.inspectTrial = () => ({ start: performance.timeOrigin + start, marks, seeks, errors, ready: ready.map(r => r.title),
  channels: window.__pepperscoreVerovioChannels, subscriptions: listeners.size });
window.dispose = async () => {
  root.unmount();
  await frame();
  await frame();
  assert(!listeners.size && !window.__pepperscoreVerovioChannels, 'clock or channel leak');
};

window.lifecycle = async (songs, timeout) => {
  root.unmount();
  const [{ exercise }, { PepperScore }] = await Promise.all([
    import('./component-load-lifecycle.js'), import('pepperscore'), import('pepperscore/style.css'),
  ]);
  return exercise({ createRoot, createElement, PepperScore, songs, clock, tick, listeners, assert, frame, timeout });
};

// Sample the composited viewport after end. A non-interactive pseudo-element can
// cover every glyph while leaving DOM visibility and the click target intact.
window.checkPixels = async png => {
  const bytes = Uint8Array.from(atob(png), c => c.charCodeAt(0));
  const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
  const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const [, ...boxes] = JSON.parse(layout);
  const fractions = boxes.map(box => {
    const x = Math.ceil(box.left), y = Math.ceil(box.top);
    const w = Math.floor(box.right) - x, h = Math.floor(box.bottom) - y;
    const { data } = ctx.getImageData(x - 2, y - 2, w + 4, h + 4);
    let dark = 0, light = 0;
    for (let i = 0; i < data.length; i += 4) {
      const col = (i / 4) % (w + 4), row = Math.floor(i / 4 / (w + 4));
      if (Math.min(data[i], data[i + 1], data[i + 2]) > 210) light++;
      if (col >= 2 && col < w + 2 && row >= 2 && row < h + 2 &&
          Math.max(data[i], data[i + 1], data[i + 2]) < 150) dark++;
    }
    assert(light * 4 / data.length >= 0.1, 'missing contrast around notehead');
    return dark / (w * h);
  });
  const minimum = Math.min(...fractions);
  assert(minimum >= 0.35, 'insufficient notehead ink: ' + minimum);
  assert(layout === geometry(), 'notation changed before pixel check');
  checkCallbacks();
  return Math.round(1000 * minimum) / 1000;
};
window.preloadReader = () => import('pepperscore').then(() => {});
