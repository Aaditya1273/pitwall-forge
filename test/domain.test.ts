import { describe, expect, it } from 'vitest';
import { evaluate, isLive, referencesDecision, type RuleInput } from '../src/domain/rules';
import { describeOverlap, globsOverlap, hasOverlap, normPath, normScope, overlap } from '../src/domain/scope';
import { maxSeverity, rank } from '../src/domain/severity';
import { decision, intent, NOW, SITE, wip } from './fixtures';

const run = (over: Partial<RuleInput> = {}) =>
  evaluate({ intent: intent(), activeIntents: [], humanWip: [], decisions: [], siteUrl: SITE, now: NOW, contextPartial: false, ...over });

describe('severity', () => {
  it('orders GREEN < YELLOW < BLUE < RED', () => {
    expect(rank('GREEN')).toBeLessThan(rank('YELLOW'));
    expect(rank('YELLOW')).toBeLessThan(rank('BLUE'));
    expect(rank('BLUE')).toBeLessThan(rank('RED'));
  });
  it('merges to the highest severity, GREEN when empty', () => {
    expect(maxSeverity([])).toBe('GREEN');
    expect(maxSeverity(['YELLOW', 'GREEN'])).toBe('YELLOW');
    expect(maxSeverity(['YELLOW', 'RED', 'BLUE'])).toBe('RED');
    expect(maxSeverity(['BLUE', 'YELLOW'])).toBe('BLUE');
  });
});

describe('scope', () => {
  it('normalises case, slashes, duplicates and blanks', () => {
    expect(normScope({ components: [' Auth', 'auth', ''], paths: ['./src\\auth/**', '/src/auth/**'], issueKeys: ['race-1'] })).toEqual({
      components: ['auth'],
      paths: ['src/auth/**'],
      contracts: [],
      issueKeys: ['RACE-1'],
    });
    expect(normPath('  ./a/b ')).toBe('a/b');
  });

  it.each([
    ['src/auth/**', 'src/auth/token.ts', true],
    ['src/auth/token.ts', 'src/auth/**', true],
    ['src/**', 'src/auth/*.ts', true],
    ['src/auth/*.ts', 'src/**', true],
    ['src/a/*.ts', 'src/b/*.ts', false],
    ['src/auth/**', 'src/authz/**', false],
    ['src/*.ts', 'src/*.js', true], // same base dir: conservative
    ['*.md', 'src/x.ts', false],
    ['**/*.ts', 'lib/deep/x.ts', true],
    ['docs/readme.md', 'docs/readme.md', true],
    ['docs/a.md', 'docs/b.md', false],
  ])('globsOverlap(%s, %s) = %s', (a, b, expected) => {
    expect(globsOverlap(a, b)).toBe(expected);
  });

  it('reports overlap per dimension', () => {
    const o = overlap(
      normScope({ components: ['Auth'], paths: ['src/auth/**'], contracts: ['api:/v1/tokens'] }),
      normScope({ components: ['auth', 'billing'], paths: ['src/auth/token.ts'], contracts: ['api:/v1/tokens', 'api:/x'] }),
    );
    expect(o).toEqual({ components: ['auth'], paths: [['src/auth/**', 'src/auth/token.ts']], contracts: ['api:/v1/tokens'] });
    expect(hasOverlap(o)).toBe(true);
    expect(describeOverlap(o)).toBe('components auth; paths src/auth/** ↔ src/auth/token.ts; contracts api:/v1/tokens');
    expect(describeOverlap(overlap(normScope({ paths: ['a/**'] }), normScope({ paths: ['a/**'] })))).toBe('paths a/**');
  });

  it('empty scopes never overlap', () => {
    expect(hasOverlap(overlap(normScope({}), normScope({ components: ['auth'] })))).toBe(false);
  });
});

describe('flag engine', () => {
  it('is GREEN with no findings when nothing conflicts', () => {
    const r = run({ intent: intent({ scope: { components: ['billing'] } }), decisions: [decision()] });
    expect(r).toEqual({ overall: 'GREEN', findings: [], contextPartial: false, generatedAt: NOW });
  });

  it('passes contextPartial through', () => {
    expect(run({ contextPartial: true }).contextPartial).toBe(true);
  });

  describe('DECISION_SCOPE_UNACKED', () => {
    it('is RED when scope hits an active, unacknowledged decision', () => {
      const r = run({ intent: intent({ scope: { components: ['AUTH'] } }), decisions: [decision()] });
      expect(r.overall).toBe('RED');
      expect(r.findings[0]?.rule).toBe('DECISION_SCOPE_UNACKED');
      expect(r.findings[0]?.evidence[0]?.url).toContain('/pages/1001');
      expect(r.findings[0]?.requiredAction).toContain('Grace');
    });
    it('clears once acknowledged', () => {
      const r = run({ intent: intent({ scope: { components: ['auth'] }, acknowledgedDecisionIds: ['1001'] }), decisions: [decision()] });
      expect(r.overall).toBe('GREEN');
    });
    it('ignores superseded decisions', () => {
      const r = run({ intent: intent({ scope: { components: ['auth'] } }), decisions: [decision({ status: 'SUPERSEDED' })] });
      expect(r.overall).toBe('GREEN');
    });
    it('matches on paths and contracts too', () => {
      const d = decision({ appliesTo: { paths: ['services/gateway/**'], contracts: ['api:/v1/tokens'] } });
      expect(run({ intent: intent({ scope: { paths: ['services/gateway/refresh.ts'] } }), decisions: [d] }).overall).toBe('RED');
      expect(run({ intent: intent({ scope: { contracts: ['api:/v1/tokens'] } }), decisions: [d] }).overall).toBe('RED');
    });
    it('names generic owners when none are recorded', () => {
      const r = run({ intent: intent({ scope: { components: ['auth'] } }), decisions: [decision({ owners: [] })] });
      expect(r.findings[0]?.requiredAction).toContain('the decision owners');
    });
  });

  describe('ASSUMPTION_SUPERSEDED', () => {
    const old = decision({ id: '2002', title: 'Auth service owns refresh tokens', status: 'SUPERSEDED', appliesTo: { components: ['auth'] } });
    it('is RED when an assumption cites a superseded decision by title', () => {
      const r = run({ intent: intent({ assumptions: ['Per "Auth service owns refresh tokens", tokens live in auth'] }), decisions: [old] });
      expect(r.findings.map((f) => f.rule)).toEqual(['ASSUMPTION_SUPERSEDED']);
      expect(r.overall).toBe('RED');
    });
    it('is RED when the cited decision changed after the last check-in (re-evaluation)', () => {
      const d = decision({ updatedAt: '2026-12-21T11:00:00.000Z' });
      const i = intent({ assumptions: ['see decision 1001'], acknowledgedDecisionIds: ['1001'], lastCheckedAt: '2026-12-21T10:00:00.000Z' });
      const r = run({ intent: i, decisions: [d] });
      expect(r.findings[0]?.rule).toBe('ASSUMPTION_SUPERSEDED');
      expect(r.findings[0]?.message).toContain('changed after');
    });
    it('does not flag a fresh check-in for a recently edited active decision', () => {
      const d = decision({ updatedAt: '2026-12-21T11:59:00.000Z' });
      const r = run({ intent: intent({ assumptions: ['see decision 1001'] }), decisions: [d] });
      expect(r.overall).toBe('GREEN');
    });
    it('ignores assumptions that do not reference the decision', () => {
      const r = run({ intent: intent({ assumptions: ['tokens are JWTs'] }), decisions: [old] });
      expect(r.overall).toBe('GREEN');
    });
  });

  describe('referencesDecision', () => {
    const d = decision();
    it('matches by url, id and long titles, not by short titles or id substrings', () => {
      expect(referencesDecision(`see ${d.url}`, d)).toBe(true);
      expect(referencesDecision('decision 1001 says', d)).toBe(true);
      expect(referencesDecision('ticket 10010', d)).toBe(false);
      expect(referencesDecision('REFRESH TOKENS MOVE TO THE GATEWAY', d)).toBe(true);
      expect(referencesDecision('use auth', decision({ title: 'Auth', id: 'x9' }))).toBe(false);
    });
  });

  describe('intent overlap rules', () => {
    const other = intent({
      id: 'i-other',
      issueKey: 'RACE-2',
      actor: { kind: 'agent', agentName: 'cursor', accountId: 'acc-bob' },
      scope: { paths: ['src/auth/**'] },
      createdAt: '2026-12-21T11:00:00.000Z',
    });

    it('ACTIVE_INTENT_OVERLAP is YELLOW for intersecting live intents', () => {
      const r = run({ intent: intent({ scope: { paths: ['src/auth/token.ts'] } }), activeIntents: [other] });
      expect(r.overall).toBe('YELLOW');
      expect(r.findings[0]?.rule).toBe('ACTIVE_INTENT_OVERLAP');
      expect(r.findings[0]?.message).toContain('cursor');
      expect(r.findings[0]?.evidence[0]?.url).toBe(`${SITE}/browse/RACE-2`);
    });
    it('ignores self, finished and expired intents', () => {
      const me = intent({ scope: { paths: ['src/auth/**'] } });
      const r = run({
        intent: me,
        activeIntents: [me, { ...other, status: 'DONE' }, { ...other, id: 'i-exp', leaseExpiresAt: '2026-12-21T11:59:59.000Z' }],
      });
      expect(r.overall).toBe('GREEN');
      expect(isLive({ ...other, status: 'RELEASED' }, NOW)).toBe(false);
    });
    it('SAME_ISSUE_PARALLEL is YELLOW for another intent on the same issue', () => {
      const r = run({ activeIntents: [{ ...other, issueKey: 'RACE-1', scope: normScope({}) }] });
      expect(r.findings.map((f) => f.rule)).toEqual(['SAME_ISSUE_PARALLEL']);
      expect(r.findings[0]?.message).toContain('cursor is already checked in');
    });
    it('does not double-report scope overlap on the same issue', () => {
      const r = run({ intent: intent({ scope: { paths: ['src/auth/**'] } }), activeIntents: [{ ...other, issueKey: 'RACE-1' }] });
      expect(r.findings.map((f) => f.rule)).toEqual(['SAME_ISSUE_PARALLEL']);
    });
    it('CONTRACT_YIELD is BLUE when a higher-priority intent shares a contract', () => {
      const r = run({
        intent: intent({ scope: { contracts: ['api:/v1/tokens'] }, priority: 3 }),
        activeIntents: [{ ...other, scope: normScope({ contracts: ['api:/v1/tokens'] }), priority: 1, createdAt: '2026-12-21T11:59:00.000Z' }],
      });
      expect(r.overall).toBe('BLUE');
      expect(r.findings.map((f) => f.rule)).toEqual(['CONTRACT_YIELD']);
    });
    it('CONTRACT_YIELD breaks priority ties by earlier check-in', () => {
      const r = run({
        intent: intent({ scope: { contracts: ['api:/v1/tokens'] } }),
        activeIntents: [{ ...other, scope: normScope({ contracts: ['api:/v1/tokens'] }) }],
      });
      expect(r.overall).toBe('BLUE');
    });
    it('is YELLOW (not BLUE) for the intent that outranks the other', () => {
      const r = run({
        intent: intent({ scope: { contracts: ['api:/v1/tokens'] }, priority: 1 }),
        activeIntents: [{ ...other, scope: normScope({ contracts: ['api:/v1/tokens'] }), priority: 3 }],
      });
      expect(r.findings.map((f) => f.rule)).toEqual(['ACTIVE_INTENT_OVERLAP']);
    });
    it('labels human check-ins and agents without names', () => {
      const human = { ...other, actor: { kind: 'human' as const, accountId: 'acc-bob', displayName: 'Bob' } };
      expect(run({ intent: intent({ scope: { paths: ['src/auth/x.ts'] } }), activeIntents: [human] }).findings[0]?.message).toContain('Bob');
      const anon = { ...other, actor: { kind: 'human' as const, accountId: 'acc-bob' } };
      expect(run({ intent: intent({ scope: { paths: ['src/auth/x.ts'] } }), activeIntents: [anon] }).findings[0]?.message).toContain('a teammate');
      const bare = { ...other, actor: { kind: 'agent' as const, accountId: 'acc-bob' } };
      expect(run({ intent: intent({ scope: { paths: ['src/auth/x.ts'] } }), activeIntents: [bare] }).findings[0]?.message).toContain('agent');
    });
  });

  describe('HUMAN_WIP_OVERLAP', () => {
    it('is YELLOW when someone else has an in-progress issue in the same component', () => {
      const r = run({ intent: intent({ scope: { components: ['auth'] } }), humanWip: [wip()] });
      expect(r.overall).toBe('YELLOW');
      expect(r.findings[0]?.message).toBe('Bob has RACE-9 in progress in auth.');
    });
    it('ignores own work, the same issue, and other components', () => {
      const i = intent({ scope: { components: ['auth'] } });
      expect(run({ intent: i, humanWip: [wip({ assigneeAccountId: 'acc-me' })] }).overall).toBe('GREEN');
      expect(run({ intent: i, humanWip: [wip({ issueKey: 'RACE-1' })] }).overall).toBe('GREEN');
      expect(run({ intent: i, humanWip: [wip({ components: ['billing'] })] }).overall).toBe('GREEN');
    });
    it('handles unassigned issues', () => {
      const r = run({ intent: intent({ scope: { components: ['auth'] } }), humanWip: [wip({ assigneeAccountId: null, assigneeName: null })] });
      expect(r.findings[0]?.message).toContain('someone');
    });
  });

  it('sorts findings by severity and every finding carries evidence with a URL', () => {
    const r = run({
      intent: intent({ scope: { components: ['auth'], paths: ['src/auth/**'] } }),
      decisions: [decision()],
      humanWip: [wip()],
      activeIntents: [intent({ id: 'i-x', issueKey: 'RACE-5', scope: { paths: ['src/auth/a.ts'] } })],
    });
    expect(r.findings.map((f) => f.severity)).toEqual(['RED', 'YELLOW', 'YELLOW']);
    for (const f of r.findings) {
      expect(f.evidence.length).toBeGreaterThan(0);
      for (const e of f.evidence) expect(e.url).toMatch(/^https:\/\//);
    }
  });
});
