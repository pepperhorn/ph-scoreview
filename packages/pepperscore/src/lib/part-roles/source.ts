import { sha256Hex } from '../file-state';
import type { TimedHarmonyAttribute } from '../harmony/card-key';
import type { XmlElement } from '../notation/xml-stream';
import { instrumentForName, ucfirst, type Part, type Score, type Transposition } from '../score';
import { resolveChoirNames } from '../tab/string-instruments';
import { decodeRoles, type Diagnostic, type PartRules, type Role } from './rules';

export type RoleStaff = Pick<Part, 'id' | 'name' | 'instrument' | 'gmProgram' | 'gmSoundfont'> & {
  partId: string;
  staff: number;
  rejectedReference?: boolean;
};
export type RolePart = {
  rawName: string;
  metadata: string[];
  marker?: Role;
  rules?: PartRules;
  staves: RoleStaff[];
};
export type RoleSource = {
  parts: Map<string, RolePart>;
  diagnostics: Diagnostic[];
  sourceHash?: string;
  harmonyAttributes?: Map<string, TimedHarmonyAttribute[]>;
  harmonySpellingIntervals?: Map<string, Transposition>;
};

export function musicXmlSourceHash(text: string, bomAlreadyHandled = false) {
  return 'sha256:' + sha256Hex(new TextEncoder().encode(bomAlreadyHandled ? text : text.replace(/^\uFEFF/, '')));
}

const sources = new WeakMap<object, RoleSource>();

export function registerRoles(document: object, roles?: RoleSource) {
  if (roles) sources.set(document, roles);
}

export function rolesFor(score: Score) {
  return score.document && sources.get(score.document);
}

const suffix = /(?:^|\s)\[(ACC|REF|GUIDE)\]$/i;
function labelFor(raw: string, id: string, diagnostics: Diagnostic[]): { name: string; marker?: Role; rejectedReference?: boolean } {
  const name = raw.trim();
  const match = suffix.exec(name);
  if (!match) return { name: name || id };
  const base = name.slice(0, match.index).trimEnd();
  if (suffix.test(base)) {
    diagnostics.push({ origin: 'marker', target: id, reason: 'Repeated or conflicting role markers' });
    const tokens = name.split(/\s+/);
    while (/^\[ref\]$/i.test(tokens.at(-1) ?? '')) tokens.pop();
    return { name, rejectedReference: !suffix.test(tokens.at(-1) ?? '') };
  }
  const token = match[1].toUpperCase();
  return { name: ucfirst(base) || id, marker: token === 'ACC' ? 'accompaniment' : token === 'REF' ? 'reference' : 'guide' };
}

const children = (node: XmlElement, tag: string) => node.children.filter(el => el.localName === tag);

function readDefinition(definition: XmlElement, id: string, diagnostics: Diagnostic[]) {
  const rawName = children(definition, 'part-name')[0]?.textContent ?? '';
  const metadata = children(definition, 'identification')
    .flatMap(item => children(item, 'miscellaneous'))
    .flatMap(item => children(item, 'miscellaneous-field'))
    .filter(item => item.getAttribute('name') === 'pepperscore.partRoles')
    .map(item => item.textContent);
  if (metadata.length > 1) diagnostics.push({ origin: 'embedded', target: id, reason: 'Duplicate metadata field' });
  const decoded = metadata.length && metadata.every(value => value === metadata[0])
    ? decodeRoles(metadata[0], diagnostics, id).parts.get(id) : undefined;
  return { rawName, metadata, rules: metadata.length === 1 ? decoded : undefined,
    duplicate: metadata.length > 1 ? decoded : undefined, ...labelFor(rawName, id, diagnostics) };
}

/** Record the actual staff map while the parser still has the source numbers and part elements.
 * Only surviving, unambiguous reader parts may be addressed by a rule. */
export class RoleCollector {
  private readonly definitions = new Map<string, XmlElement>();
  private readonly bodies = new Map<string, Map<number, Part>>();
  private readonly diagnostics: Diagnostic[] = [];
  private readonly invalid = new Set<string>();

  constructor(private readonly duplicates: Set<string>) {}

  definitionsFrom(list: XmlElement | undefined) {
    for (const definition of list ? children(list, 'score-part') : []) {
      const id = definition.getAttribute('id');
      if (!id) this.problem('score-part', 'Missing score-part ID');
      else {
        if (this.definitions.has(id)) this.duplicates.add(id);
        this.definitions.set(id, definition);
      }
    }
  }

  add(element: XmlElement, id: string, staffMap: Map<number, Part>) {
    if (!element.getAttribute('id')) {
      this.problem(id, 'Synthetic part ID');
      this.invalid.add(id);
    }
    if (this.bodies.has(id)) this.duplicates.add(id);
    this.bodies.set(id, staffMap);
  }

  checkStaff(id: string, element: XmlElement) {
    // The legacy parser falls back to staff 1 for non-numbers. Never bind that fallback.
    const text = element.textContent.trim();
    if (!this.invalid.has(id) && (!/^\+?\d+$/.test(text) || !Number.isSafeInteger(Number(text)) || Number(text) < 1)) {
      this.invalid.add(id);
      this.problem(id, 'Invalid staff number');
    }
  }

  private problem(target: string, reason: string) {
    this.diagnostics.push({ origin: 'source', target, reason });
  }

  finish(score: Score): RoleSource {
    const parts = new Map<string, RolePart>();
    const retained = new Set(score.parts.filter(part => !part.tabOf));
    const mapped = new Map<Part, RoleStaff>();
    for (const id of this.duplicates) this.problem(id, 'Ambiguous part ID');
    for (const id of this.definitions.keys()) if (!this.bodies.has(id)) this.problem(id, 'Missing part');
    for (const [id, body] of this.bodies) {
      if (this.duplicates.has(id) || this.invalid.has(id)) continue;
      const definition = this.definitions.get(id);
      if (!definition) { this.problem(id, 'Missing score-part'); continue; }
      const { name, duplicate, rejectedReference, ...source } = readDefinition(definition, id, this.diagnostics);
      const staves: RoleStaff[] = [];
      for (const [staff, part] of body) {
        if (!retained.has(part)) continue;
        const label = source.marker ? name : part.name;
        const instrument = source.marker && part.gmProgram === undefined && part.instrument !== 'drum-kit'
          ? instrumentForName(name) : part.instrument;
        const duplicateStaff = duplicate?.staves.get(staff);
        const duplicateRole = duplicateStaff?.fields?.role ?? duplicate?.fields?.role
          ?? duplicateStaff?.silence?.role ?? duplicate?.silence?.role;
        const target: RoleStaff = { partId: id, staff, id: part.id, name: label, instrument,
          gmProgram: part.gmProgram, gmSoundfont: part.gmSoundfont };
        if (rejectedReference || duplicateRole === 'reference') target.rejectedReference = true;
        staves.push(target);
        mapped.set(part, target);
      }
      if (staves.length) parts.set(id, { ...source, staves });
      else if (source.rules || source.marker) this.problem(id, 'No eligible reader staff');
      for (const staff of source.rules?.staves.keys() ?? []) {
        if (!staves.some(item => item.staff === staff)) this.problem(id + '/' + staff, 'Missing or mirrored staff');
      }
    }

    // Choir inference reads the whole ensemble and mutates instruments. Run it on a separate
    // view, before appending staff suffixes. The legacy path still runs on the original parts.
    const view = score.parts.map(part => ({ ...part, ...mapped.get(part) }));
    resolveChoirNames({ ...score, parts: view });
    score.parts.forEach((part, index) => {
      const target = mapped.get(part);
      if (!target) return;
      const { instrument, gmProgram, gmSoundfont } = view[index];
      if (part.instrument !== 'drum-kit') Object.assign(target, { instrument, gmProgram, gmSoundfont });
      if (target.staff !== 1 && parts.get(target.partId)?.marker) target.name += ' · ' + target.staff;
    });
    return { parts, diagnostics: this.diagnostics };
  }
}
