import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { cancelImports, importMusicXmlText } from '../import';
import type { Score } from '../score';
import type { PartChange, PartEdit, PepperScorePartRoles } from './contract';
import { labelledScore, readerRoles } from './reader';
import { editSession, type Session } from './resolve';
import { registerRoles, rolesFor } from './source';

export function useReaderRoles(file: Score, revision: number, options: PepperScorePartRoles | false | undefined,
  picked: ReadonlySet<string>, hidden: string[], volumes: Record<string, number>, channel: React.RefObject<number>,
  onChange?: (change: PartChange) => void) {
  const [session, setSession] = useState<Session>();
  const [collected, setCollected] = useState<number>();
  const document = file.document;
  const pending = !!options && !!document && (document.format === 'musicxml' || document.format === 'mxl')
    && !rolesFor(file) && collected !== revision;

  // Opting in after import must keep unsaved choices, the document identity and the reader's import channel.
  useEffect(() => {
    if (!pending) return;
    if (document.originalText === undefined) { setCollected(revision); return; }
    let cancelled = false;
    const id = -channel.current;
    const job = importMusicXmlText(document.originalText, 'MusicXML', id, true, !!document.filename);
    void job.score.then(score => {
      if (!cancelled) registerRoles(document, rolesFor(score));
    }, () => { /* The resolver reports a missing mapping and leaves the legacy reader usable. */ }).then(() => {
      if (!cancelled) setCollected(revision);
    });
    return () => { cancelled = true; cancelImports(id); };
  }, [pending, document, revision, channel]);

  const enabled = !!options && !pending;
  const score = useMemo(() => enabled ? labelledScore(file, picked) : file, [file, picked, enabled]);
  const roles = useMemo(() => options && !pending ? readerRoles(score, options, session, hidden, volumes) : undefined,
    [score, options, pending, session, hidden, volumes]);
  const scope = roles?.session?.scope;
  useLayoutEffect(() => { setSession(undefined); }, [scope, document]);

  function edit(id: string, request: PartEdit) {
    const track = roles?.tracks.get(id);
    if (!roles?.session || !track?.key) return;
    const { key, controlled } = track;
    const patch = { ...request };
    if (patch.gain !== undefined) patch.gain = Math.min(100, Math.max(0, patch.gain));
    onChange?.({ key, id, edit: { ...patch } });
    for (const field of controlled) delete patch[field];
    if (Object.keys(patch).length) {
      const initial = roles.session;
      setSession(previous => editSession(previous ?? initial, key, patch));
    }
  }
  return { score, roles, edit, pending };
}

/** Hosts often recreate option objects in the render caused by a callback. Compare resolved data only. */
export function useRoleSnapshot<T>(value: T | undefined, callback?: (value: T | null) => void) {
  const last = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!callback) { last.current = undefined; return; }
    const key = JSON.stringify(value);
    if (last.current === key) return;
    last.current = key;
    callback(value ?? null);
  }, [value, callback]);
}
