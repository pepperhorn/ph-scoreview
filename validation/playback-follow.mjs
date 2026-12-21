import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { startVite } from './lib/ports.mjs';

const { port, server } = await startVite();
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  async function open(query, width, height) {
    await page.setViewportSize({ width, height });
    await page.goto(`http://127.0.0.1:${port}/validation/playback-follow.html?${query}`);
    await page.waitForFunction(
      () => window.ready && document.querySelectorAll('.score-system').length > 8 && !document.querySelector('.score-loading')
    );
    // During the paint reveal a scaled score temporarily enlarges scrollHeight. Wait for the actual end.
    await page.waitForFunction(() => getComputedStyle(document.querySelector('.score-content')).transform === 'none');
    await page.evaluate(() => {
      view().scrollTop = view().scrollHeight;
    });
  }
  const top = () => page.evaluate(() => view().scrollTop);
  const emit = (type, time) => page.evaluate(([type, time]) => clock.emit(type, time), [type, time]);
  const measure = () =>
    page.evaluate(() => {
      const system = document.querySelector('.playback-line')?.closest('.score-system');
      if (!system) return null;
      const { top, bottom } = system.getBoundingClientRect();
      const next = system.nextElementSibling?.getBoundingClientRect();
      return {
        index: Number(system.dataset.system),
        top,
        bottom,
        next: next?.bottom,
        room: innerHeight - 84,
        scroll: view().scrollTop,
      };
    });
  async function settled(label) {
    await page
      .waitForFunction(
        () => {
          const current = document.querySelector('.playback-line')?.closest('.score-system');
          if (!current) return false;
          const { top, bottom } = current.getBoundingClientRect();
          const next = current.nextElementSibling?.getBoundingClientRect();
          return top >= 47 && top + Math.min(innerHeight - 84, (next?.bottom ?? bottom) - top) <= innerHeight - 35;
        },
        null,
        { timeout: 6000 }
      )
      .catch(async (error) => {
        throw Error(label + ' ' + JSON.stringify(await measure()) + ' ' + error);
      });
    await page.waitForTimeout(500);
    const m = await measure();
    assert.ok(m, label + ' missing cursor');
    const required = Math.min(m.room, (m.next ?? m.bottom) - m.top);
    assert.ok(m.top >= 47 && m.top + required <= m.room + 49, label + ' ' + JSON.stringify(m));
    return m;
  }
  for (const [w, h] of [
    [1280, 820],
    [390, 844],
    [844, 320],
  ]) {
    await open('host', w, h);
    const end = await top();
    await page.evaluate(() => {
      window.steps = [];
      view().addEventListener('scroll', () => steps.push(view().scrollTop));
    });
    await emit('play', 0);
    const first = await settled('opening');
    assert.equal(first.index, 0);
    const steps = await page.evaluate(() => window.steps);
    assert.ok(steps.some(n => n > first.scroll + 1 && n < end - 1), 'smooth return to opening');
    assert.ok(steps.every((n, i) => !i || n <= steps[i - 1]), 'no bounce on restart');
    const samples = [];
    for (const t of [8, 16, 24, 30.5, 32, 40, 48, 56, 64]) {
      await page.evaluate((time) => {
        clock.time = time;
      }, t);
      await page.waitForFunction(
        (time) => Number(document.querySelector('.playback-line')?.parentElement.dataset.system) === Math.floor(time / 8),
        t
      );
      const m = await settled('at ' + t);
      samples.push(m.scroll);
    }
    assert.ok(
      samples.every((n, i) => !i || n >= samples[i - 1]),
      'forward only'
    );
    assert.ok(samples.at(-1) > first.scroll, 'several systems crossed');
    assert.equal(samples[2], samples[3], 'no second movement within a system at bar eight half-rest');
    assert.equal(await page.evaluate(() => document.querySelector('.score-viewport').scrollTop), 0, 'no competing reader scroll');
    await emit('seek', 191);
    await page.waitForFunction(
      () => !document.querySelector('.playback-line')?.parentElement.nextElementSibling && document.querySelector('.playback-line')
    );
    const last = await settled('last');
    assert.equal(last.next, undefined);
    console.log(w, h, first, samples, last);
  }
  await open('native', 1280, 820);
  await page.evaluate(() => ref.current.play());
  await settled('native start');
  await page.evaluate(() => ref.current.seek(88));
  await page.waitForFunction(() => document.querySelector('.playback-line')?.parentElement.dataset.system === '11');
  await settled('native seek');
  await page.evaluate(() => ref.current.seek(0));
  await page.waitForFunction(() => view().scrollTop < 2000);
  await page.evaluate(() => ref.current.stop());
  const stopped = await top();
  await page.waitForTimeout(600);
  assert.equal(await top(), stopped, 'native stop cancels movement');
  await open('disabled', 390, 844);
  const internalEnd = await top();
  assert.ok(internalEnd > 1000);
  await emit('play', 0);
  await page.waitForSelector('.playback-line');
  await page.waitForTimeout(600);
  assert.equal(await top(), internalEnd, 'disabled internal follow');
  // Disable ownership while playing. A held note should resume follow after either manual gesture.
  await open('host&disabled', 390, 844);
  const parked = await top();
  await emit('play', 0);
  await page.waitForSelector('.playback-line');
  await page.waitForTimeout(600);
  assert.equal(await top(), parked, 'disabled follow leaves host alone');
  await page.evaluate(() => render(true));
  await settled('re-enabled');
  for (const kind of ['wheel', 'touch']) {
    await page.evaluate((kind) => {
      const el = view();
      if (kind === 'wheel') el.dispatchEvent(new WheelEvent('wheel', { deltaY: 500 }));
      else {
        el.dispatchEvent(new TouchEvent('touchstart', { touches: [new Touch({ identifier: 1, target: el })] }));
        el.dispatchEvent(new TouchEvent('touchend'));
      }
      el.scrollTop = 1000;
    }, kind);
    await page.waitForTimeout(1500);
    assert.equal(await top(), 1000, kind + ' owns the viewport');
    await settled(kind + ' resumed without a new note');
  }
  await emit('seek', 160);
  await page.waitForFunction(() => view().scrollTop > 200);
  await emit('pause', 160);
  const paused = await top();
  await page.waitForTimeout(650);
  assert.equal(await top(), paused, 'pause cancels motion');
  await emit('seek', 0);
  await settled('paused seek to opening');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => {
    window.moves = [];
    view().addEventListener('scroll', () => moves.push(view().scrollTop));
  });
  await emit('play', 144);
  await page.waitForFunction(() => view().scrollTop > 1500);
  await settled('reduced motion');
  assert.equal(await page.evaluate(() => new Set(moves).size), 1, 'reduced motion jumps once');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await emit('seek', 0);
  await page.waitForFunction(() => view().scrollTop < 1500);
  await emit('seek', 96);
  await page.waitForFunction(() => document.querySelector('.playback-line')?.parentElement.dataset.system === '12');
  await settled('interrupted seek');
  await page.setViewportSize({ width: 844, height: 320 });
  await page.waitForTimeout(1000);
  await settled('resize');
  await emit('seek', 0);
  await page.evaluate(() => render(true, musicXml.replace('Piano', 'Replaced')));
  await page.waitForTimeout(1200);
  await settled('replacement');
  assert.deepEqual(errors, []);
  console.log('Native and external clocks, host and internal scrolling, manual overrides, cancellation and reduced motion passed');
} finally {
  await browser.close();
  server.kill();
}
