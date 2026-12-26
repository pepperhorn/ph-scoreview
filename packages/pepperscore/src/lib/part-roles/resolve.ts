import { backingParts, BASS, cardVoice, CHORDS } from '../harmony/backing';
import type { Part, Score } from '../score';
import type { CardFace, PartEdit } from './contract';
import { conflictsWithReference, decodeRoles, record, type Backing, type Diagnostic, type GeneratedRules,
  type PartRules, type Role, type RoleRule, type RuleLayer } from './rules';
import { rolesFor, type RolePart, type RoleStaff } from './source';

type Controls = Required<Omit<RoleRule, 'role' | 'function'>>;
const fields = ['visible', 'print', 'mixer', 'mute', 'gain'] as const;
const controlled = (host?: RoleRule | null) => fields.filter(field => host?.[field] !== undefined);
export type Session = { document: object; scope: string; edits: ReadonlyMap<string, PartEdit> };

type Options = {
  enabled: boolean;
  arrangement: string;
  revision: string;
  edition?: string;
  host?: unknown;
  generate?: readonly Backing[];
  chordFace?: CardFace;
  reference?: boolean;
  harmonyStaffId?: string;
  practice?: unknown;
  session?: Session;
  legacy?: { hiddenIds?: readonly string[]; trackVolumes?: Record<string, number> };
};

const melody = { visible: true, audible: true, mixer: true, print: true, mute: false, gain: 100 };
const accompaniment = { ...melody, visible: false, print: false };
const defaults: Record<Role, Controls> = {
  melody, accompaniment,
  guide: { ...accompaniment, mute: true },
  reference: { ...melody, audible: false, mixer: false, mute: true },
};

export function editSession(session: Session, key: string, edit: PartEdit): Session {
  const edits = new Map(session.edits);
  edits.set(key, { ...edits.get(key), ...edit });
  return { ...session, edits };
}

function mergeRules(origin: 'host' | 'embedded', target: RoleStaff, rules: PartRules | undefined,
  aboveReference: RuleLayer[], diagnostics: Diagnostic[]) {
  const result: RoleRule = {};
  function apply(layer?: RuleLayer) {
    if (!layer?.fields) return;
    const rule = layer.fields;
    if (aboveReference.includes(layer) && conflictsWithReference(rule)) {
      diagnostics.push({ origin, target: target.id, reason: 'Conflicting reference override' });
      return;
    }
    Object.assign(result, rule);
  }
  apply(rules);
  apply(rules?.staves.get(target.staff));
  return result;
}

function bind(target: RoleStaff, source: RolePart, hostRules: PartRules | undefined, diagnostics: Diagnostic[]) {
  const marker = source.marker ? { role: source.marker } : {};
  const layers: RuleLayer[] = [
    hostRules?.staves.get(target.staff), hostRules, source.rules?.staves.get(target.staff), source.rules, { fields: marker },
  ].filter(layer => layer !== undefined);
  const winner = layers.findIndex(layer => layer.fields?.role);
  const role = layers[winner]?.fields?.role;
  // Only higher overrides can conflict. Inherit lower fields and enforce silence in authored().
  const aboveReference = role === 'reference' ? layers.slice(0, winner) : [];
  const embedded = { ...marker, ...mergeRules('embedded', target, source.rules, aboveReference, diagnostics) };
  const host = mergeRules('host', target, hostRules, aboveReference, diagnostics);
  const bound = Object.keys(host).length > 0 || Object.keys(embedded).length > 0;
  if (!bound) for (const layer of layers) Object.assign(embedded, layer.silence);
  // Gain and visibility can survive a rejected reference. Only an explicit role can replace it.
  if (!role && (target.rejectedReference || layers.some(layer => layer.silence?.role === 'reference'))) {
    embedded.role = 'reference';
  }
  return { target, host, embedded, bound, role: host.role ?? embedded.role };
}

type Binding = ReturnType<typeof bind>;

function selectPractice(practice: unknown, bindings: Binding[], diagnostics: Diagnostic[]) {
  if (practice === undefined) return;
  const reject = (target: string, reason: string) => {
    diagnostics.push({ origin: 'practice', target, reason });
    return undefined;
  };
  const preset = record(practice);
  if (!preset || Object.keys(preset).some(key => key !== 'targets' && key !== 'printReferences')
    || ('printReferences' in preset && typeof preset.printReferences !== 'boolean')) return reject('practice', 'Invalid preset');
  if (!Array.isArray(preset.targets) || !preset.targets.length) return reject('practice', 'Empty selection');
  const ids = new Set<string>();
  for (const input of preset.targets) {
    const item = record(input);
    if (!item || typeof item.partId !== 'string' || Object.keys(item).some(key => key !== 'partId' && key !== 'staff')) {
      return reject('practice', 'Invalid selection');
    }
    const { partId, staff } = item;
    const matches = bindings.filter(({ target, role }) => target.partId === partId && role !== 'reference' && role !== 'guide'
      && (staff === undefined || staff === target.staff));
    if (!matches.length) return reject(partId, 'Missing or ineligible student staff');
    for (const { target } of matches) {
      if (ids.has(target.id)) return reject(target.id, 'Overlapping selection');
      ids.add(target.id);
    }
  }
  return { ids, printReferences: preset.printReferences === true };
}

type Selection = ReturnType<typeof selectPractice>;

function authored(part: Part, binding: Binding | undefined, options: Options, session: Session | undefined,
  selected: Selection) {
  const { target, host, embedded, bound, role } = binding ?? {};
  const key = JSON.stringify([options.arrangement, options.edition, options.revision, 'authored', target?.partId, target?.staff]);
  const edit = target && session?.edits.get(key);
  const practiceVoice = selected && target && role !== 'reference';
  const hidden = !bound && !practiceVoice && options.legacy?.hiddenIds?.includes(part.id);
  const legacy = { ...melody, visible: !hidden, print: !hidden, mute: !!hidden, gain: options.legacy?.trackVolumes?.[part.id] ?? 100 };
  const preset = selected && (role === 'reference'
    ? { print: selected.printReferences }
    : { visible: selected.ids.has(part.id), print: selected.ids.has(part.id) });
  const controls = {
    ...(bound ? defaults[role ?? 'melody'] : legacy),
    ...embedded, ...edit, ...preset, ...host,
  };
  if (role === 'reference') {
    controls.audible = controls.mixer = false;
    controls.mute = true;
    delete controls.function;
  } else if (hidden) controls.mute = true;
  return {
    id: part.id, generated: false, controlled: controlled(host), key: target ? key : undefined, bound: !!bound, ...controls,
    name: target?.name ?? part.name, instrument: target?.instrument ?? part.instrument,
    gmProgram: target ? target.gmProgram : part.gmProgram, gmSoundfont: target ? target.gmSoundfont : part.gmSoundfont,
    partId: target?.partId, staff: target?.staff,
  };
}

function backing(tracks: ReturnType<typeof authored>[], options: Options, session: Session,
  generated: GeneratedRules | undefined, diagnostics: Diagnostic[], selected: Selection) {
  const requested = new Set(options.generate);
  if (!requested.size) return [];
  let ambiguous = false;
  for (const track of tracks) {
    if (track.role === 'reference') continue;
    if (track.function === 'chords' || track.function === 'bass') requested.delete(track.function);
    else if (!track.function && track.role !== 'melody' && (track.audible || track.role === 'guide' || track.role === 'accompaniment')) {
      diagnostics.push({ origin: 'generation', target: track.id, reason: 'Unclassified backing owner' });
      ambiguous = true;
    }
  }
  if (!generated || ambiguous) return [];
  return (['chords', 'bass'] as const).filter(fn => requested.has(fn) && generated.get(fn) !== null).map(fn => {
    const key = JSON.stringify([options.arrangement, options.edition, options.revision, 'generated', fn]);
    const voice = fn === 'chords' && options.chordFace ? cardVoice : backingParts.find(part => part.id === (fn === 'chords' ? CHORDS : BASS))!;
    const canDisplay = fn === 'chords' && !!options.chordFace;
    const preset = canDisplay && selected && { visible: false, print: false };
    const controls = { ...accompaniment, ...session.edits.get(key), ...preset, ...generated.get(fn) };
    return {
      ...voice, generated: true, controlled: controlled(generated.get(fn)), key, bound: true, name: fn === 'chords' ? 'Chords' : 'Bass',
      ...controls,
      role: 'accompaniment' as const, function: fn, visible: canDisplay && controls.visible, print: canDisplay && controls.print,
    };
  });
}

/** No reader state is mutated. Both clocks use the same owners, independent of the view. */
export function resolvePartRoles(score: Score, options: Options) {
  const format = score.document?.format;
  const supported = format === 'musicxml' || format === 'mxl';
  const source = options.enabled && supported ? rolesFor(score) : undefined;
  const diagnostics = source?.diagnostics.slice() ?? [];
  const bindings = new Map<string, Binding>();
  let session: Session | undefined;
  let selected: Selection;
  let generated: GeneratedRules | undefined;
  if (options.enabled && !source) {
    diagnostics.push({ origin: 'source', target: format ?? score.source, reason: supported ? 'Missing import mapping' : 'Unsupported format' });
  }
  if (source) {
    const scope = JSON.stringify([options.arrangement, options.edition, options.revision]);
    session = options.session?.document === score.document && options.session?.scope === scope
      ? options.session : { document: score.document!, scope, edits: new Map() };
    const host = decodeRoles(options.host === undefined ? { version: 1 } : options.host, diagnostics, undefined, !!options.chordFace);
    for (const [id, rules] of host.parts) {
      const part = source.parts.get(id);
      if (!part) diagnostics.push({ origin: 'host', target: id, reason: 'Missing or ambiguous part' });
      else for (const number of rules.staves.keys()) {
        if (!part.staves.some(staff => staff.staff === number)) {
          diagnostics.push({ origin: 'host', target: id + '/' + number, reason: 'Missing or mirrored staff' });
        }
      }
    }
    // Bad identities or rules can obscure ownership. A later conflict rejected because
    // its target is a known reference cannot introduce a competing owner.
    if (diagnostics.every(item => item.origin === 'generation')) generated = host.generated;
    for (const [id, part] of source.parts) {
      for (const staff of part.staves) bindings.set(staff.id, bind(staff, part, host.parts.get(id), diagnostics));
    }
    selected = selectPractice(options.practice, [...bindings.values()], diagnostics);
  }
  const staves = score.parts.filter(part => !part.tabOf).map(part => authored(part, bindings.get(part.id), options, session, selected));
  const { harmonyStaffId } = options;
  const harmony = staves.find(track => track.id === harmonyStaffId && track.key && track.role === 'melody');
  const missing = !harmony && harmonyStaffId !== undefined;
  if (missing) diagnostics.push({ origin: 'generation', target: harmonyStaffId, reason: 'Expected a mapped melody staff' });
  const extra = session && !missing ? backing(staves, options, session, generated, diagnostics, selected) : [];
  const tracks = [...staves, ...extra];
  const screen = staves.filter(track => track.visible);
  const print = staves.filter(track => track.print);
  const music = screen.filter(track => track.role !== 'reference');
  const cursor = music.find(track => selected?.ids.has(track.id)) ?? music.find(track => track.role === 'melody') ?? music[0];
  if (source && !print.length && !extra.some(track => track.print)) diagnostics.push({ origin: 'source', target: 'print', reason: 'No printable staff' });
  return {
    tracks, session, diagnostics, practicing: !!selected, printReferences: selected?.printReferences === true, cursor: cursor?.id,
    screen: screen.map(track => track.id), print: print.map(track => track.id),
    mixer: tracks.filter(track => track.mixer).map(track => track.id),
    audio: tracks.filter(track => track.audible).map(track => track.id),
    sounding: tracks.filter(track => track.audible && !track.mute && track.gain > 0).map(track => track.id),
    harmonyStaffId: harmony?.id,
    reference: !missing && !!source && !!options.reference && !staves.some(track => track.role === 'reference'),
  };
}
