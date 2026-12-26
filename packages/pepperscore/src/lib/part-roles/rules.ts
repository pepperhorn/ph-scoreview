import type { CardFace } from './contract';
export type Role = 'melody' | 'accompaniment' | 'guide' | 'reference';
export type Backing = 'chords' | 'bass';
export type RoleRule = {
  role?: Role;
  function?: Backing | 'melody' | 'percussion' | 'other';
  visible?: boolean;
  audible?: boolean;
  mixer?: boolean;
  print?: boolean;
  mute?: boolean;
  gain?: number;
};
export type Diagnostic = {
  origin: 'source' | 'marker' | 'embedded' | 'host' | 'practice' | 'generation';
  target: string;
  reason: string;
  missingShape?: { chord: string; concertKey: string; capo: number; face: CardFace };
};
export type RuleLayer = { fields?: RoleRule; silence?: RoleRule };
export type PartRules = RuleLayer & { staves: Map<number, RuleLayer> };
// A rejected generated rule blocks that function. Omitted rules use the backing defaults.
export type GeneratedRules = Map<Backing, RoleRule | null>;
type Bindings = { parts: Map<string, PartRules>; generated: GeneratedRules };

const roles = ['melody', 'accompaniment', 'guide', 'reference'];
const functions = ['melody', 'chords', 'bass', 'percussion', 'other'];
const flags = ['visible', 'audible', 'mixer', 'print', 'mute'];

export function conflictsWithReference(rule: RoleRule) {
  return rule.audible === true || rule.mixer === true || rule.mute === false || rule.function !== undefined;
}

function validField([key, value]: [string, unknown]): boolean {
  if (key === 'role') return typeof value === 'string' && roles.includes(value);
  if (key === 'function') return typeof value === 'string' && functions.includes(value);
  if (key === 'gain') return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100;
  return flags.includes(key) && typeof value === 'boolean';
}

// Copy only own data properties. Never run an accessor or consult inherited role fields.
export function record(input: unknown): Record<string, unknown> | undefined {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return;
  const prototype = Object.getPrototypeOf(input);
  if (prototype && prototype !== Object.prototype && typeof Object.getOwnPropertyDescriptor(prototype, 'constructor')?.value === 'function') return;
  const result: Record<string, unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(input)) {
    const property = Object.getOwnPropertyDescriptor(input, key);
    if (typeof key !== 'string' || !property || !('value' in property)) return;
    result[key] = property.value;
  }
  return result;
}

const partScope = Symbol('part');
type DuplicateScope = string | typeof partScope;

// A string followed by a colon is a key. Consume all strings, including escaped quotes and
// braces in values. Decode each key before comparison, while both copies are still present.
function duplicateKeys(text: string) {
  const stack: { keys: Set<string>; parent: string }[] = [];
  const duplicates = new Map<DuplicateScope, Set<string> | null>();
  let key = '';
  for (const [token, string, colon] of text.matchAll(/("(?:[^"\\]|\\.)*")\s*(:)?|[{}]/g)) {
    if (token === '{') stack.push({ keys: new Set(), parent: key });
    else if (token === '}') stack.pop();
    else if (colon && stack.length) {
      key = JSON.parse(string);
      const current = stack.at(-1)!;
      if (current.keys.has(key)) {
        // A duplicate inside one staff rule must not discard its valid siblings.
        const repeatedStaff = stack.length === 2 && current.parent === 'staves';
        const staffRule = stack.length === 3 && stack[1].parent === 'staves';
        if (repeatedStaff) duplicates.set(key, null);
        else {
          const target = staffRule ? current.parent : partScope;
          if (!duplicates.has(target)) duplicates.set(target, new Set());
          duplicates.get(target)?.add(key);
        }
      }
      current.keys.add(key);
    }
  }
  return duplicates;
}

function silence(rule: Record<string, unknown>): RoleRule | undefined {
  if (rule.role === 'reference') return { role: 'reference' };
  if (rule.audible === false) return { audible: false };
  if (rule.mute === true) return { mute: true };
  if (rule.gain === 0) return { gain: 0 };
}

/** Embedded input is the XML tokenizer's decoded text. The host supplies an object. */
export function decodeRoles(input: unknown, diagnostics: Diagnostic[], partId?: string, chordTab = false): Bindings {
  const origin = partId === undefined ? 'host' : 'embedded';
  const report = (target: string, reason: string) => diagnostics.push({ origin, target, reason });
  const result: Bindings = { parts: new Map(), generated: new Map() };
  const invalid = (reason: string): Bindings => {
    report(partId ?? 'partRoles', reason);
    return { parts: new Map(), generated: new Map() };
  };
  try {
    let duplicates: ReturnType<typeof duplicateKeys> | undefined;
    if (partId !== undefined) {
      if (typeof input !== 'string') return invalid('Expected JSON text');
      const text = input;
      input = JSON.parse(text);
      // Scan complete strings only, using the original spelling before reading any parsed fields.
      duplicates = duplicateKeys(text);
      if (duplicates.get(partScope)?.has('version')) return invalid('Duplicate JSON key');
    }
    const envelope = record(input);
    if (!envelope || envelope.version !== 1) return invalid('Expected version 1');
    delete envelope.version;
    if (partId === undefined && Object.keys(envelope).some(key => key !== 'parts' && key !== 'generated')) {
      return invalid('Unknown envelope field');
    }
    const parts = partId !== undefined ? { [partId]: envelope } : record('parts' in envelope ? envelope.parts : {});
    const generated = record(partId === undefined && 'generated' in envelope ? envelope.generated : {});
    if (!parts || !generated) return invalid('Expected object maps');

    function layer(target: string, rule: Record<string, unknown> | undefined, scope: DuplicateScope, validStaves = true): RuleLayer {
      const repeated = duplicates?.get(scope);
      if (repeated !== undefined) {
        report(target, 'Duplicate JSON key');
        // Never use the parser's last value for a repeated key. An unrelated duplicate
        // (e.g. gain) must not turn an otherwise unambiguous reference into a voice.
        if (!rule || !repeated) return {};
        for (const key of repeated) delete rule[key];
        return { silence: silence(rule) };
      }
      if (!rule || !validStaves || !Object.entries(rule).every(validField)
        || (rule.role === 'reference' && conflictsWithReference(rule))) {
        report(target, 'Invalid role rule');
        return { silence: rule && silence(rule) };
      }
      return { fields: rule };
    }
    for (const [id, value] of Object.entries(parts)) {
      const part = record(value);
      const staves = part && 'staves' in part ? record(part.staves) : {};
      if (part) delete part.staves;
      const binding: PartRules = { ...layer(id, part, partScope, !!staves), staves: new Map() };
      result.parts.set(id, binding);
      if (duplicates?.get(partScope)?.has('staves')) continue;
      for (const [number, staff] of Object.entries(staves ?? {})) {
        const target = id + '/' + number;
        if (!/^[1-9]\d*$/.test(number) || !Number.isSafeInteger(Number(number))) report(target, 'Invalid staff key');
        else binding.staves.set(Number(number), layer(target, record(staff), number));
      }
    }
    for (const [key, value] of Object.entries(generated)) {
      const rule = record(value);
      const known = key === 'chords' || key === 'bass';
      const canDisplay = key === 'chords' && chordTab;
      if (known && rule?.role === 'accompaniment' && rule.function === key
        && (canDisplay || (rule.visible !== true && rule.print !== true)) && Object.entries(rule).every(validField)) {
        result.generated.set(key, rule);
      } else {
        diagnostics.push({ origin: 'generation', target: 'generated/' + key, reason: 'Invalid generated binding' });
        if (known) result.generated.set(key, null);
      }
    }
    return result;
  } catch {
    return invalid(partId === undefined ? 'Unreadable host options' : 'Invalid JSON');
  }
}
