import { describe, expect, it } from 'vitest';
import type { Roadmap, RoadmapSegment } from '../playback/roadmap';
import type { CardFace, CardShape, ShapeBundle } from '../part-roles/contract';
import { buildBaseTimeline } from '../playback/timeline';
import { parseMusicXml } from '../import';
import { musicXmlSourceHash, rolesFor } from '../part-roles/source';
import { backingEvents, cardPlayback, CHORDS, BASS, harmonyChanges } from './backing';
import { cardKeys } from './card-key';
import { cardResolver } from './cards';
import { bundle, choice, corpus, golden, hash, identity, source, synthetic } from '../../../../../validation/fixtures/harmony/card-vectors.mjs';

const slot = { chord: 'C', concertKey: 'C', capo: 0, face: 'guitar-top3' as CardFace };
const using = (data: ShapeBundle) => cardResolver(data, identity, data.sourceHash);
const select = (data: ShapeBundle, key = slot, occurrence = 0) => using(data).choose(key, 'c', occurrence);
const notes = (record: ReturnType<ReturnType<typeof cardResolver>['choose']>) => {
  if ('reason' in record) throw new Error(record.reason);
  return record.pitches.map(pitch => pitch.midi);
};
const fake = (chord: string, frets: number[]) => choice(chord, synthetic([null, null, null, ...frets]));
const piano = 'acoustic_grand_piano';

function project(xml: string, makeBundle: (xml: string) => ShapeBundle, {
  staff = 1, capo = 0, semitones = 0, flip = false, face = 'guitar-top3', roadmap, from = 0,
}: { staff?: number; capo?: number; semitones?: number; flip?: boolean; face?: CardFace; roadmap?: Roadmap; from?: number } = {}) {
  const score = parseMusicXml(xml, true);
  const source = rolesFor(score)!;
  const changes = harmonyChanges(score, 'P1-' + staff, 'written', semitones, flip);
  const timeline = buildBaseTimeline(score, { roadmap });
  const result = cardPlayback(changes, score, timeline, 60, {
    face, capo, staff, semitones, flip, attributes: source.harmonyAttributes!.get('P1')!,
    resolver: cardResolver(makeBundle(xml), identity, source.sourceHash),
  });
  const attacks = backingEvents(changes, score, timeline, 60, from, result);
  return { ...result, attacks, score, changes, timeline };
}

describe('pinned card digests and lookup', () => {
  const approved = fake('C', [5, 5, 3]), songDefault = fake('C', [9, 8, 8]), override = fake('C', [0, 1, 0]);
  const overrideEntry = { ...override, eventId: 'c', occurrence: 0 };

  it('resolves override, default, then approval for one exact key', () => {
    const lists = { approvedCards: [approved], songDefaults: [songDefault], overrides: [overrideEntry] };
    expect(notes(select(bundle(lists)))).toEqual([55, 60, 64]);
    expect(notes(select(bundle({ ...lists, overrides: [] })))).toEqual([64, 67, 72]);
    expect(notes(select(bundle({ approvedCards: [approved] })))).toEqual([60, 64, 67]);
  });

  it.each<[string, keyof typeof corpus, number[]]>([
    ['C', 'cTop', [55, 60, 64]], ['G7', 'g7Top', [55, 59, 65]], ['F', 'fTop', [57, 60, 65]],
    ['F', 'fSix', [41, 48, 53, 57, 60, 65]], ['C', 'cUke', [67, 60, 64, 72]],
  ])('verifies the published %s card %s', (chord, name, expected) => {
    const shape = corpus[name];
    const found = select(bundle({ approvedCards: [choice(chord, shape)] }), { ...slot, chord, face: shape.face });
    if ('reason' in found) throw new Error(found.reason);
    expect(found.shape).toEqual(shape);
    expect(notes(found)).toEqual(expected);
  });

  it('preserves ukulele string and pitch pairs', () => {
    const found = select(bundle({ approvedCards: [choice('C', corpus.cUke)] }), { ...slot, face: 'ukulele' });
    if ('reason' in found) throw new Error(found.reason);
    expect(found.pitches.map(({ string, midi }) => [string, midi])).toEqual([[4, 67], [3, 60], [2, 64], [1, 72]]);
  });

  it('reports the golden cross-bar offset chord at beat one of the following bar', () => {
    const result = project(source, () => golden, { face: 'guitar' });
    expect(result.changes.map(({ event }) => [event.id, event.position])).toEqual([
      ['c', { bar: 0, beat: '0' }], ['P1-1-h0-1', { bar: 1, beat: '1' }],
    ]);
    expect([...result.resolved.values()].at(-1)?.notes).toEqual([41, 48, 53, 57, 60, 65]);
  });

  it('uses F/C with independent C bass, and applies capo once only for the transposed G/D entry', () => {
    const xml = source.replace('<kind>major</kind><offset>1</offset>', '<kind>major</kind><bass><bass-step>C</bass-step></bass><offset>1</offset>');
    const supplied = (xml: string) => bundle({ xml, approvedCards: [choice('F/C', corpus.fTop), choice('G/D', corpus.fTop, 2, 'D')] });
    const onF = project(xml, supplied);
    const capoWithoutShift = project(xml, supplied, { capo: 2 });
    const onG = project(xml, supplied, { capo: 2, semitones: 2 });
    const attacks = (result: ReturnType<typeof project>) => result.attacks.filter(e => e.startSeconds === 5).map(e => [e.partId, e.midi, e.gmSoundfont]);
    expect(attacks(onF)).toEqual([[CHORDS, 57, undefined], [CHORDS, 60, undefined], [CHORDS, 65, undefined]]);
    expect(onF.attacks.filter(e => e.partId === BASS).map(e => e.midi)).toEqual([36]);
    expect(capoWithoutShift.gaps.at(-1)?.missingShape).toEqual({ ...slot, chord: 'F/C', capo: 2 });
    expect(capoWithoutShift.attacks.filter(e => e.partId === BASS).map(e => e.midi)).toEqual([36]);
    expect(attacks(onG)).toEqual([[CHORDS, 59, undefined], [CHORDS, 62, undefined], [CHORDS, 67, undefined]]);
    expect(onG.attacks.filter(e => e.partId === BASS).map(e => e.midi)).toEqual([38]);
  });

  it('digests exactly one BOM away and preserves non-ASCII and line endings', () => {
    const xml = source.replaceAll('\n', '\r\n');
    expect(musicXmlSourceHash(xml)).toBe(hash(xml));
    expect(musicXmlSourceHash('\uFEFF' + xml)).toBe(hash(xml));
    expect(musicXmlSourceHash('\uFEFF\uFEFF' + xml)).toBe(hash('\uFEFF' + xml));
    expect(musicXmlSourceHash('\uFEFF' + xml, true)).toBe(hash('\uFEFF' + xml));
    expect(cardResolver(golden, identity, musicXmlSourceHash(source.replace('Prélude', 'Préluda'))).rejected).toBe(true);
  });

  it.each(['sourceHash', 'cardIndexHash', 'overridesHash'])('rejects the bundle when %s changes alone', field => {
    const data = bundle({ approvedCards: [approved], overrides: [overrideEntry] });
    expect(cardResolver({ ...data, [field]: hash('tampered') }, identity, data.sourceHash).rejected).toBe(true);
  });

  it.each<[string, (data: ShapeBundle) => unknown]>([
    ['throwing proxy', data => new Proxy(data, { ownKeys() { throw new Error('Unreadable bundle'); } })],
    ['revoked proxy', data => {
      const { proxy, revoke } = Proxy.revocable(data, {});
      revoke();
      return proxy;
    }],
    ['throwing getter', data => ({ ...data, get version() { throw new Error('Unreadable version'); } })],
    ['throwing list getter', data => ({
      ...data,
      approvedCards: Object.defineProperty([...data.approvedCards], 0, { get() { throw new Error('Unreadable card'); } }),
    })],
  ])('rejects an unreadable bundle with a %s', (_, unreadable) => {
    const data = bundle({ approvedCards: [approved] });
    const resolver = cardResolver(unreadable(data), identity, data.sourceHash);
    expect(resolver.rejected).toBe(true);
    expect(resolver.choose(slot, 'c', 0)).toEqual({ reason: 'Rejected shape bundle' });
  });

  it('covers the finger in cardIndexHash independently of the shape and pitch', () => {
    const data = bundle({ approvedCards: [choice('C', corpus.cTop)] });
    expect(notes(select(data))).toEqual([55, 60, 64]);
    const tampered = structuredClone(data);
    tampered.approvedCards = [choice('C', { ...corpus.cTop, strings: corpus.cTop.strings.map(s => s.string === 2 ? { ...s, finger: 2 } : s) })];
    expect(using(tampered).rejected).toBe(true);
  });

  it('rejects malformed generatorHash and carries another well-formed hash', () => {
    const data = bundle({ approvedCards: [approved] });
    expect(using({ ...data, generatorHash: 'invalid' }).rejected).toBe(true);
    expect(notes(select({ ...data, generatorHash: hash('different generator') }))).toEqual([60, 64, 67]);
  });

  it.each<[string, (shape: CardShape) => void]>([
    ['shapeHash', shape => { shape.shapeHash = hash('bad shape'); }],
    ['pitchHash', shape => { shape.pitchHash = hash('bad pitch'); }],
    ['tuning', shape => { shape.strings = shape.strings.map(s => s.string === 3 ? { ...s, openMidi: 54 } : s); }],
    ['finger', shape => { shape.strings = shape.strings.map(s => s.string === 3 ? { ...s, finger: 4 } : s); }],
    ['base fret', shape => { shape.baseFret = 0; }],
    ['barre', shape => { shape.barres = [{ fromString: 1, toString: 3, fret: 1, finger: 1 }]; }],
  ])('blocks an invalid matching override (%s) and leaves other slots alone', (_case, tamper) => {
    const invalid = structuredClone(overrideEntry);
    tamper(invalid.shape);
    const data = bundle({ approvedCards: [approved, choice('F', corpus.fTop)], songDefaults: [songDefault], overrides: [invalid] });
    expect(select(data)).toEqual({ reason: 'Invalid shape' });
    expect(notes(select(data, { ...slot, chord: 'F' }))).toEqual([57, 60, 65]);
  });

  it('blocks duplicate matches but falls through a stale override without a gap', () => {
    expect(select(bundle({ approvedCards: [approved], songDefaults: [songDefault, songDefault] }))).toEqual({ reason: 'Conflicting shapes' });
    const stale = { ...overrideEntry, chord: 'G' };
    const result = project(source, xml => bundle({ xml, songDefaults: [songDefault], overrides: [stale] }));
    expect(result.gaps.map(d => d.missingShape.chord)).toEqual(['F']);
    expect(result.stale).toEqual([{ origin: 'generation', target: 'c', reason: 'Stale shape override' }]);
    expect([...result.resolved.values()][0].notes).toEqual([64, 67, 72]);
    const wrong = structuredClone(songDefault);
    wrong.shape.pitchHash = hash('invalid');
    const blocked = project(source, xml => bundle({ xml, songDefaults: [wrong], overrides: [stale] }));
    expect(blocked.gaps.map(d => [d.missingShape.chord, d.reason])).toEqual([['C', 'Invalid shape'], ['F', 'Missing shape']]);
  });
});

describe('timed concert lookup', () => {
  const key = (fifths: number, staff?: number) => `<key${staff ? ` number="${staff}"` : ''}><fifths>${fifths}</fifths></key>`;
  const chord = (step: string, alter: number, tail = '') => `<harmony><root><root-step>${step}</root-step><root-alter>${alter}</root-alter></root><kind text="Custom">major</kind>${tail}</harmony>`;
  const concertSlots = (xml: string, shift: number, flip = false, staff = 1) => {
    const score = parseMusicXml(xml, true);
    const roles = rolesFor(score)!;
    const attrs = roles.harmonyAttributes!.get('P1')!;
    const resolve = cardKeys(attrs, staff, shift, flip, roles.harmonySpellingIntervals);
    return harmonyChanges(score, 'P1-' + staff, 'written', shift, flip).map(({ event }) => resolve(event));
  };

  it('reads separate keys by staff number and follows a mid-bar offset into F-sharp', () => {
    const xml = source.replace(key(0), key(0, 1) + key(-3, 2))
      .replace('<harmony id="c"><root><root-step>C</root-step></root><kind>major</kind></harmony>',
        chord('C', 0) + chord('C', 0, '<offset>2</offset><staff>2</staff>') + chord('F', 1, '<offset>3</offset>'))
      .replace('<duration>4</duration></note>', '<duration>2</duration></note><attributes>' + key(6, 1) + '</attributes><forward><duration>2</duration></forward>');
    expect(concertSlots(xml, 2)).toEqual([{ chord: 'D', concertKey: 'D' }, { chord: 'Ab', concertKey: 'Ab' }, { chord: 'Abb', concertKey: 'Ab' }]);
    expect(concertSlots(xml, 0, false, 2)).toEqual([{ chord: 'C', concertKey: 'Eb' }]);
  });

  it('keeps C-sharp in each octave, and selects D-flat when flipped', () => {
    const xml = source.replace(key(0), key(7))
      .replace('<harmony id="c"><root><root-step>C</root-step></root><kind>major</kind></harmony>', chord('C', 1));
    for (const shift of [0, 12, -12]) {
      expect(concertSlots(xml, shift)[0]).toEqual({ chord: 'C#', concertKey: 'C#' });
      expect(concertSlots(xml, shift, true)[0]).toEqual({ chord: 'Db', concertKey: 'Db' });
    }
  });

  it('uses the unfolded B-double-flat concert tonic for a B-flat instrument in written C-flat', () => {
    const xml = source.replace(key(0), key(-7) + '<transpose><diatonic>-1</diatonic><chromatic>-2</chromatic></transpose>')
      .replace('<harmony id="c"><root><root-step>C</root-step></root><kind>major</kind></harmony>', chord('C', -1));
    expect(concertSlots(xml, 0)[0]).toEqual({ chord: 'A', concertKey: 'A' });
  });

  it('preserves the event letter move for a zero-semitone transposing source', () => {
    const xml = source.replace(key(0), key(7) + '<transpose><diatonic>-1</diatonic><chromatic>0</chromatic></transpose>')
      .replace('<harmony id="c"><root><root-step>C</root-step></root><kind>major</kind></harmony>', chord('C', 1));
    expect(concertSlots(xml, 0)[0]).toEqual({ chord: 'C#', concertKey: 'C#' });
  });

  it('distinguishes added degrees under one printed label', () => {
    const xml = source.replace('<harmony id="c"><root><root-step>C</root-step></root><kind>major</kind></harmony>',
      chord('C', 0) + chord('C', 0, '<offset>1</offset><degree><degree-value>9</degree-value><degree-alter>0</degree-alter><degree-type>add</degree-type></degree>'));
    expect(concertSlots(xml, 0).slice(0, 2)).toEqual([{ chord: 'C', concertKey: 'C' }, { chord: 'C(add9)', concertKey: 'C' }]);
  });
});

const pos = (bar: number, beat: number | string) => ({ bar, beat: String(beat) });
const span = (fromBar: number, fromBeat: number | string, toBar: number, toBeat: number | string) => ({ from: pos(fromBar, fromBeat), to: pos(toBar, toBeat) });
const roadmap = (...segments: RoadmapSegment[]): Roadmap => ({ version: 1, segments });
const withRepeat = source.replace('<harmony id="c">', '<harmony id="c"><offset>1</offset>');

describe('performed card visits', () => {
  const cCard = fake('C', [0, 1, 0]);
  const fCard = choice('F', corpus.fTop);
  const cSecond = { eventId: 'c', occurrence: 1, ...fake('C', [5, 5, 3]) };

  it('counts the first onset inside a partial bar and the explicit second pass', () => {
    const repeat = roadmap(span(0, '1/2', 0, 4), span(0, 0, 1, 4));
    const result = project(withRepeat, xml => bundle({ xml, approvedCards: [cCard, fCard], overrides: [cSecond] }), { roadmap: repeat });
    expect([...result.resolved].map(([visit, resolved]) => [visit.change!.event.id, visit.sourceOccurrence, resolved.notes]))
      .toEqual([['c', 0, [55, 60, 64]], ['c', 1, [60, 64, 67]], ['P1-1-h0-1', 0, [57, 60, 65]]]);
  });

  it('restores the last supplying onset rather than the destination bar visit', () => {
    const repeat = roadmap(span(0, 0, 1, 4), span(1, 0, 1, 4));
    const first = { eventId: 'c', occurrence: 0, ...fake('C', [9, 8, 8]) };
    const result = project(source, xml => bundle({ xml, approvedCards: [cCard, fCard], overrides: [first, cSecond] }), { roadmap: repeat });
    const restored = [...result.resolved].find(([visit]) => visit.restart && visit.occurrence === 1 && !visit.onset);
    expect(restored?.[0].sourceOccurrence).toBe(0);
    expect(restored?.[1].notes).toEqual([64, 67, 72]);
  });

  it('uses a default for a chord restored from a skipped ending with no performed onset', () => {
    const repeat = roadmap(span(1, 2, 1, 4), span(1, 0, 1, 1));
    const first = { eventId: 'c', occurrence: 0, ...fake('C', [9, 8, 8]) };
    const result = project(source, xml => bundle({ xml, songDefaults: [cCard, fCard], overrides: [first] }), { roadmap: repeat });
    expect([...result.resolved].map(([visit, resolved]) => [visit.change!.event.id, visit.sourceOccurrence, resolved.notes]))
      .toEqual([['P1-1-h0-1', undefined, [57, 60, 65]], ['c', undefined, [55, 60, 64]]]);
    expect(result.stale.map(item => item.target)).toEqual(['c']);
  });

  it('resolves only the last harmony on the same beat', () => {
    const xml = source.replace('<harmony id="c">', '<harmony id="shadow"><root><root-step>G</root-step></root><kind>dominant</kind></harmony><harmony id="c">');
    const shadowed = { ...fake('G7', [0, 0, 1]), eventId: 'shadow', occurrence: 0 };
    const result = project(xml, xml => bundle({ xml, approvedCards: [cCard, fCard], overrides: [shadowed] }));
    expect([...result.gaps, ...result.stale]).toEqual([]);
    expect([...result.resolved.keys()].map(visit => [visit.change!.event.id, visit.sourceOccurrence]))
      .toEqual([['c', 0], ['P1-1-h0-2', 0]]);
  });

  it('does not join matching pitches across voices and seeks into either voice', () => {
    const xml = source.replace('<root-step>F</root-step>', '<root-step>C</root-step>');
    const onlyFirst = { ...fake('C', [5, 5, 3]), eventId: 'c', occurrence: 0 };
    const supplied = (xml: string) => bundle({ xml, overrides: [onlyFirst] });
    const attacks = (from: number) => project(xml, supplied, { from }).attacks.filter(e => e.partId === CHORDS)
      .map(e => [e.midi, e.startSeconds, e.soundEndSeconds, e.gmSoundfont]);
    expect(attacks(0)).toEqual([
      [60, 0, 5, undefined], [64, 0, 5, undefined], [67, 0, 5, undefined],
      [60, 5, 8, piano], [64, 5, 8, piano], [67, 5, 8, piano],
    ]);
    expect(attacks(2)[0]).toEqual([60, 2, 5, undefined]);
    expect(attacks(6)).toEqual([[60, 6, 8, piano], [64, 6, 8, piano], [67, 6, 8, piano]]);
  });

  it('plays the fallback when the reference cannot be spelled', () => {
    const xml = source.replace('<root-step>C</root-step>', '<root-step>C</root-step><root-alter>3</root-alter>');
    const result = project(xml, xml => bundle({ xml, approvedCards: [fCard] }));
    expect(result.changes[0].notes).toBeUndefined();
    expect(result.attacks.filter(e => e.gmSoundfont === piano).map(e => e.midi)).toEqual([63, 67, 70]);
  });
});
