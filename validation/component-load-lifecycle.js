// Untimed adversarial checks in a separate document.
export async function exercise({ createRoot, createElement, PepperScore, songs, clock, tick, listeners, assert, frame, timeout }) {
  const host = document.querySelector('#host');
  const other = document.body.appendChild(document.createElement('div'));
  const callbacks = [], errors = [];
  const until = async test => {
    const start = performance.now();
    while (!test()) {
      assert(performance.now() - start < timeout, 'lifecycle timeout: ' + test);
      await frame();
    }
  };
  const reader = (next, adapter = clock) => createElement(PepperScore, {
    musicXml: next.xml, chrome: 'minimal', clock: adapter, verovioBaseUrl: '/custom/', assetBaseUrl: '/local/',
    onReady: info => callbacks.push(info.title), onError: error => errors.push(error.message),
  });
  const channels = () => window.__pepperscoreVerovioChannels;
  const interrupted = createRoot(other);
  interrupted.render(reader(songs[0]));
  await until(() => channels() === 1);
  interrupted.unmount();
  await until(() => !channels() && !window.trace().active);

  const main = createRoot(host);
  main.render(reader({ xml: '<bad/>' }));
  await until(() => errors.length);
  assert(errors.length === 1 && !callbacks.length, 'invalid score reported ready');
  for (const next of songs.slice(0, 3)) {
    main.render(reader(next));
    await frame();
  }
  await until(() => callbacks.includes('Compound'));
  assert(callbacks.join() === 'Compound', 'superseded score reported ready');
  const second = createRoot(other);
  const paused = { playing: false, now: () => -1, subscribe: () => () => {} };
  second.render(reader(songs[3], paused));
  await until(() => callbacks.includes('Long') && listeners.size === 1);
  assert(channels() === 2 && host.querySelector('.notehead').dataset.pitch === 'G' &&
    other.querySelector('.notehead').dataset.pitch === 'A', 'cross-reader notation');
  // Bar 16 in 6/8 at quarter = 120.
  tick(22.51);
  await until(() => host.querySelector('.reader-note.is-playing'));
  const system = host.querySelector('.reader-note.is-playing').closest('.score-system');
  system.scrollIntoView();
  await frame();
  const note = system.querySelector('.is-playing .notehead').getBoundingClientRect();
  assert(Number(system.dataset.system) > 0 && note.top >= 0 && note.bottom <= innerHeight &&
    system.querySelector('.playback-line') && !other.querySelector('.playback-line'), 'cursor did not reach a later system in isolation');
  second.unmount();
  assert(channels() === 1 && listeners.size === 1 && errors.length === 1, 'reader interference');
  tick(-1);
  const heaps = [];
  for (let round = 0; round < 4; round++) {
    for (const next of songs.slice(0, 4)) {
      const title = next.title + round;
      main.render(reader({ xml: next.xml.replace(next.title, title) }));
      await until(() => callbacks.at(-1) === title);
    }
    await until(() => !host.querySelector('.score-loading,.is-painting'));
    heaps.push(await window.sampleHeap());
  }
  assert(errors.length === 1 && listeners.size === 1 && channels() === 1 && !window.trace().audio, 'navigation leak');
  main.unmount();
  await until(() => !channels() && !window.trace().active && !listeners.size);
  return { heaps, callbacks, invalidErrors: errors.length, system: system.dataset.system, channels: channels(), audio: window.trace().audio };
}
