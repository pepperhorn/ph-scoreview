import { describe, expect, it } from 'vitest';
import type { AccompanimentProfile } from '../part-roles/contract';
import { readerPitch, switchedView } from '../instrument-switch-state';
import type { PartSwitch } from '../instrument-view';
import { respellMei } from '../notation/mei-spelling';
import { pitch, type KeyMode, type Pitch, type Score } from '../score';
import * as transpose from '../transpose';
import { harmonyChanges, profiledReference } from './backing';
import { profileFor } from './profiles';
import { selectReference } from './profile-reference';
import { referenceChord } from './piano';
import { registerHarmony, type HarmonyEvent } from './source';

type Profile = Exclude<AccompanimentProfile, 'ukulele'>;
type Source = 'concert' | 'concert-basis' | 'B-flat';
type Setting = { requested: 'written' | 'concert'; semitones: number; flip: boolean };
const staff = 'P1';
const letters = 'CDEFGAB';
const natural = [0, 2, 4, 5, 7, 9, 11];
const names = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const fifthsNames = ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'];
const mod = (n: number, base: number) => ((n % base) + base) % base;
const nameOf = (tone: { step: string; alter: number }) => tone.step + (tone.alter < 0 ? 'b'.repeat(-tone.alter) : '#'.repeat(tone.alter));
const toneOf = (name: string) => ({ step: name[0], alter: name.slice(1).replaceAll('b', '').length - name.slice(1).replaceAll('#', '').length });
const pcOf = ({ step, alter }: ReturnType<typeof toneOf>) => mod(natural[letters.indexOf(step)] + alter, 12);
const sourceShift = { semitones: -2, diatonic: -1 };
const suffix: Record<string, string> = { major: '', minor: 'm', dominant: '7', 'diminished-seventh': 'dim7' };

function authoredTone(name: string, source: Source) {
  const tone = toneOf(name);
  if (source !== 'B-flat') return tone;
  const next = mod(letters.indexOf(tone.step) + 1, 7);
  const alter = mod(pcOf(tone) + 2 - natural[next] + 6, 12) - 6;
  return { step: letters[next], alter };
}

function event(name: string, kind: string, source: Source, bar: number, slash?: string): HarmonyEvent {
  const root = authoredTone(name, source);
  const bass = slash ? authoredTone(slash, source) : undefined;
  return {
    id: 'chord-' + bar, staffId: staff, position: { bar, beat: '0' }, kind, root, bass, degrees: [],
    ...(source === 'B-flat' ? { writtenToConcert: sourceShift } : {}),
    symbol: nameOf(root) + suffix[kind] + (bass ? '/' + nameOf(bass) : ''),
  };
}

function sourceScore(fifths: number, keyMode: KeyMode, source: Source, events: HarmonyEvent[]): Score {
  // Two more sharps give the B-flat source its written key. Keep the key in the notatable range.
  const writtenKey = source === 'B-flat' ? (fifths > 5 ? fifths - 10 : fifths + 2) : fifths;
  const transposition = source === 'concert' ? undefined : sourceShift;
  const score: Score = { title: '', source: '', tempo: 120, beats: 4, beatType: 4, key: writtenKey, keyMode, parts: [{
    id: staff, name: staff, clef: 'treble', instrument: 'piano',
    pitchBasis: source === 'concert-basis' ? 'concert' : 'written', transposition, key: writtenKey, keyMode,
    measures: events.map(({ root }, index) => ({
      index, beats: 4, key: writtenKey, keyMode, notes: [{ id: 'n' + index, start: 0, duration: 4, pitches: [pitch(root!.step, 4, root!.alter)] }],
    })),
  }] };
  registerHarmony(score, events);
  return score;
}

function displayedLabels(spec: ReturnType<typeof transpose.spellingSpecFor>, events: HarmonyEvent[]) {
  // Give the worker pass the pitch classes after Verovio's global transposition. Its spelling pass
  // chooses the labels from those pitch classes, the staff shift, and the staff's written key.
  const symbol = ({ root, bass, kind, symbol }: HarmonyEvent) => {
    if (!spec.interval) return symbol;
    const move = (tone: ReturnType<typeof toneOf>) => names[mod(pcOf(tone) + spec.semitones, 12)];
    return move(root!) + suffix[kind] + (bass ? '/' + move(bass) : '');
  };
  const mei = '<score><scoreDef><staffGrp><staffDef n="1"/></staffGrp></scoreDef><section>'
    + events.map(event => `<measure><staff n="1"><layer><mRest/></layer></staff><harm staff="1" tstamp="1">${symbol(event)}</harm></measure>`).join('')
    + '</section></score>';
  return [...respellMei(mei, spec).matchAll(/<harm\b[^>]*>([^<]*)<\/harm>/g)].map(match => match[1]);
}

function examine(score: Score, events: HarmonyEvent[], profile: Profile, setting: Setting) {
  const choice: PartSwitch = { instrument: profile, autoRange: false, level: 'advanced', octaves: {} };
  const switches = { [staff]: choice };
  const { scorePitch } = readerPitch(score, switches, setting.requested);
  const shown = switchedView(transpose.scoreForView(score, scorePitch, setting.semitones, setting.flip), switches, scorePitch).score;
  const { scorePitch: audioPitch } = readerPitch(score, {}, setting.requested);
  const changes = harmonyChanges(score, staff, audioPitch, setting.semitones, setting.flip);
  const range = profileFor(profile, 'advanced');
  const spec = transpose.spellingSpecFor(shown, new Map([[staff, '1']]));
  const view = {
    range: range.referenceRange, maxSpan: range.maxSpan,
    ...transpose.writtenStaffSpelling(shown, staff),
    writtenSemitones: (bar: number) => -(shown.parts[0].measures[bar].transposition?.semitones ?? shown.parts[0].transposition?.semitones ?? 0),
  };
  const projected = profiledReference(changes, view);
  const labels = displayedLabels(spec, events);
  let previous: number[] | undefined;
  return projected.map((change, index) => {
    const concert = referenceChord(change.event, change.move)!;
    const selected = selectReference(concert, range.referenceRange, range.maxSpan, previous);
    if (selected) previous = selected.map(note => note.midi);
    return { label: labels[index], stack: change.reference, midi: selected?.map(note => note.midi + view.writtenSemitones(index)) };
  });
}

const lettersIn = (stack: Pitch[] | undefined) => stack?.map(nameOf).sort();
const unshifted: Setting = { requested: 'written', semitones: 0, flip: false };
const concert: Setting = { ...unshifted, requested: 'concert' };

describe('written chord references follow the engraved label', () => {
  it.each([
    ['piano E flat in G', 'piano', 1, 'concert', 'Eb', 'major', unshifted, 'Eb', ['Eb', 'G', 'Bb']],
    ['piano B flat seven in G', 'piano', 1, 'concert', 'Bb', 'dominant', unshifted, 'Bb7', ['Bb', 'D', 'F', 'Ab']],
    ['flute E flat in G', 'flute', 1, 'concert', 'Eb', 'major', unshifted, 'Eb', ['Eb', 'G', 'Bb']],
    ['flute B flat seven in G', 'flute', 1, 'concert', 'Bb', 'dominant', unshifted, 'Bb7', ['Bb', 'D', 'F', 'Ab']],
    ['F sharp diminished seven in E flat', 'piano', -3, 'concert', 'F#', 'diminished-seventh', unshifted, 'F#dim7', ['F#', 'A', 'C', 'Eb']],
    ['trumpet written source', 'trumpet', 1, 'B-flat', 'Eb', 'major', unshifted, 'F', ['F', 'A', 'C']],
    ['trumpet E flat in written G', 'trumpet', -1, 'B-flat', 'Db', 'major', unshifted, 'Eb', ['Eb', 'G', 'Bb']],
    ['trumpet concert view', 'trumpet', 1, 'concert', 'Eb', 'major', concert, 'Eb', ['Eb', 'G', 'Bb']],
    ['alto concert view', 'alto-saxophone', 1, 'concert', 'Eb', 'major', concert, 'Eb', ['Eb', 'G', 'Bb']],
  ] as const)('%s', (_name, profile, fifths, source, root, kind, setting, label, expected) => {
    const events = [event(root, kind, source, 0)];
    const [result] = examine(sourceScore(fifths, 'major', source, events), events, profile, setting);
    expect(result.label).toBe(label);
    expect(lettersIn(result.stack)).toEqual([...expected].sort());
    expect(result.stack?.map(note => note.midi)).toEqual(result.midi);
  });

  it('uses the displayed enharmonic spelling of an in-stack slash bass', () => {
    const events = [event('D', 'dominant', 'concert', 0, 'F#')];
    const [result] = examine(sourceScore(-3, 'major', 'concert', events), events, 'trumpet', unshifted);
    expect(result.label).toBe('E7/Ab');
    expect(lettersIn(result.stack)).toEqual(['Ab', 'B', 'D', 'E']);
    expect(result.stack?.map(note => note.midi)).toEqual(result.midi);
  });

  it('matches the rendered label over the profile, source, key and view matrix', () => {
    const profiles = ['piano', 'flute', 'trumpet', 'alto-saxophone'] as const;
    const sources = ['concert', 'concert-basis', 'B-flat'] as const;
    const settings = [[0, false], [1, false], [6, false], [-2, false], [0, true], [6, true]] as const;
    const modes = ['major', 'minor'] as const;
    let compared = 0;
    const mismatches: string[] = [];
    for (const mode of modes) for (let fifths = -7; fifths <= 7; fifths++) {
      const major = toneOf(fifthsNames[fifths + 7]);
      const tonicIndex = mod(letters.indexOf(major.step) - (mode === 'minor' ? 2 : 0), 7);
      const tonicPc = mod(pcOf(major) - (mode === 'minor' ? 3 : 0), 12);
      const degree = (steps: number, semitones: number) => {
        const index = mod(tonicIndex + steps, 7);
        return nameOf({ step: letters[index], alter: mod(tonicPc + semitones - natural[index] + 6, 12) - 6 });
      };
      const tonicKind = mode === 'minor' ? 'minor' : 'major';
      const roots = [
        [degree(0, 0), tonicKind], [degree(3, 5), tonicKind], [degree(4, 7), 'dominant'],
        [degree(5, 8), 'major'], [degree(6, 10), 'major'], [degree(4, 7), 'dominant', degree(6, 11)],
      ];
      for (const source of sources) {
        const events = roots.map(([root, kind, bass], bar) => event(root, kind, source, bar, bass));
        const score = sourceScore(fifths, mode, source, events);
        for (const profile of profiles) for (const requested of ['written', 'concert'] as const) {
          for (const [semitones, flip] of settings) {
            for (const { label, stack, midi } of examine(score, events, profile, { requested, semitones, flip })) {
              compared++;
              const root = /^[A-G][#b]*/.exec(label)?.[0];
              const slash = /\/([A-G][#b]*)/.exec(label)?.[1];
              const noteFor = (name: string) => stack?.find(note => mod(note.midi, 12) === pcOf(toneOf(name)));
              const shownRoot = root && noteFor(root);
              const shownBass = slash && noteFor(slash);
              if (!shownRoot || nameOf(shownRoot) !== root || (shownBass && nameOf(shownBass) !== slash) ||
                stack?.map(note => note.midi).join() !== midi?.join()) {
                mismatches.push(`${mode} ${fifths}, ${source}, ${profile}, ${requested}, ${semitones}, flip=${flip}: ${label} → ${lettersIn(stack)}`);
              }
            }
          }
        }
      }
    }
    expect(compared).toBe(25_920);
    expect(mismatches.slice(0, 10), `${mismatches.length} of ${compared} render/label comparisons failed`).toEqual([]);
  });
});
