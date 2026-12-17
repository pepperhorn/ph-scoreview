import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import toneMidi from '@tonejs/midi';
import { strToU8, zipSync } from 'fflate';

const fixture = name => readFile(new URL('./fixtures/' + name + '.musicxml', import.meta.url), 'utf8');

async function checkImports(page, xml) {
  const archive = zipSync({
    'META-INF/container.xml': strToU8('<container><rootfiles><rootfile full-path="parts.xml"/></rootfiles></container>'),
    'parts.xml': strToU8(xml),
  });
  const result = await page.evaluate(async ({ xml, bytes }) => {
    const { parseMusicXml, importMusicXmlText, importScoreFile } = await import('/packages/pepperscore/src/lib/import.ts');
    const { rolesFor } = await import('/packages/pepperscore/src/lib/part-roles/source.ts');
    const { resolvePartRoles } = await import('/packages/pepperscore/src/lib/part-roles/resolve.ts');
    const { readerPartsInfo } = await import('/packages/pepperscore/src/lib/instrument-switch-state.ts');
    const { baseTimelineFor } = await import('/packages/pepperscore/src/lib/playback/timeline.ts');
    const worker = text => importMusicXmlText(text, 'MusicXML', 0, true).score;
    const snapshot = (score, parts = {}, options = {}) => {
      const source = rolesFor(score);
      const { session, ...projection } = resolvePartRoles(score, {
        enabled: true, arrangement: 'ensemble', revision: '1', generate: ['chords', 'bass'], reference: true,
        host: { version: 1, parts, generated: { bass: { role: 'accompaniment', function: 'bass', gain: 75 } } },
        ...options,
      });
      return {
        projection, raw: score.parts.map(({ id, name, instrument, gmSoundfont }) => [id, name, instrument, gmSoundfont]),
        parts: [...source.parts].map(([id, { rawName, metadata, staves }]) => [id, rawName, metadata, staves]),
        mapping: [...source.parts.values()].flatMap(part => part.staves.map(staff => [staff.partId, staff.staff, staff.id])),
        diagnostics: source.diagnostics,
      };
    };
    const direct = parseMusicXml(xml, true);
    const imported = await worker(xml);
    const beforeTimeline = snapshot(imported);
    await baseTimelineFor(imported);
    const mxl = await importScoreFile(new File([new Uint8Array(bytes)], 'piano.mxl'), 0, true).score;
    const originalArchive = mxl.document.readOriginalBytes();
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    const serialise = element => new XMLSerializer().serializeToString(element);
    const roundTrip = serialise(doc);
    const timewise = '<score-timewise version="4.0">' + serialise(doc.querySelector('part-list')) + '<measure number="1">'
      + [...doc.querySelectorAll('part')].map(part => '<part id="' + part.id + '">' + part.firstElementChild.innerHTML + '</part>').join('')
      + '</measure></score-timewise>';
    const invalid = xml.replace('"gain":60', '"gain":60,"g\\u0061in":0');
    const badJSON = xml.replace('"gain":60', '"gain":"' + '\\"'.repeat(4096));
    const pianoField = doc.querySelector('score-part[id="P1"] [name="pepperscore.partRoles"]');
    const rejected = xml.replace(pianoField.textContent,
      '{"version":1,"role":"reference","gain":10,"g\\u0061in":20,"staves":{"2":{"gain":50}}}');
    const piano = xml.replace(pianoField.outerHTML, '');
    const split = piano.replace('>Piano<', '>Piano [REF]<');
    const override = { P1: { function: 'chords', gain: 40, staves: { 2: { role: 'accompaniment' } } } };
    const compare = async (text, parts, options) => [
      snapshot(parseMusicXml(text, true), parts, options), snapshot(await worker(text), parts, options),
    ];
    const embedded = fields => xml.replace(pianoField.textContent, JSON.stringify({ version: 1, ...fields }));
    const chords = { function: 'chords', visible: false, print: false };
    const reference = { staves: { 2: { role: 'reference' } } };
    const references = {
      host: await compare(piano, { P1: { ...chords, ...reference } }),
      accompaniment: await compare(piano, { P1: { ...chords, role: 'accompaniment', ...reference } }),
      mixed: await compare(embedded(chords), { P1: reference }),
      embedded: await compare(embedded({ ...chords, ...reference })),
      mute: await compare(piano, { P1: { mute: false, print: false, ...reference } }, { generate: [] }),
      emptyKey: await compare(xml.replace('"role":"reference"', '"role":"reference","staves":{"":{},"":{}}')),
      practice: await compare(xml.replace('"role":"reference"', '"role":"reference","gain":200'), {}, {
        legacy: { hiddenIds: ['P3-1'] }, practice: { targets: [{ partId: 'P1', staff: 2 }] },
      }),
    };
    const legacy = parseMusicXml(xml);
    const disabled = await importMusicXmlText(invalid).score;
    const original = score => new TextDecoder().decode(score.document.readOriginalBytes());
    return {
      direct: snapshot(direct), beforeTimeline, retained: snapshot({ ...imported }), mxl: snapshot(mxl), references,
      roundTrip: snapshot(parseMusicXml(roundTrip, true)), timewise: snapshot(await worker(timewise)),
      timewiseDirect: snapshot(parseMusicXml(timewise, true)),
      invalid: snapshot(parseMusicXml(invalid, true)), invalidWorker: snapshot(await worker(invalid)),
      badJSON: snapshot(parseMusicXml(badJSON, true)), badJSONWorker: snapshot(await worker(badJSON)),
      rejected: snapshot(parseMusicXml(rejected, true)), rejectedWorker: snapshot(await worker(rejected)),
      split: snapshot(parseMusicXml(split, true), override), splitWorker: snapshot(await worker(split), override),
      unchanged: [direct, imported].every(score => score.document.originalText === xml && original(score) === xml
        && score.document.engravingText.includes('Étude &amp; variations &lt;1&gt;')),
      archive: mxl.document.originalText === xml && mxl.document.format === 'mxl'
        && originalArchive.length === bytes.length && originalArchive.every((byte, i) => byte === bytes[i]),
      edition: new DOMParser().parseFromString(roundTrip, 'application/xml').querySelector('[name="edition"]').textContent,
      legacy: !rolesFor(legacy) && !rolesFor(disabled) && JSON.stringify(legacy) === JSON.stringify(direct)
        && JSON.stringify(legacy.parts) === JSON.stringify(imported.parts) && original(disabled) === invalid,
      reader: readerPartsInfo(imported).map(({ id, sourcePart }) => [id, sourcePart]),
    };
  }, { xml, bytes: Array.from(archive) });

  for (const key of ['beforeTimeline', 'retained', 'mxl', 'roundTrip', 'timewise', 'timewiseDirect']) {
    assert.deepEqual(result[key], result.direct, key);
  }
  assert.deepEqual([result.unchanged, result.archive, result.legacy, result.edition], [true, true, true, 'Étude & variations <1>']);
  assert.deepEqual(result.direct.mapping, [['P1', 1, 'P1-1'], ['P1', 2, 'P1-2'], ['A-B', 1, 'A-B-1'], ['P3', 1, 'P3-1']]);
  assert.deepEqual(result.reader, [['P1-1', 1], ['P1-2', 1], ['A-B-1', 2], ['P3-1', 3]]);
  assert.equal(result.direct.parts[1][1], 'Teacher [GUIDE]');
  const { projection } = result.direct;
  assert.deepEqual(projection.diagnostics, []);
  assert.deepEqual(projection.tracks.map(t => [t.id, t.name, t.role, t.function, t.gain]), [
    ['P1-1', 'Piano', 'melody', undefined, 100], ['P1-2', 'Piano · 2', 'accompaniment', 'chords', 100],
    ['A-B-1', 'Teacher', 'guide', 'melody', 60], ['P3-1', 'Chord Reference', 'reference', undefined, 100],
    ['backing:bass', 'Bass', 'accompaniment', 'bass', 75],
  ]);
  assert.deepEqual(projection.screen, ['P1-1', 'P3-1']);
  assert.deepEqual(projection.print, projection.screen);
  assert.deepEqual(projection.audio, ['P1-1', 'P1-2', 'A-B-1', 'backing:bass']);
  assert.deepEqual(projection.mixer, projection.audio);
  assert.deepEqual(projection.sounding, ['P1-1', 'P1-2', 'backing:bass']);
  assert.equal(projection.reference, false);
  for (const key of ['invalid', 'badJSON', 'rejected', 'split']) {
    assert.deepEqual(result[key + 'Worker'], result[key], key);
  }
  const rejected = result.rejected.projection;
  assert.deepEqual(result.rejected.diagnostics, [{ origin: 'embedded', target: 'P1', reason: 'Duplicate JSON key' }]);
  assert.deepEqual([rejected.audio, rejected.mixer, rejected.cursor, rejected.tracks[1].gain], [['A-B-1'], ['A-B-1'], undefined, 50]);
  const split = result.split.projection;
  assert.deepEqual(split.diagnostics, [{ origin: 'host', target: 'P1-1', reason: 'Conflicting reference override' }]);
  assert.deepEqual([split.tracks[1].function, split.tracks[1].gain, split.sounding], ['chords', 40, ['P1-2', 'backing:bass']]);
  for (const [name, [direct, worker]] of Object.entries(result.references)) {
    assert.deepEqual(worker, direct, name);
    const view = direct.projection;
    if (name === 'emptyKey' || name === 'practice') {
      assert.equal(view.tracks[3].role, 'reference');
      assert.ok(!view.audio.includes('P3-1') && !view.mixer.includes('P3-1'));
      if (name === 'practice') assert.deepEqual(view.screen, ['P1-2']);
    } else {
      assert.deepEqual(view.diagnostics, [], name);
      assert.deepEqual(view.screen, name === 'mute' ? ['P1-1', 'P1-2', 'P3-1'] : ['P3-1']);
      assert.deepEqual(view.print, ['P3-1']);
      assert.equal(view.tracks[1].function, undefined);
      assert.ok(!view.audio.includes('P1-2') && !view.mixer.includes('P1-2'));
      if (name !== 'mute') assert.deepEqual(view.sounding, ['P1-1', 'backing:bass']);
    }
  }
  for (const [value, reason] of [[result.invalid, 'Duplicate JSON key'], [result.badJSON, 'Invalid JSON']]) {
    assert.deepEqual(value.diagnostics, [{ origin: 'embedded', target: 'A-B', reason }]);
    assert.equal(value.projection.tracks[2].role, 'guide');
    assert.equal(value.projection.tracks[2].gain, 100);
    assert.equal(value.projection.tracks.length, 4);
    assert.ok(value.projection.diagnostics.some(item => item.origin === 'generation' && item.target === 'A-B-1'));
  }
  console.log('Part Roles worker, MXL, timewise, XML round trip and decoded duplicate diagnostics match', result.direct.mapping);
}

async function checkResolution(page, xml) {
  const tab = await fixture('guitar-tab-staves');
  const result = await page.evaluate(async ({ xml, tab }) => {
    const { parseMusicXml } = await import('/packages/pepperscore/src/lib/import.ts');
    const { resolvePartRoles, editSession } = await import('/packages/pepperscore/src/lib/part-roles/resolve.ts');
    const score = parseMusicXml(xml, true);
    const options = { enabled: true, arrangement: 'practice', revision: '1', generate: ['bass', 'chords', 'bass'] };
    const run = (patch = {}, source = score) => resolvePartRoles(source, { ...options, ...patch });
    const host = parts => ({ version: 1, parts });
    const view = ({ screen, print, mixer, sounding, cursor, tracks, diagnostics }) =>
      ({ screen, print, mixer, sounding, cursor, tracks, diagnostics });
    const split = run({ host: host({ P1: { role: 'guide', visible: true, gain: 80, mute: true,
      staves: { 2: { role: 'accompaniment', visible: false, gain: 0, mute: false, print: true } } } }) });
    const controlled = host({ P1: { staves: { 1: { visible: true, print: false } } } });
    const lh = { targets: [{ partId: 'P1', staff: 2 }] };
    const initial = run();
    let session = editSession(initial.session, initial.tracks[1].key, { gain: 35, print: false });
    session = editSession(session, initial.tracks[2].key, { mute: false, gain: 50 });
    session = editSession(session, initial.tracks[4].key, { gain: 45 });
    const left = run({ session, practice: lh, host: controlled });
    const right = run({ session, practice: { targets: [{ partId: 'P1', staff: 1 }], printReferences: true } });
    const restored = run({ session }, { ...score });
    const reference = run({ host: host({ P1: { visible: false, print: false } }) });
    const empty = run({ host: host({ P1: { visible: false, print: false }, P3: { visible: false, print: false } }) });
    const invalid = run({ host: host({ P3: { role: 'melody', gain: -1, audible: true, mixer: true } }) });
    const owner = run({ host: host({ P1: { staves: { 2: { audible: false } } } }) });
    const mirror = run({ host: host({ P1: { role: 'melody', staves: { 2: { role: 'guide' } } } }) }, parseMusicXml(tab, true));
    const unbound = parseMusicXml(xml.replace(/<identification>[\s\S]*?<\/identification>/g, '').replace('Teacher [GUIDE]', 'Tutor'), true);
    const legacy = { hiddenIds: ['P1-1'], trackVolumes: { 'P1-2': 100 } };
    const practice = run({ legacy, practice: lh }, unbound);
    const student = editSession(practice.session, practice.tracks[1].key, { gain: 30 });
    const exit = run({ legacy, session: student }, unbound);
    const disabled = run({ legacy, session: student, enabled: false }, unbound);
    return { split: view(split), left: view(left), right: view(right), restored: view(restored),
      empty: view(empty), reference: view(reference), invalid: view(invalid), owner: view(owner), mirror: view(mirror),
      practice: view(practice), exit: view(exit), disabled: view(disabled), cleared: !disabled.session, legacy };
  }, { xml, tab });
  const { split, left, right, restored, empty, reference, invalid, owner, mirror, practice, exit, disabled } = result;
  assert.deepEqual(split.tracks.slice(0, 2).map(t => [t.role, t.function, t.visible, t.print, t.mute, t.gain]), [
    ['guide', undefined, true, false, true, 80], ['accompaniment', 'chords', false, true, false, 0],
  ], 'split-staff precedence: host staff beats host part, which beats embedded staff');
  assert.deepEqual([left.screen, left.print, left.cursor], [['P1-1', 'P1-2', 'P3-1'], ['P1-2'], 'P1-2']);
  assert.deepEqual([right.screen, right.print, right.cursor], [['P1-1', 'P3-1'], ['P1-1', 'P3-1'], 'P1-1']);
  assert.deepEqual([restored.screen, restored.print, restored.cursor], [right.screen, right.print, 'P1-1']);
  for (const stage of [left, right, restored]) {
    assert.deepEqual(stage.mixer, ['P1-1', 'P1-2', 'A-B-1', 'backing:bass']);
    assert.deepEqual(stage.sounding, stage.mixer);
    assert.deepEqual(stage.tracks.map(t => t.gain), [100, 35, 50, 100, 45]);
    assert.deepEqual(stage.tracks.map(t => t.key), left.tracks.map(t => t.key));
  }
  assert.deepEqual([empty.screen, empty.print, empty.cursor, reference.screen, reference.cursor], [[], [], undefined, ['P3-1'], undefined]);
  assert.ok(empty.diagnostics.some(item => item.target === 'print'));
  assert.ok(invalid.diagnostics.some(item => item.target === 'P3' && item.origin === 'host'));
  assert.ok(!invalid.sounding.includes('P3-1') && !invalid.mixer.includes('P3-1'));
  assert.deepEqual(owner.sounding, ['P1-1', 'backing:bass']);
  assert.deepEqual(mirror.sounding, ['P1-1']);
  assert.ok(mirror.diagnostics.some(item => item.target === 'P1/2'));
  assert.deepEqual(practice.screen, ['P1-2']);
  assert.ok(practice.sounding.includes('P1-1'));
  assert.deepEqual([exit.tracks[1].gain, result.legacy.trackVolumes['P1-2'], disabled.tracks[1].gain, result.cleared], [30, 100, 100, true]);
  assert.deepEqual(disabled.sounding, ['P1-2', 'A-B-1', 'P3-1']);
  console.log('Split-staff precedence, classified guide, silent owner, mirrored TAB, practice cursor and baseline passed');
}

async function checkUnsupported(page) {
  const midi = new toneMidi.Midi();
  const track = midi.addTrack();
  track.name = 'Teacher [GUIDE]';
  track.addNote({ midi: 60, ticks: 0, durationTicks: midi.header.ppq });
  const result = await page.evaluate(async bytes => {
    const { parseAbc, parseMei, parseMidi } = await import('/packages/pepperscore/src/lib/import.ts');
    const { resolvePartRoles } = await import('/packages/pepperscore/src/lib/part-roles/resolve.ts');
    const abc = await parseAbc('X:1\nM:4/4\nL:1/4\nV:1 name="Teacher [GUIDE]"\nK:C\n[V:1] CDEF |');
    const mei = parseMei('<mei><staffDef n="1" label="Piano [ACC]"/><measure><staff n="1"><layer><note pname="c" oct="4" dur="4"/></layer></staff></measure></mei>');
    const midi = await parseMidi(new Uint8Array(bytes).buffer);
    return [abc, mei, midi].map(score => {
      const options = { arrangement: 'other', revision: '1', generate: ['bass'], host: { version: 1, parts: { 1: { role: 'reference' } } } };
      const { diagnostics, ...enabled } = resolvePartRoles(score, { ...options, enabled: true });
      const disabled = resolvePartRoles(score, { ...options, enabled: false });
      return [diagnostics, JSON.stringify(enabled) === JSON.stringify({ ...disabled, diagnostics: undefined })];
    });
  }, Array.from(midi.toArray()));
  assert.deepEqual(result, ['abc', 'mei', 'midi'].map(target => [[{ origin: 'source', target, reason: 'Unsupported format' }], true]));
}

export async function checkPartRoles(browser, port) {
  const page = await browser.newPage();
  try {
    await page.goto('http://127.0.0.1:' + port + '/validation/performance.html');
    const xml = await fixture('harmony/part-roles');
    await checkResolution(page, xml);
    await checkImports(page, xml);
    await checkUnsupported(page);
  } finally {
    await page.close();
  }
}
