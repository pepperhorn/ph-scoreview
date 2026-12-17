import assert from 'node:assert/strict';

export async function checkMeasureSeek(page) {
  for (const order of ['measure then play', 'play then measure', 'direct then play', 'direct seek supersedes pending measure', 'stop invalidates pending measure']) {
    await page.evaluate(async () => { await proof.arm(); });
    await page.evaluate(async order => {
      if (order === 'direct then play') proof.seek(12);
      else if (order !== 'play then measure') proof.seekToMeasure(order === 'direct seek supersedes pending measure' ? 2 : 3);
      const play = proof.playReader();
      if (order === 'play then measure') proof.seekToMeasure(3);
      if (order === 'direct seek supersedes pending measure') proof.seek(12);
      if (order === 'stop invalidates pending measure') proof.stop();
      await play;
    }, order);

    const stopped = order === 'stop invalidates pending measure';
    if (stopped) {
      const time = await page.evaluate(() => proof.context.currentTime);
      await page.waitForFunction(time => proof.captured() >= time + .35, time);
      assert.deepEqual(await page.evaluate(() => [proof.seconds(), proof.attacks.length, proof.starts.length, proof.status.play]),
        [0, 0, 0, 0], 'stop discards the unresolved measure request');
      await page.evaluate(() => proof.playReader());
    }
    await page.waitForFunction(() => proof.status.play === 1 && proof.captured() > proof.attacks[0]?.time + .25);
    const observed = await page.evaluate(() => ({
      pitches: proof.attacks.map(a => a.note),
      sources: proof.starts.length,
      cursor: document.querySelector('.reader-note.is-playing')?.id,
      seconds: proof.seconds(),
    }));
    const expectedSeconds = stopped ? 0 : 12;
    assert.deepEqual({ pitches: observed.pitches, sources: observed.sources, cursor: observed.cursor },
      { pitches: [stopped ? 60 : 65], sources: 1, cursor: stopped ? 'first' : 'fourth' }, order);
    assert.ok(observed.seconds >= expectedSeconds + .1 && observed.seconds < expectedSeconds + 2,
      `${order}: unexpected playhead ${observed.seconds}`);
    console.log('Plain reader:', order, observed);
    await page.reload();
    await page.waitForFunction(() => window.proof?.status.ready.length);
  }

  await page.evaluate(() => proof.useClock());
  await page.waitForFunction(() => !document.querySelector('.ps-compact-play'));
  await page.evaluate(async () => { proof.seekToMeasure(3); await proof.playReader(); });
  await page.waitForFunction(() => proof.status.seeks.length);
  const hostSeek = await page.evaluate(() => ({
    requests: proof.status.seeks, attacks: proof.attacks.length, starts: proof.starts.length, plays: proof.status.play,
  }));
  assert.deepEqual(hostSeek, { requests: [12], attacks: 0, starts: 0, plays: 0 });
  console.log('Plain reader: host clock measure seek', hostSeek);
}

const harmony = (root, kind = 'major', bass) => `<harmony><root><root-step>${root}</root-step></root><kind>${kind}</kind>${bass ? `<bass><bass-step>${bass}</bass-step></bass>` : ''}</harmony>`;
const rest = '<note><rest measure="yes"/><duration>4</duration></note>';
const signal = (sound) => `<direction><direction-type><words>Navigation</words></direction-type><sound ${sound}/></direction>`;
const head = '<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>';
const repeat = (where, direction) => `<barline location="${where}"><repeat direction="${direction}"/></barline>`;
const ending = (where, number, type, after = '') => `<barline location="${where}"><ending number="${number}" type="${type}"/>${after}</barline>`;

function score(measures) {
  return `<score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Melody</part-name></score-part></part-list>
    <part id="P1">${measures.map((body, i) => `<measure number="${i + 1}">${body}</measure>`).join('')}</part></score-partwise>`;
}

export async function checkForwardHolds(page) {
  const routes = [
    { name: 'second ending', form: target => score([
      head + repeat('left', 'forward') + harmony('C') + rest,
      ending('left', 1, 'start') + harmony('G', 'dominant') + rest + ending('right', 1, 'stop', '<repeat direction="backward"/>'),
      ending('left', 2, 'start') + target + rest + ending('right', 2, 'discontinue'),
      harmony('C', 'none') + rest,
    ]), restart: 8, jump: 12, end: 16, landingBar: 2 },
    { name: 'coda', form: target => score([
      head + signal('segno="S"') + harmony('C') + rest,
      rest + signal('tocoda="C"'),
      harmony('G', 'dominant') + rest + signal('dalsegno="S"'),
      signal('coda="C"') + target + rest,
      harmony('C', 'none') + rest,
    ]), restart: 12, jump: 20, end: 24, landingBar: 3 },
  ];
  const c = [60, 64, 67], fOverC = [60, 65, 69];
  for (const { name, form, restart, jump, end, landingBar } of routes) {
    for (const [description, target, newChords, newBass] of [
      ['implicit hold', '', c, 36],
      ['repeated symbol', harmony('C'), c, 36],
      ['chords change', harmony('F', 'major', 'C'), fOverC, 36],
      ['bass changes', harmony('C', 'major', 'D'), c, 38],
    ]) {
      const label = `${name}: ${description}`;
      const xml = form(target);
      const result = await page.evaluate(xml => proof.project(xml, 60), xml);
      assert.deepEqual(result.roadmap.segments.map(s => s.from.bar), [0, 0, landingBar], name);
      const spans = (events, role, at) => events.filter(a => a.partId === `backing:${role}` && a.startSeconds >= at)
        .map(a => [a.midi, a.startSeconds, a.soundEndSeconds]);
      const changedChords = newChords.some((pitch, i) => pitch !== c[i]);
      const chords = spans(result.backing, 'chords', restart);
      const bass = spans(result.backing, 'bass', restart);
      assert.deepEqual(chords, [
        ...c.map(pitch => [pitch, restart, changedChords ? jump : end]),
        ...(changedChords ? newChords.map(pitch => [pitch, jump, end]) : []),
      ], `${label} chord spans`);
      assert.deepEqual(bass, newBass === 36 ? [[36, restart, end]] : [[36, restart, jump], [newBass, jump, end]],
        `${label} bass spans`);
      const from = jump + .5;
      const resumed = await page.evaluate(({ xml, from }) => proof.project(xml, 60, from), { xml, from });
      assert.equal(resumed.backing.length, newChords.length + 1, `${label} seek restores each active pitch once`);
      assert.deepEqual(spans(resumed.backing, 'chords', from), newChords.map(pitch => [pitch, from, end]), `${label} remaining chords`);
      assert.deepEqual(spans(resumed.backing, 'bass', from), [[newBass, from, end]], `${label} remaining bass`);
      console.log('Forward hold:', label, { restart, jump, release: end, chords, bass });
    }
  }
}
