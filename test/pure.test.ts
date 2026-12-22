import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { curate, relevantNotes, similarity, tokens } from '../src/domain/pitnotes';
import { provenanceComment } from '../src/domain/provenance';
import { normScope } from '../src/domain/scope';
import type { Debrief, PitNote } from '../src/domain/types';
import { ISSUE_KEY, list, parseList } from '../src/util/input';
import { intent, NOW } from './fixtures';

const note = (over: Partial<PitNote> = {}): PitNote => ({
  id: 'n1',
  projectKey: 'RACE',
  scope: normScope({ components: ['auth'] }),
  lesson: 'Run the token rotation integration tests before merging auth changes',
  sourceIntentIds: ['i-0'],
  helpfulCount: 1,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  ...over,
});

describe('pit notes', () => {
  let n = 0;
  const base = { projectKey: 'RACE', intentId: 'i-1', now: NOW, newId: () => `new-${++n}` };

  it('tokenises without stop words and scores Jaccard similarity', () => {
    expect([...tokens('Run THE tests, before merge!')]).toEqual(['run', 'tests', 'merge']);
    expect(similarity('', 'x y')).toBe(0);
    expect(similarity('alpha beta', 'alpha beta')).toBe(1);
  });

  it('reinforces a near-duplicate lesson on overlapping scope', () => {
    const out = curate({ ...base, notes: [note()], lessons: ['Run token rotation integration tests before merging auth changes!'], scope: normScope({ components: ['auth'] }) });
    expect(out).toEqual([{ ...note(), helpfulCount: 2, sourceIntentIds: ['i-0', 'i-1'], updatedAt: NOW }]);
  });

  it('is idempotent for the same intent', () => {
    const out = curate({ ...base, intentId: 'i-0', notes: [note()], lessons: [note().lesson], scope: normScope({ components: ['auth'] }) });
    expect(out).toEqual([]);
  });

  it('appends new lessons, skips blanks, and dedupes within one debrief', () => {
    const out = curate({
      ...base,
      notes: [note()],
      lessons: ['  ', 'Gateway owns refresh tokens; never mint them in auth', 'Gateway owns refresh tokens, never mint them in auth.'],
      scope: normScope({ components: ['billing'], issueKeys: ['RACE-1'] }),
    });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ lesson: 'Gateway owns refresh tokens; never mint them in auth', helpfulCount: 1, scope: { components: ['billing'], issueKeys: [] } });
  });

  it('merges unscoped lessons only with unscoped notes', () => {
    const unscoped = note({ id: 'n2', scope: normScope({}) });
    const out = curate({ ...base, notes: [unscoped], lessons: [unscoped.lesson], scope: normScope({}) });
    expect(out[0]?.id).toBe('n2');
  });

  it('ranks relevant notes by overlap, helpfulness, then recency', () => {
    const notes = [
      note({ id: 'a', helpfulCount: 1 }),
      note({ id: 'b', helpfulCount: 5 }),
      note({ id: 'c', scope: normScope({ components: ['auth'], paths: ['src/auth/**'] }) }),
      note({ id: 'd', helpfulCount: 5, updatedAt: '2026-12-02T00:00:00.000Z' }),
      note({ id: 'e', scope: normScope({ components: ['billing'] }) }),
    ];
    const ids = relevantNotes(notes, normScope({ components: ['auth'], paths: ['src/auth/x.ts'] })).map((x) => x.id);
    expect(ids).toEqual(['c', 'd', 'b', 'a']);
    expect(relevantNotes(notes, normScope({ components: ['auth'] }), 2)).toHaveLength(2);
  });
});

describe('provenance comment', () => {
  const debrief: Debrief = {
    intentId: 'i-candidate',
    summary: 'Moved refresh to gateway',
    decisionsUsed: ['1001', 'https://x.atlassian.net/wiki/p/2'],
    links: ['https://github.com/acme/api/pull/42', 'commit abc123'],
    lessons: ['Gateway owns refresh tokens'],
    outcome: 'SHIPPED',
    createdAt: NOW,
  };

  it('renders a success panel with flag history, decisions, links and lessons', () => {
    const doc = provenanceComment({ ...intent(), flagHistory: [{ at: NOW, flag: 'RED' }, { at: NOW, flag: 'GREEN' }] }, debrief, { '1001': 'Refresh tokens move to the gateway' });
    const json = JSON.stringify(doc);
    expect(doc.content[0]).toMatchObject({ type: 'panel', attrs: { panelType: 'success' } });
    expect(json).toContain('SHIPPED by claude-code on behalf of Ada');
    expect(json).toContain('🔴 RED → 🟢 GREEN');
    expect(json).toContain('Refresh tokens move to the gateway (1001)');
    expect(json).toContain('"href":"https://github.com/acme/api/pull/42"');
    expect(json).toContain('"text":"commit abc123"}');
  });

  it('handles humans, no history and empty sections', () => {
    const human = intent({ actor: { kind: 'human', accountId: 'a' }, flagHistory: [] });
    const doc = provenanceComment(human, { ...debrief, outcome: 'ABANDONED', decisionsUsed: [], links: [], lessons: [] });
    const json = JSON.stringify(doc);
    expect(json).toContain('ABANDONED by Teammate');
    expect(json).toContain('🟢 GREEN');
    expect(json).not.toContain('Links:');
    const agent = intent({ actor: { kind: 'agent', accountId: 'a' } });
    expect(JSON.stringify(provenanceComment(agent, { ...debrief, outcome: 'PARTIAL' }))).toContain('PARTIAL by Agent"');
  });
});

describe('input parsing', () => {
  it.each([
    [undefined, []],
    ['', []],
    [['a', ' b ', ''], ['a', 'b']],
    ['["x", "y"]', ['x', 'y']],
    ['[not json, z', ['[not json', 'z']],
    ['src/a/**, "src/b/**"\napi:/v1', ['src/a/**', 'src/b/**', 'api:/v1']],
    [42, ['42']],
  ])('parseList(%j)', (input, expected) => {
    expect(parseList(input)).toEqual(expected);
  });

  it('list() validates size and defaults to empty', () => {
    const s = z.object({ xs: list(2) });
    expect(s.parse({})).toEqual({ xs: [] });
    expect(s.parse({ xs: 'a,b' })).toEqual({ xs: ['a', 'b'] });
    expect(s.safeParse({ xs: 'a,b,c' }).success).toBe(false);
  });

  it('ISSUE_KEY normalises and validates', () => {
    expect(ISSUE_KEY.parse(' race-12 ')).toBe('RACE-12');
    expect(ISSUE_KEY.safeParse('nope').success).toBe(false);
  });
});

describe('flags input', () => {
  it('leaves omitted fields undefined so re-evaluate keeps them', async () => {
    const { FlagsInput } = await import('../src/service');
    expect(FlagsInput.parse({ intentId: 'x' })).toEqual({ intentId: 'x' });
    expect(FlagsInput.parse({ intentId: 'x', paths: 'a/**' }).paths).toEqual(['a/**']);
  });
});

describe('permission redaction', () => {
  const finding = {
    severity: 'BLUE' as const,
    rule: 'CONTRACT_YIELD' as const,
    message: 'cursor is changing contract api:/v1/tokens with higher priority.',
    requiredAction: 'Wait for RACE-9 to land.',
    evidence: [{ kind: 'intent' as const, id: 'i-2', title: 'cursor on RACE-9', url: 'https://x/browse/RACE-9', detail: 'secret plan', source: 'pitwall' as const }],
  };

  it('hides evidence and issue keys for issues the viewer cannot see', async () => {
    const { redactEvidence } = await import('../src/service');
    const [hidden] = redactEvidence([finding], new Set(), 'https://x');
    expect(JSON.stringify(hidden)).not.toMatch(/RACE-9|secret plan/);
    expect(hidden?.evidence[0]?.id).toBe('restricted');
    expect(redactEvidence([finding], new Set(['RACE-9']), 'https://x')).toEqual([finding]);
  });

  it('does not mangle a visible key that starts with a hidden one', async () => {
    const { redactEvidence } = await import('../src/service');
    const [f] = redactEvidence([{ ...finding, message: 'RACE-9 blocks RACE-90.' }], new Set(['RACE-90']), 'https://x');
    expect(f?.message).toBe('a restricted issue blocks RACE-90.');
  });

  it('also covers human work-in-progress evidence, and collects keys for the visibility check', async () => {
    const { redactEvidence, evidenceKeys } = await import('../src/service');
    const wipFinding = { ...finding, rule: 'HUMAN_WIP_OVERLAP' as const, message: 'Bob has RACE-3 in progress in auth.', evidence: [{ kind: 'issue' as const, id: 'RACE-3', title: 'RACE-3: Rate limit', url: 'https://x/browse/RACE-3', detail: 'In progress', source: 'jira' as const }] };
    expect(evidenceKeys([finding, wipFinding])).toEqual(['RACE-9', 'RACE-3']);
    expect(JSON.stringify(redactEvidence([wipFinding], new Set(['RACE-9']), 'https://x'))).not.toMatch(/RACE-3|Rate limit/);
  });
});
