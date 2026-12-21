import { hasOverlap, normScope, overlap } from './scope';
import type { PitNote, Scope } from './types';

/**
 * Pit Notes are curated incrementally (after ACE, arXiv 2510.04618): a new lesson either
 * reinforces a near-duplicate note on overlapping scope (helpfulCount + 1) or is appended.
 * Existing notes are never rewritten wholesale.
 */

const STOP = new Set(['the', 'a', 'an', 'to', 'of', 'and', 'or', 'in', 'on', 'for', 'is', 'are', 'be', 'it', 'this', 'that', 'with', 'when', 'before', 'after']);

export const tokens = (s: string): Set<string> =>
  new Set(
    s
      .toLowerCase()
      .replace(/[^a-z0-9/_.:-]+/g, ' ')
      .split(' ')
      .filter((t) => t.length > 1 && !STOP.has(t)),
  );

export const similarity = (a: string, b: string): number => {
  const ta = tokens(a);
  const tb = tokens(b);
  if (!ta.size || !tb.size) return 0;
  let shared = 0;
  for (const t of ta) if (tb.has(t)) shared++;
  return shared / (ta.size + tb.size - shared);
};

export const SIMILARITY_THRESHOLD = 0.6;

const isEmptyScope = (s: Scope): boolean => !s.components.length && !s.paths.length && !s.contracts.length;

const sameArea = (a: Scope, b: Scope): boolean => hasOverlap(overlap(a, b)) || (isEmptyScope(a) && isEmptyScope(b));

export interface CurateInput {
  notes: PitNote[]; // existing notes for the project
  lessons: string[];
  scope: Scope;
  projectKey: string;
  intentId: string;
  now: string;
  newId: () => string;
}

/** Returns only the notes that changed or were created. */
export const curate = (input: CurateInput): PitNote[] => {
  const touched = new Map<string, PitNote>();
  const pool = [...input.notes];
  for (const raw of input.lessons) {
    const lesson = raw.trim().replace(/\s+/g, ' ').slice(0, 500);
    if (!lesson) continue;
    const match = pool
      .filter((n) => sameArea(n.scope, input.scope))
      .map((n) => ({ n, s: similarity(n.lesson, lesson) }))
      .filter((x) => x.s >= SIMILARITY_THRESHOLD)
      .sort((x, y) => y.s - x.s)[0]?.n;
    if (match) {
      if (match.sourceIntentIds.includes(input.intentId)) continue; // idempotent per intent
      const updated: PitNote = {
        ...match,
        helpfulCount: match.helpfulCount + 1,
        sourceIntentIds: [...match.sourceIntentIds, input.intentId],
        updatedAt: input.now,
      };
      pool[pool.indexOf(match)] = updated;
      touched.set(updated.id, updated);
    } else {
      const created: PitNote = {
        id: input.newId(),
        projectKey: input.projectKey,
        scope: normScope({ ...input.scope, issueKeys: [] }),
        lesson,
        sourceIntentIds: [input.intentId],
        helpfulCount: 1,
        createdAt: input.now,
        updatedAt: input.now,
      };
      pool.push(created);
      touched.set(created.id, created);
    }
  }
  return [...touched.values()];
};

/** Top notes for a scope: overlapping notes first by overlap size, then helpfulness, then recency. */
export const relevantNotes = (notes: PitNote[], scope: Scope, limit = 5): PitNote[] =>
  notes
    .map((n) => {
      const o = overlap(scope, n.scope);
      return { n, score: o.components.length + o.paths.length + o.contracts.length };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || b.n.helpfulCount - a.n.helpfulCount || b.n.updatedAt.localeCompare(a.n.updatedAt))
    .slice(0, limit)
    .map((x) => x.n);
