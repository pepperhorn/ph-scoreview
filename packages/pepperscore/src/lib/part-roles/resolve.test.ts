import { describe, expect, it, vi } from 'vitest';
import { parseMusicXml } from '../import';
import { readerPartsInfo } from '../instrument-switch-state';
import { editSession, resolvePartRoles } from './resolve';
import { rolesFor } from './source';
import { decodeRoles, type Diagnostic } from './rules';

const note = '<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration></note>';
const field = (json: string) => '<miscellaneous-field name="pepperscore.partRoles">' + json + '</miscellaneous-field>';
const metadata = (payload: string) => '<identification><miscellaneous>' + payload + '</miscellaneous></identification>';
const twoStaves = note + note.replace('</note>', '<staff>2</staff></note>');
function xml(names: string[], header = '', ids = names.map((_, i) => 'P' + (i + 1))) {
  const definitions = names.map((name, i) => '<score-part id="' + ids[i] + '">' + (i ? '' : header)
    + '<part-name>' + name + '</part-name></score-part>');
  const bodies = ids.map(id => '<part id="' + id + '"><measure number="1">' + note + '</measure></part>');
  return '<score-partwise><part-list>' + definitions.join('') + '</part-list>' + bodies.join('') + '</score-partwise>';
}

const options = { enabled: true, arrangement: 'ensemble', revision: 'r1' };
const both = ['chords', 'bass'] as const;
const host = (parts: object) => ({ version: 1, parts });
const read = (text: string) => parseMusicXml(text, true);
const resolve = (text: string, patch: Partial<Parameters<typeof resolvePartRoles>[1]> = {}) =>
  resolvePartRoles(read(text), { ...options, ...patch });

describe('MusicXML role identity and label inference', () => {
  it('uses only final whitespace-separated ASCII markers and leaves raw names and bytes alone', () => {
    const names = ['Piano [acc]', 'Acoustic Bass [ACC]', 'Drums [ACC]', 'Guitar [Acc]', 'Teacher [Guide]', 'Chord Reference [REF]'];
    const text = xml(names);
    const score = read(text);
    const projection = resolvePartRoles(score, options);
    expect(projection.tracks.map(t => t.name)).toEqual(['Piano', 'Acoustic Bass', 'Drums', 'Guitar', 'Teacher', 'Chord Reference']);
    expect(projection.tracks.map(t => t.role)).toEqual(['accompaniment', 'accompaniment', 'accompaniment', 'accompaniment', 'guide', 'reference']);
    expect(projection.tracks.every(t => !t.function)).toBe(true);
    expect(projection.screen).toEqual(['P6-1']);
    expect(projection.cursor).toBeUndefined();
    expect(projection.mixer).toEqual(['P1-1', 'P2-1', 'P3-1', 'P4-1', 'P5-1']);
    expect(projection.sounding).toEqual(['P1-1', 'P2-1', 'P3-1', 'P4-1']);
    expect(score.parts.map(p => p.name)).toEqual(names);
    expect(score.document!.originalText).toBe(text);
    expect(rolesFor(parseMusicXml(text))).toBeUndefined();
    expect(resolvePartRoles(score, { ...options, enabled: false, generate: both }).tracks.map(t => t.name)).toEqual(names);
  });

  it('keeps unknown and interior tokens, rejects repeated markers and uses an exact fallback ID', () => {
    const names = ['Piano[ACC]', 'Piano [ACC] solo', 'Bass [bass]', 'A [REF] [ACC]', 'B [ACC] [ACC]', '  [ref]  '];
    const result = resolve(xml(names, '', ['A', 'B', 'C', 'D', 'E', 'lower-case']));
    expect(result.tracks.map(t => t.name)).toEqual([...names.slice(0, 5), 'lower-case']);
    expect(result.tracks.slice(0, 5).every(t => !t.bound)).toBe(true);
    expect(result.diagnostics.filter(d => d.origin === 'marker').map(d => d.target)).toEqual(['D', 'E']);
  });

  it('matches editors that keep IDs but lose metadata, rename labels or reorder definitions', () => {
    const names = ['Piano', 'Piano'];
    const text = xml(names, metadata(field('{"version":1,"role":"reference"}')), ['A-B', 'A-B-1']);
    const renamed = text.replace('Piano', 'Klavier');
    expect(resolve(renamed).sounding).toEqual(['A-B-1-1']);
    const stripped = renamed.replace(/<identification>.*?<\/identification>/, '');
    const reordered = stripped.replace(/(<score-part id="A-B">.*?<\/score-part>)(<score-part id="A-B-1">.*?<\/score-part>)/, '$2$1');
    expect(resolve(reordered).sounding).toEqual(['A-B-1', 'A-B-1-1']);
    const result = resolve(reordered, { host: host({ 'A-B': { role: 'reference' }, 1: { role: 'guide' } }) });
    expect(result.sounding).toEqual(['A-B-1-1']);
    expect(result.diagnostics).toContainEqual(expect.objectContaining({ origin: 'host', target: '1' }));
    expect(readerPartsInfo(read(reordered)).map(p => p.id)).toEqual(result.tracks.map(t => t.id));
  });

  it('cleans the base label before numbering and resolves each field across all five layers', () => {
    const embedded = '{"version":1,"role":"guide","gain":90,"staves":{"2":{"role":"melody","gain":60,"mixer":false}}}';
    const text = xml(['Piano [ACC]'], metadata(field(embedded))).replace(note, twoStaves);
    const original = resolve(text);
    expect(original.tracks.map(t => [t.name, t.role, t.gain])).toEqual([['Piano', 'guide', 90], ['Piano · 2', 'melody', 60]]);
    const part = { role: 'accompaniment', gain: 45, visible: true };
    const changed = resolve(text, { host: host({ P1: { ...part, staves: { 2: { visible: false } } } }) });
    expect(changed.tracks[1]).toMatchObject({ role: 'accompaniment', gain: 45, mixer: false, visible: false, mute: false });
    expect(changed.tracks[0]).toMatchObject({ role: 'accompaniment', gain: 45, mixer: true, visible: true, mute: false });
  });

  it('rejects synthetic, duplicate, missing, filtered and stale targets without binding another Piano', () => {
    const text = xml(['Piano', 'Piano']);
    const patch = { host: host({ P1: { role: 'reference' }, P2: { role: 'melody' } }), generate: both };
    for (const broken of [
      text.replace('<part id="P1">', '<part>'),
      text.replace('</note>', '<staff>bad</staff></note>'),
      text.replace('score-part id="P1"', 'score-part id="Lost"'),
      text.replace('</part-list>', '<score-part id="P1"><part-name>Piano</part-name></score-part></part-list>'),
      text.replace('</score-partwise>', '<part id="P1"><measure>' + note + '</measure></part></score-partwise>'),
      text.replace(note, '<note><rest/><duration>1</duration></note>'),
    ]) {
      const result = resolve(broken, patch);
      expect(rolesFor(read(broken))!.parts.has('P1')).toBe(false);
      expect(result.diagnostics).toContainEqual(expect.objectContaining({ origin: 'host', target: 'P1' }));
      expect(result.tracks.find(t => t.id === 'P2-1')?.role).toBe('melody');
      expect(result.tracks.some(t => t.id.startsWith('backing:'))).toBe(false);
    }
    expect(resolve(text, { host: host({ P1: { staves: { 2: { role: 'reference' } } } }) }).diagnostics[0].target).toBe('P1/2');
  });

  it('detects duplicate timewise parts before conversion but accepts successive measures', () => {
    const part = '<part id="A-B">' + note + '</part>';
    const measure = (body: string) => '<measure>' + body + '</measure>';
    const score = (body: string) => '<score-timewise><part-list><score-part id="A-B"><part-name>Student</part-name>'
      + '</score-part></part-list>' + body + '</score-timewise>';
    const patch = { host: host({ 'A-B': { role: 'melody' } }), generate: both };
    expect(resolve(score(measure(part) + measure(part)), patch).sounding).toEqual(['A-B-1', 'backing:chords', 'backing:bass']);
    const duplicate = resolve(score(measure(part + part)), patch);
    expect(duplicate.diagnostics).toContainEqual({ origin: 'source', target: 'A-B', reason: 'Ambiguous part ID' });
    expect(duplicate.sounding).toEqual(['A-B-1']);
  });

  it('infers a clean choir separately and retains explicit MIDI and channel 10 overrides', () => {
    const names = ['Soprano', 'Bass Solo', 'Bass'];
    const text = xml(names.map(name => name + ' [ACC]'));
    const score = read(text);
    const projected = resolvePartRoles(score, options);
    expect(projected.tracks.map(t => t.instrument)).toEqual(parseMusicXml(xml(names)).parts.map(p => p.instrument));
    expect(projected.tracks.map(t => t.instrument)).toEqual(['microphone', 'microphone', 'microphone']);
    expect(score.parts).toEqual(parseMusicXml(text).parts);
    expect(score.parts.map(p => p.instrument)).toEqual(['piano', 'bassguitar', 'bassguitar']);
    for (const [channel, instrument] of [[1, 'violin'], [10, 'drum-kit']] as const) {
      const programmed = text.replace('</score-part>', '<midi-instrument id="I1"><midi-channel>' + channel
        + '</midi-channel><midi-program>41</midi-program></midi-instrument></score-part>');
      const track = resolve(programmed).tracks[0];
      expect(track.instrument).toBe(instrument);
      expect(track.gmSoundfont).toBe(parseMusicXml(programmed).parts[0].gmSoundfont);
    }
  });

  it('ignores sound groups, notation hints and lookalike metadata', () => {
    const text = xml(['Piano'], metadata(field('{"version":1,"role":"guide"}').replace('partRoles', 'PartRoles')))
      .replace('</score-part>', '<group>sound</group></score-part>')
      .replace(note, '<attributes><staff-details print-object="no"/></attributes>' + note);
    const result = resolve(text, { legacy: { hiddenIds: ['P1-1'], trackVolumes: { 'P1-1': 25 } } });
    expect(read(text).parts).toEqual(parseMusicXml(text).parts);
    expect(result.tracks[0]).toMatchObject({ bound: false, visible: false, mute: true, mixer: true, gain: 25 });
    expect(result.sounding).toEqual([]);
    expect(result.diagnostics.every(d => d.target === 'print')).toBe(true);
  });
});

describe('Part Roles v1 wire format', () => {
  it('rejects malformed text before scanning keys and checks valid text for escaped duplicates', () => {
    const malformed = '{"version":1,"role":"' + '\\"'.repeat(4096);
    const diagnostics: Diagnostic[] = [];
    const parse = vi.spyOn(JSON, 'parse');
    try {
      decodeRoles(malformed, diagnostics, 'P1');
      expect(parse).toHaveBeenCalledTimes(1);
    } finally {
      parse.mockRestore();
    }
    decodeRoles('{"version":1,"gain":10,"g\\u0061in":40}', diagnostics, 'P2');
    expect(diagnostics).toEqual([
      { origin: 'embedded', target: 'P1', reason: 'Invalid JSON' },
      { origin: 'embedded', target: 'P2', reason: 'Duplicate JSON key' },
    ]);
  });

  it('requires a v1 envelope and own map entries, including literal prototype names', () => {
    const text = xml(['Teacher', 'Piano'], '', ['constructor', '__proto__']);
    const parts = Object.create({ constructor: { role: 'reference' } });
    Object.defineProperty(parts, '__proto__', { value: { role: 'reference' }, enumerable: true });
    expect(resolve(text, { host: host(parts) }).sounding).toEqual(['constructor-1']);
    const rule = Object.create({ role: 'reference' });
    rule.gain = 25;
    expect(resolve(text, { host: host({ constructor: rule }) }).tracks[0]).toMatchObject({ gain: 25, audible: true });
    for (const bad of [null, [], 1, { version: '1' }, { version: 1, extra: true }, { version: 1, generated: null },
      { version: 1, parts: [] }, { version: 1, parts: new Map() }, Object.create({ version: 1 }), { get version() { throw new Error('getter'); } }]) {
      expect(resolve(text, { host: bad }).diagnostics[0].origin).toBe('host');
    }
  });

  it('rejects malformed rules atomically, retaining the valid reference and unrelated bindings', () => {
    const text = xml(['Piano', 'Guitar'], metadata(field('{"version":1,"role":"reference"}')));
    for (const bad of [false, null, { gain: Infinity }, { gain: NaN }, { gain: -1 }, { gain: 101 }, { role: 'Guide' },
      { function: 'rhythm' }, { visible: 0 }, { mute: 'true' }, { extra: 1 }, { staves: [] },
      { audible: true }, { mixer: true }, { mute: false }, { function: 'bass' }]) {
      const result = resolve(text, { host: host({ P1: bad, P2: { role: 'accompaniment', gain: 40 } }) });
      expect(result.diagnostics[0].origin).toBe('host');
      expect(result.tracks[0]).toMatchObject({ role: 'reference', audible: false, mixer: false, mute: true });
      expect(result.tracks[1]).toMatchObject({ role: 'accompaniment', gain: 40 });
      expect(result.sounding).toEqual(['P2-1']);
    }
    const broken = resolve(xml(['Piano']), { host: host({ P1: { role: 'reference', audible: true } }) });
    expect(broken.sounding).toEqual([]);
  });

  it('rejects noncanonical and nested staff keys and isolates duplicate decoded keys per object', () => {
    for (const key of ['01', '0', '-1', '+1', '1.0', 'x', ' ', '9007199254740993']) {
      const result = resolve(xml(['Piano']), { host: host({ P1: { staves: { [key]: { role: 'reference' } } } }) });
      expect(result.diagnostics[0]).toMatchObject({ target: 'P1/' + key, reason: 'Invalid staff key' });
    }
    const diagnostics: Diagnostic[] = [];
    const binding = decodeRoles('{"version":1,"role":"melody","staves":{"1":{"role":"guide","r\\u006fle":"reference"},'
      + '"2":{"role":"accompaniment","gain":0},"3":{"staves":{}}}}', diagnostics, 'P1').parts.get('P1')!;
    expect(binding.fields).toEqual({ role: 'melody' });
    expect(binding.staves.get(2)?.fields).toEqual({ role: 'accompaniment', gain: 0 });
    expect(diagnostics.map(d => d.target)).toEqual(['P1/1', 'P1/3']);
  });

  it('keeps XML decoding separate from JSON and permits only one field per part', () => {
    const json = '{"version":1,"role":"guide"}';
    for (const payload of [field(json) + field(json), field('{"version":1,"generated":{}}'),
      field('{"version":1,"role":"guide","role":"guide"}'), field('{"version":1,"role":"guide","r\\u006fle":"melody"}')]) {
      const result = resolve(xml(['Teacher [REF]'], metadata(payload)));
      expect(result.tracks[0].role).toBe('reference');
      expect(result.diagnostics[0].origin).toBe('embedded');
    }
    const once = field('{&quot;version&quot;:1,&quot;role&quot;:&quot;guide&quot;}');
    expect(resolve(xml(['Tutor'], metadata(once))).tracks[0].role).toBe('guide');
    expect(resolve(xml(['Tutor'], metadata(once.replaceAll('&quot;', '&amp;quot;')))).diagnostics[0].reason).toBe('Invalid JSON');
  });

  it('discards a duplicate gain without losing an unambiguous silence instruction', () => {
    const bad = '"role":"reference","gain":40,"g\\u0061in":90';
    for (const payload of ['{"version":1,' + bad + '}', '{"version":1,"staves":{"1":{' + bad + '}}}']) {
      const result = resolve(xml(['Chart', 'Melody'], metadata(field(payload))));
      expect(result.diagnostics[0].reason).toBe('Duplicate JSON key');
      expect(result.sounding).toEqual(['P2-1']);
      expect(result.mixer).toEqual(['P2-1']);
      expect(result.tracks[0].gain).toBe(100);
    }
  });
});

describe('Independent owners, mix and practice', () => {
  const badReference = '{"version":1,"role":"reference","gain":200}';
  const chords = { function: 'chords', visible: false, print: false };
  const staffReference = { staves: { 2: { role: 'reference' } } };
  it.each([
    { name: 'host part', part: { ...chords, ...staffReference } },
    { name: 'host accompaniment', part: { ...chords, role: 'accompaniment', ...staffReference } },
    { name: 'embedded part below host staff', embedded: chords, part: staffReference },
    { name: 'embedded part and staff', embedded: { ...chords, ...staffReference } },
  ])('inherits screen and print flags under a staff reference from $name', ({ part, embedded }) => {
    const header = embedded ? metadata(field(JSON.stringify({ version: 1, ...embedded }))) : '';
    const text = xml(['Piano'], header).replace(note, twoStaves);
    const result = resolve(text, { host: part && host({ P1: part }), generate: both });
    expect(result.screen).toEqual([]);
    expect(result.print).toEqual([]);
    expect(result.diagnostics).toEqual([{ origin: 'source', target: 'print', reason: 'No printable staff' }]);
    expect(result.tracks[1]).toMatchObject({ role: 'reference', mute: true, audible: false, mixer: false });
    expect(result.tracks[1].function).toBeUndefined();
    expect(result.tracks[0].function).toBe('chords');
    expect(result.sounding).toEqual(['P1-1', 'backing:bass']);
    expect(result.mixer).toEqual(result.sounding);
    expect(result.cursor).toBeUndefined();
  });

  it.each([{ mute: false }, { audible: true }, { mixer: true }])('keeps inherited print flags beneath a silent reference with %j', flag => {
    const text = xml(['Piano']).replace(note, twoStaves);
    const result = resolve(text, { host: host({ P1: { ...flag, print: false, ...staffReference } }) });
    expect(result.screen).toEqual(['P1-1', 'P1-2']);
    expect(result.print).toEqual([]);
    expect(result.diagnostics).toEqual([{ origin: 'source', target: 'print', reason: 'No printable staff' }]);
    expect(result.audio).toEqual(['P1-1']);
    expect(result.mixer).toEqual(['P1-1']);
    expect(result.sounding).toEqual(['P1-1']);
  });

  it('rejects conflicting overrides above a reference and invalid fields on the reference itself', () => {
    const text = xml(['Piano'], metadata(field('{"version":1,"role":"reference"}')));
    for (const [rule, reason] of [
      [chords, 'Conflicting reference override'],
      [{ ...chords, role: 'reference' }, 'Invalid role rule'],
    ] as const) {
      const result = resolve(text, { host: host({ P1: { staves: { 1: rule } } }) });
      expect(result.diagnostics.map(d => d.reason)).toEqual([reason]);
      expect(result.screen).toEqual(['P1-1']);
      expect(result.print).toEqual(['P1-1']);
      expect(result.audio).toEqual([]);
      expect(result.mixer).toEqual([]);
    }
  });

  it('isolates a repeated empty staff key from the part reference', () => {
    const payload = '{"version":1,"role":"reference","staves":{"":{},"":{}}}';
    const result = resolve(xml(['Chart'], metadata(field(payload))));
    expect(result.sounding).toEqual([]);
    expect(result.mixer).toEqual([]);
    expect(result.cursor).toBeUndefined();
    expect(result.tracks[0]).toMatchObject({ bound: true, role: 'reference' });
    expect(result.diagnostics).toEqual([{ origin: 'embedded', target: 'P1/', reason: 'Invalid staff key' }]);
  });

  it('preserves a rejected reference hidden by saved settings throughout practice', () => {
    const text = xml(['Chart', 'Student'], metadata(field(badReference)));
    const legacy = { hiddenIds: ['P1-1'] };
    const practice = { targets: [{ partId: 'P2' }], printReferences: false };
    for (const preset of [undefined, practice, { ...practice, printReferences: true }]) {
      const result = resolve(text, { legacy, practice: preset });
      expect(result.screen).toEqual(['P2-1']);
      expect(result.print).toEqual(preset?.printReferences ? ['P1-1', 'P2-1'] : ['P2-1']);
      expect(result.cursor).toBe('P2-1');
      expect(result.audio).toEqual(['P2-1']);
      expect(result.mixer).toEqual(['P2-1']);
    }
    expect(legacy.hiddenIds).toEqual(['P1-1']);
  });

  it('retains the existing non-reference fallback when a valid field survives', () => {
    const text = xml(['Piano'], metadata(field('{"version":1,"audible":false,"gain":200}')));
    expect(resolve(text).sounding).toEqual([]);
    const result = resolve(text, { host: host({ P1: { visible: true } }) });
    expect(result.tracks[0].role).toBeUndefined();
    expect(result.sounding).toEqual(['P1-1']);
  });

  it.each([
    { name: 'host gain', payload: badReference, rule: { gain: 50 }, gain: 50, staff: 1 },
    { name: 'host visibility', payload: badReference, rule: { visible: true }, gain: 100, staff: 1 },
    { name: 'embedded gain', payload: '{"version":1,"gain":60}', rule: { role: 'reference', gain: 200 }, gain: 60, staff: 1 },
    { name: 'staff gain', payload: '{"version":1,"role":"reference","gain":20,"g\\u0061in":40,"staves":{"2":{"gain":50}}}',
      rule: undefined, gain: 50, staff: 2 },
  ])('keeps a rejected reference silent with only $name remaining', ({ payload, rule, gain, staff }) => {
    const text = xml(['Chart'], metadata(field(payload))).replace(note, staff === 2 ? twoStaves : note);
    const result = resolve(text, { host: rule && host({ P1: rule }), practice: { targets: [{ partId: 'P1', staff }] } });
    expect(result.tracks[staff - 1]).toMatchObject({ role: 'reference', gain, audible: false, mixer: false, mute: true });
    expect(result.audio).toEqual([]);
    expect(result.mixer).toEqual([]);
    expect(result.sounding).toEqual([]);
    expect(result.cursor).toBeUndefined();
    expect(result.diagnostics).toContainEqual({ origin: 'practice', target: 'P1', reason: 'Missing or ineligible student staff' });
  });

  it('lets a valid lower marker win over a rejected reference and a role-less host', () => {
    const result = resolve(xml(['Piano [ACC]'], metadata(field(badReference))), { host: host({ P1: { gain: 50 } }) });
    expect(result.tracks[0]).toMatchObject({ role: 'accompaniment', gain: 50 });
    expect(result.sounding).toEqual(['P1-1']);
  });

  it('retains only silence from repeated references and still rejects the declarations', () => {
    const ref = field('{"version":1,"role":"reference","gain":40}');
    const rejected = field(badReference);
    for (const text of [xml(['Chart [REF] [ref]']), xml(['Chart'], metadata(ref + ref)), xml(['Chart'], metadata(rejected + rejected))]) {
      const result = resolve(text);
      expect(result.diagnostics[0].reason).toMatch(/Repeated|Duplicate/);
      expect(result.tracks[0].name).toBe(parseMusicXml(text).parts[0].name);
      expect(result.tracks[0]).toMatchObject({ bound: false, gain: 100, mute: true, mixer: false, audible: false });
      expect(result.cursor).toBeUndefined();
      expect(resolve(text, { host: host({ P1: { role: 'melody' } }) }).sounding).toEqual(['P1-1']);
    }
  });

  it('discards invalid envelopes and ambiguous roles without guessing a reference', () => {
    const ref = field('{"version":1,"role":"reference"}');
    for (const result of [
      resolve(xml(['Chart']), { host: { ...host({ P1: { role: 'reference' } }), extra: true } }),
      resolve(xml(['Chart'], metadata(field('{"version":2,"role":"reference"}')))),
      resolve(xml(['Chart'], metadata(field('{"version":2,"versi\\u006fn":1,"role":"reference"}')))),
      resolve(xml(['Chart'], metadata(field('{"version":1,"role":"reference","r\\u006fle":"guide"}')))),
      resolve(xml(['Chart'], metadata(ref + field('{"version":1,"role":"melody"}')))),
      resolve(xml(['Chart [REF] [ACC]'])),
      resolve(xml(['Chart [ACC] [REF] [REF]'])),
    ]) {
      expect(result.diagnostics).toHaveLength(1);
      expect(result.tracks[0].bound).toBe(false);
      expect(result.sounding).toEqual(['P1-1']);
    }
  });

  it('applies inherited part fields to the winning staff role and keeps its reference sibling safe', () => {
    const text = xml(['Piano [REF]']).replace(note, twoStaves);
    const parts = { P1: { function: 'chords', gain: 40, staves: { 2: { role: 'accompaniment' } } } };
    const result = resolve(text, { host: host(parts), generate: both });
    expect(result.tracks[1]).toMatchObject({ role: 'accompaniment', function: 'chords', gain: 40 });
    expect(result.tracks[0]).toMatchObject({ role: 'reference', audible: false, mixer: false, mute: true });
    expect(result.tracks[0].function).toBeUndefined();
    expect(result.diagnostics).toEqual([{ origin: 'host', target: 'P1-1', reason: 'Conflicting reference override' }]);
    expect(result.screen).toEqual(['P1-1']);
    expect(result.cursor).toBeUndefined();
    expect(result.sounding).toEqual(['P1-2', 'backing:bass']);
    expect(result.mixer).toEqual(result.sounding);
  });

  it('requires a separate generation request, deduplicates functions and keeps generated tracks off paper', () => {
    const text = xml(['Piano', 'Drums', 'Flute']);
    const config = {
      ...host({ P1: { role: 'melody' }, P2: { function: 'percussion' }, P3: { function: 'other' } }),
      generated: { bass: { role: 'accompaniment', function: 'bass', mixer: false, gain: 50 } },
    };
    expect(resolve(text, { host: config }).tracks).toHaveLength(3);
    const result = resolve(text, { host: config, generate: [...both, ...both], reference: true });
    expect(result.sounding).toEqual(['P1-1', 'P2-1', 'P3-1', 'backing:chords', 'backing:bass']);
    expect(result.print).toEqual(['P1-1', 'P2-1', 'P3-1']);
    expect(result.mixer).toEqual(['P1-1', 'P2-1', 'P3-1', 'backing:chords']);
    expect(result.reference).toBe(true);
    expect(new Set(result.tracks.map(t => t.key)).size).toBe(5);
    for (const rule of [{ role: 'melody', function: 'bass' }, { function: 'chords' }, { visible: true }, { print: true },
      { gain: '50' }, { staves: {} }]) {
      const bad = { ...config, generated: { bass: { ...config.generated.bass, ...rule } } };
      const isolated = resolve(text, { host: bad, generate: both });
      expect(isolated.diagnostics[0].target).toBe('generated/bass');
      expect(isolated.sounding).toEqual(['P1-1', 'P2-1', 'P3-1', 'backing:chords']);
    }
  });

  it('reserves each declared function independently of eligibility, gain, mute, visibility and practice', () => {
    const text = xml(['Piano [ACC]', 'Guitar [ACC]', 'Student']);
    for (const patch of [{ mute: true }, { gain: 0 }, { audible: false }]) {
      const parts = { P1: { function: 'chords', ...patch }, P2: { function: 'chords' }, P3: { role: 'melody' } };
      const result = resolve(text, { host: host(parts), generate: both, practice: { targets: [{ partId: 'P3' }] } });
      expect(result.mixer).toEqual(['P1-1', 'P2-1', 'P3-1', 'backing:bass']);
      expect(result.sounding).toEqual(['P2-1', 'P3-1', 'backing:bass']);
      expect(result.screen).toEqual(['P3-1']);
    }
    const result = resolve(text, { host: host({
      P1: { function: 'chords', audible: false }, P2: { function: 'bass', audible: false }, P3: { role: 'melody' },
    }), generate: both });
    expect(result.audio).toEqual(['P3-1']);
    expect(result.tracks).toHaveLength(3);
  });

  it('suppresses both generated functions when an eligible track is unclassified', () => {
    for (const name of ['Piano [ACC]', 'Teacher [GUIDE]', 'Guitar']) {
      for (const patch of [{}, { visible: false }, { mute: true }, { gain: 0 }, { mixer: false }]) {
        const result = resolve(xml([name]), { generate: both, host: host({ P1: patch }) });
        expect(result.tracks).toHaveLength(1);
        expect(result.diagnostics).toContainEqual(expect.objectContaining({ origin: 'generation', target: 'P1-1' }));
      }
    }
    const hidden = resolve(xml(['Piano']), { generate: both, legacy: { hiddenIds: ['P1-1'] } });
    expect(hidden.sounding).toEqual([]);
    expect(hidden.tracks).toHaveLength(1);
  });

  it('keeps hidden printable staff audible without a mixer row and recomputes role defaults on overrides', () => {
    const text = xml(['Piano [GUIDE]', 'Bass [ACC]'], metadata(field('{"version":1,"gain":75,"mixer":false}')));
    const result = resolve(text, { host: host({ P1: { role: 'accompaniment', print: true }, P2: { visible: true, print: false } }) });
    expect(result.sounding).toEqual(['P1-1', 'P2-1']);
    expect(result.print).toEqual(['P1-1']);
    expect(result.screen).toEqual(['P2-1']);
    expect(result.mixer).toEqual(['P2-1']);
    expect(result.tracks[0]).toMatchObject({ mute: false, gain: 75, visible: false, print: true });
  });

  it('retains edits beneath host and practice presets, scoped to the imported document, revision and arrangement', () => {
    const text = xml(['Piano [ACC]', 'Guitar [ACC]']);
    const score = read(text);
    const initial = resolvePartRoles(score, options);
    const session = editSession(initial.session!, initial.tracks[0].key!, { gain: 30, visible: true, print: true, mute: true });
    const practice = { targets: [{ partId: 'P2' }] };
    const playing = resolvePartRoles(score, { ...options, session, practice, host: host({ P1: { gain: 0, mute: false } }) });
    expect(playing.tracks[0]).toMatchObject({ visible: false, print: false, gain: 0, mute: false });
    expect(playing.cursor).toBe('P2-1');
    expect(resolvePartRoles({ ...score }, { ...options, session }).tracks[0]).toMatchObject({ visible: true, print: true, gain: 30, mute: true });
    for (const patch of [{ revision: 'r2' }, { arrangement: 'solo' }]) {
      const fresh = resolvePartRoles(score, { ...options, session, ...patch });
      expect(fresh.tracks[0].key).not.toBe(initial.tracks[0].key);
      expect(fresh.tracks[0].gain).toBe(100);
    }
    expect(resolve(text, { session }).tracks[0].gain).toBe(100);
    expect(resolvePartRoles(score, { ...options, session, enabled: false }).session).toBeUndefined();
  });

  it('rejects an entire ambiguous or missing practice selection and leaves the previous defaults intact', () => {
    const text = xml(['Guitar [ACC]', 'Chart [REF]', 'Teacher [GUIDE]']);
    const student = { partId: 'P1' };
    for (const targets of [[], [student, student], [student, { ...student, staff: 1 }], [student, { partId: 'lost' }],
      [{ ...student, staff: 0 }], [{ partId: 'P2' }], [{ partId: 'P3' }], [Object.create(student)], [{ ...student, staffNumber: 1 }]]) {
      const result = resolve(text, { practice: { targets } });
      expect(result.diagnostics[0].origin).toBe('practice');
      expect(result.cursor).toBeUndefined();
      expect(result.screen).toEqual(['P2-1']);
    }
  });
});
