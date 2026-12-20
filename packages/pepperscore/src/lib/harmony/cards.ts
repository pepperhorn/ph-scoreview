import { sha256Hex } from '../file-state';
import type { CardFace, CardShape, PartArrangement } from '../part-roles/contract';
import { record, type Diagnostic } from '../part-roles/rules';

const tunings = {
  'guitar-top3': [40, 45, 50, 55, 59, 64],
  guitar: [40, 45, 50, 55, 59, 64],
  ukulele: [67, 60, 64, 69],
};
export const CARD_SOUND = 'acoustic_guitar_nylon';
export const PIANO_SOUND = 'acoustic_grand_piano';
export const isCardFace = (value: unknown): value is CardFace => typeof value === 'string' && Object.hasOwn(tunings, value);
const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const hex = (value: unknown): value is string => typeof value === 'string' && /^sha256:[a-f0-9]{64}$/.test(value);
const digest = (canonical: string) => 'sha256:' + sha256Hex(new TextEncoder().encode(canonical));
const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;

type Raw = Record<string, unknown>;
type Scalar = string | number | boolean | null;
const scalar = (value: unknown): value is Scalar =>
  value === null || typeof value === 'string' || typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value));

function fields(value: Raw, keys: readonly string[]) {
  const values = keys.map(key => value[key]);
  return values.every(scalar) ? values : undefined;
}

function rows(value: unknown, keys: readonly string[], optionalFinger = false) {
  if (!Array.isArray(value)) return;
  const result: Scalar[][] = [];
  for (const item of value) {
    const row = record(item);
    const values = row && fields(row, keys);
    if (!values) return;
    if (optionalFinger) {
      const finger = row.finger ?? null;
      if (!scalar(finger)) return;
      values.push(finger);
    }
    result.push(values);
  }
  return result;
}

function compareBarres(a: Scalar[], b: Scalar[]) {
  for (let i = 0; i < 4; i++) {
    if (a[i] === b[i]) continue;
    if (typeof a[i] === 'number' && typeof b[i] === 'number') return Number(a[i]) - Number(b[i]);
    // Malformed scalar fields still have a deterministic serialization and fail if selected.
    return JSON.stringify(a[i]) < JSON.stringify(b[i]) ? -1 : 1;
  }
  return 0;
}

type Entry = { slot: Scalar[]; card: Scalar[]; strings: Scalar[][]; barres: Scalar[][] };
function entries(list: unknown, override = false) {
  if (!Array.isArray(list)) return;
  const result: Entry[] = [];
  for (const input of list) {
    const entry = record(input), shape = record(entry?.shape);
    if (!entry || !shape) return;
    const slot = fields(entry, override ? ['eventId', 'occurrence', 'chord', 'concertKey', 'capo'] : ['chord', 'concertKey', 'capo']);
    const card = fields(shape, ['cardId', 'cardRevision', 'face', 'cardSymbol', 'shapeHash', 'pitchHash', 'baseFret']);
    const strings = rows(shape.strings, ['string', 'openMidi', 'fret'], true);
    const barres = rows(shape.barres, ['fromString', 'toString', 'fret', 'finger']);
    if (!slot || !card || !strings || !barres) return;
    result.push({ slot, card, strings, barres: barres.sort(compareBarres) });
  }
  return result;
}

const ordered = (list: Entry[]) =>
  list.map(({ slot, card, strings, barres }) => JSON.stringify([...slot, [...card, strings, barres]])).sort().map(item => JSON.parse(item));

type Slot = { chord: string; concertKey: string; capo: number; face: CardFace };
type Reason = 'Missing shape' | 'Invalid shape' | 'Conflicting shapes' | 'Rejected shape bundle';
type ResolvedCard = { shape: CardShape; pitches: { string: number; midi: number }[] };
type Choice = ResolvedCard | { reason: Reason };

const digit = (value: unknown): value is CardShape['barres'][number]['finger'] => integer(value, 1, 4);

function verify(entry: Entry, capo: number, face: CardFace): ResolvedCard | undefined {
  const { card, strings, barres } = entry;
  const [cardId, cardRevision, , cardSymbol, shapeHash, pitchHash, baseFret] = card;
  const tuning: readonly number[] = tunings[face];
  if (!text(cardId) || !text(cardRevision) || !text(cardSymbol) || !hex(shapeHash) || !hex(pitchHash)
    || !integer(baseFret, 1, 24) || !integer(capo, 0, 12) || strings.length !== tuning.length) return;
  const positions: CardShape['strings'][number][] = [];
  const pitches: ResolvedCard['pitches'] = [];
  for (const [i, [string, openMidi, fret, finger]] of strings.entries()) {
    if (string !== tuning.length - i || openMidi !== tuning[i] || (fret !== null && !integer(fret, 0, 24))
      || (face === 'guitar-top3' && i < 3 && fret !== null)
      || (finger !== null && (!digit(finger) || !fret))) return;
    positions.push({ string, openMidi, fret, ...(finger === null ? {} : { finger }) });
    if (fret !== null) {
      const midi = openMidi + capo + fret;
      if (!integer(midi, 0, 127)) return;
      pitches.push({ string, midi });
    }
  }
  if (!pitches.length) return;
  const fingers: CardShape['barres'][number][] = [];
  for (const [fromString, toString, fret, finger] of barres) {
    if (!integer(fromString, 2, strings.length) || !integer(toString, 1, fromString - 1)
      || !integer(fret, 1, 24) || !digit(finger)) return;
    const sounding = positions.filter(item => item.string <= fromString && item.string >= toString && item.fret !== null);
    if (sounding.some(item => item.fret! < fret) || !sounding.some(item => item.fret === fret)) return;
    fingers.push({ fromString, toString, fret, finger });
  }
  const frets = positions.map(item => item.fret ?? 'x').join(',');
  if (digest(`shape/1|fretted|${face}|${tuning.join(',')}|capo=${capo}|${frets}`) !== shapeHash) return;
  if (digest('pitch/1|' + pitches.map(item => item.midi).sort((a, b) => a - b).join(',')) !== pitchHash) return;
  return { shape: { cardId, cardRevision, face, cardSymbol, shapeHash, pitchHash, baseFret, strings: positions, barres: fingers }, pitches };
}

const slotKey = (slot: Slot) => JSON.stringify([slot.chord, slot.concertKey, slot.capo, slot.face]);
function tier(list: Entry[], override: boolean) {
  const indexed = new Map<string, Entry[]>();
  for (const entry of list) {
    const key = JSON.stringify([...entry.slot, entry.card[2]]);
    const matches = indexed.get(key);
    if (matches) matches.push(entry);
    else indexed.set(key, [entry]);
  }
  return (slot: Slot, eventId?: string, occurrence?: number) => {
    if (override && occurrence === undefined) return;
    const suffix = [slot.chord, slot.concertKey, slot.capo, slot.face];
    return indexed.get(JSON.stringify(override ? [eventId, occurrence, ...suffix] : suffix));
  };
}

function readBundle(input: unknown) {
  try {
    const bundle = record(input);
    if (!bundle || bundle.version !== 1 || !text(bundle.songId) || !text(bundle.libraryVersion)
      || !hex(bundle.generatorHash) || !hex(bundle.sourceHash) || !hex(bundle.cardIndexHash) || !hex(bundle.overridesHash)) return;
    const approved = entries(bundle.approvedCards), defaults = entries(bundle.songDefaults), overrides = entries(bundle.overrides, true);
    if (approved && defaults && overrides) return { bundle, approved, defaults, overrides };
  } catch {
    // A host can supply a proxy or an array with accessors.
    return;
  }
}

export function cardResolver(input: unknown, identity: PartArrangement, sourceHash?: string) {
  const reject = { revision: input === undefined ? 'missing' : 'rejected', rejected: input !== undefined,
    choose: (): Choice => ({ reason: input === undefined ? 'Missing shape' : 'Rejected shape bundle' }),
    stale: (): Diagnostic[] => [] };
  const parsed = readBundle(input);
  if (!parsed) return reject;
  const { bundle, approved, defaults, overrides } = parsed;
  if (bundle.arrangement !== identity.arrangement || bundle.edition !== identity.edition
    || bundle.revision !== identity.revision || bundle.sourceHash !== sourceHash
    || bundle.cardIndexHash !== digest(JSON.stringify(['cards/1', ordered(approved)]))
    || bundle.overridesHash !== digest(JSON.stringify(['overrides/1', ordered(defaults), ordered(overrides)]))) return reject;

  const overrideTier = tier(overrides, true), defaultTier = tier(defaults, false), approvedTier = tier(approved, false);
  const cache = new Map<Entry, ResolvedCard | undefined>();
  return {
    revision: bundle.cardIndexHash + bundle.overridesHash,
    rejected: false,
    choose(slot: Slot, eventId: string, occurrence?: number): Choice {
      const matching = overrideTier(slot, eventId, occurrence) ?? defaultTier(slot) ?? approvedTier(slot);
      if (!matching) return { reason: 'Missing shape' };
      if (matching.length !== 1) return { reason: 'Conflicting shapes' };
      const entry = matching[0];
      if (!cache.has(entry)) cache.set(entry, verify(entry, slot.capo, slot.face));
      return cache.get(entry) ?? { reason: 'Invalid shape' };
    },
    stale(onsets: ReadonlyMap<string, Slot>, eventSlots: ReadonlyMap<string, Slot>, shadowed: ReadonlySet<string>, capo: number, face: CardFace): Diagnostic[] {
      const diagnostics = new Map<string, Diagnostic>();
      for (const { slot, card } of overrides) {
        const [eventId, occurrence, chord, key, entryCapo] = slot;
        if (entryCapo !== capo || card[2] !== face || shadowed.has(String(eventId))) continue;
        const onset = JSON.stringify([eventId, occurrence]);
        const active = onsets.get(onset);
        const known = active ?? eventSlots.get(String(eventId));
        if ((known && known.concertKey !== key) || active?.chord === chord) continue;
        diagnostics.set(onset, { origin: 'generation', target: String(eventId), reason: 'Stale shape override' });
      }
      return [...diagnostics.values()];
    },
  };
}

export function missingShape(slot: Slot, reason: Reason, eventId: string) {
  return [slotKey(slot) + reason, { origin: 'generation', target: eventId, reason, missingShape: slot }] as const;
}
