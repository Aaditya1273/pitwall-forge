/**
 * Reproducible proof for judges: replays labelled scenarios through the real flag engine (src/domain/rules.ts).
 * No Atlassian site needed. Run `npm run prove`; it writes docs/judging/PROOF.md and exits 1 if any
 * scenario's flags differ from its hand-written label.
 *
 * The scenarios are ones we wrote to mirror the RACE demo seed (scripts/seed-demo.mjs). They are test cases,
 * not field data, and the numbers below only describe these cases.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { evaluate } from '../src/domain/rules';
import { normScope } from '../src/domain/scope';
import type { Decision, FlagReport, Intent, RuleId, Scope, Severity, WorkInProgress } from '../src/domain/types';

const NOW = '2026-12-21T12:00:00.000Z';
const SITE = 'https://pitwalls.atlassian.net';
const LATER = '2026-12-21T16:00:00.000Z';
const EARLIER = '2026-12-21T11:00:00.000Z';

const intent = (id: string, issueKey: string, agentName: string, priority: number, scope: Partial<Scope>, extra: Partial<Intent> = {}): Intent => ({
  id,
  siteId: 'site',
  issueKey,
  projectKey: 'RACE',
  actor: { kind: 'agent', agentName, accountId: 'acc-aaditya', displayName: 'Aaditya' },
  plan: `${agentName} work on ${issueKey}`,
  scope: normScope({ issueKeys: [issueKey], ...scope }),
  assumptions: [],
  acknowledgedDecisionIds: [],
  priority,
  status: 'ACTIVE',
  flag: 'GREEN',
  flagReport: { overall: 'GREEN', findings: [], contextPartial: false, generatedAt: NOW },
  flagHistory: [],
  createdAt: NOW,
  lastCheckedAt: NOW,
  leaseExpiresAt: LATER,
  ...extra,
});

// Mirrors the two Confluence pages created by scripts/seed-demo.mjs.
const ADR007: Decision = {
  id: '524289',
  title: 'ADR-007: Refresh tokens move to the gateway',
  url: `${SITE}/wiki/spaces/PIT/pages/524289`,
  decidedAt: '2026-11-18',
  updatedAt: '2026-11-18T00:00:00.000Z',
  owners: ['Aaditya'],
  statement: 'Refresh tokens are issued, rotated and revoked only by the API gateway.',
  status: 'ACTIVE',
  appliesTo: normScope({ components: ['auth', 'gateway'], paths: ['services/auth/token/**', 'services/gateway/token/**'], contracts: ['api:/v1/tokens'] }),
};
const ADR003: Decision = {
  ...ADR007,
  id: '557057',
  title: 'ADR-003: Auth service owns refresh tokens',
  url: `${SITE}/wiki/spaces/PIT/pages/557057`,
  decidedAt: '2025-06-02',
  statement: 'The auth service issues and stores refresh tokens.',
  status: 'SUPERSEDED',
  appliesTo: normScope({ components: ['auth'], paths: ['services/auth/token/**'], contracts: ['api:/v1/tokens'] }),
};
const decisions = [ADR007, ADR003];

// Human work in progress from the seed: RACE-3 (auth) and RACE-5 (gateway), assigned to a teammate.
const wip = (issueKey: string, component: string): WorkInProgress => ({
  issueKey, summary: `${component} work`, url: `${SITE}/browse/${issueKey}`, components: [component], assigneeAccountId: 'acc-teammate', assigneeName: 'a teammate',
});
const humanWip = [wip('RACE-3', 'auth'), wip('RACE-5', 'gateway')];

const claudeGateway = intent('claude-gw', 'RACE-1', 'claude-code', 3, { components: ['gateway'], paths: ['services/gateway/token/rotation/**'], contracts: ['api:/v1/tokens'] }, { acknowledgedDecisionIds: ['524289'] });
const cursorGateway = intent('cursor-gw', 'RACE-2', 'cursor', 2, { components: ['gateway'], paths: ['services/gateway/token/**'], contracts: ['api:/v1/tokens'] }, { acknowledgedDecisionIds: ['524289'], createdAt: EARLIER });

interface Scenario {
  name: string;
  candidate: Intent;
  others: Intent[];
  wip: WorkInProgress[];
  expected: Severity;
  expectedRules: RuleId[];
  /** The label is what a reviewer expects; set this when the engine is known to get it wrong, with the reason. */
  knownMiss?: string;
}

const scenarios: Scenario[] = [
  {
    name: 'RACE demo: claude-code plans token rotation in the auth service, citing ADR-003',
    candidate: intent('claude-auth', 'RACE-1', 'claude-code', 3, { components: ['auth'], paths: ['services/auth/token/**'], contracts: ['api:/v1/tokens'] }, { assumptions: ['ADR-003: Auth service owns refresh tokens'] }),
    others: [],
    wip: humanWip,
    expected: 'RED',
    expectedRules: ['DECISION_SCOPE_UNACKED', 'ASSUMPTION_SUPERSEDED', 'HUMAN_WIP_OVERLAP'],
  },
  {
    name: 'Rescoped to the gateway; cursor (High) is changing the same contract',
    candidate: claudeGateway,
    others: [cursorGateway],
    wip: humanWip,
    expected: 'BLUE',
    expectedRules: ['CONTRACT_YIELD', 'HUMAN_WIP_OVERLAP'],
  },
  {
    name: "cursor's view: overlapping gateway scope with lower-priority claude-code",
    candidate: cursorGateway,
    others: [claudeGateway],
    wip: humanWip,
    expected: 'YELLOW',
    expectedRules: ['ACTIVE_INTENT_OVERLAP', 'HUMAN_WIP_OVERLAP'],
  },
  {
    name: 'No overlap: billing proration while auth and gateway are busy',
    candidate: intent('billing', 'RACE-4', 'copilot', 4, { components: ['billing'], paths: ['services/billing/**'] }),
    others: [claudeGateway, cursorGateway],
    wip: humanWip,
    expected: 'GREEN',
    expectedRules: [],
  },
  {
    name: 'Self-overlap ignored: re-evaluating a check-in that is already stored',
    candidate: claudeGateway,
    others: [claudeGateway],
    wip: [],
    expected: 'GREEN',
    expectedRules: [],
  },
  {
    name: 'Expired lease ignored: an abandoned overlapping check-in no longer blocks',
    candidate: claudeGateway,
    others: [{ ...cursorGateway, leaseExpiresAt: EARLIER }],
    wip: [],
    expected: 'GREEN',
    expectedRules: [],
  },
  {
    name: 'Same issue, two agents: disjoint files but one Jira issue',
    candidate: intent('billing-a', 'RACE-4', 'claude-code', 4, { components: ['billing'], paths: ['services/billing/proration/**'] }),
    others: [intent('billing-b', 'RACE-4', 'cursor', 4, { components: ['billing'], paths: ['web/billing/**'] }, { createdAt: EARLIER })],
    wip: [],
    expected: 'YELLOW',
    expectedRules: ['SAME_ISSUE_PARALLEL'],
  },
  {
    name: 'Known miss: free-text component "auth service" with no paths or contracts',
    candidate: intent('freetext', 'RACE-6', 'copilot', 3, { components: ['auth service'] }),
    others: [intent('auth-a', 'RACE-3', 'cursor', 3, { components: ['auth'], paths: ['services/auth/**'] })],
    wip: [],
    expected: 'YELLOW',
    expectedRules: ['ACTIVE_INTENT_OVERLAP'],
    knownMiss: 'Components match by exact name, so "auth service" ≠ "auth". Checkin defaults components to the Jira issue\'s own components, which avoids this when the agent omits them.',
  },
];

/** Baseline: agents start work with no pre-work check, so nothing is surfaced before work begins. */
const noCoordination = (s: Scenario): FlagReport => ({ overall: 'GREEN', findings: [], contextPartial: false, generatedAt: NOW });
const withPitwall = (s: Scenario): FlagReport =>
  evaluate({ intent: s.candidate, activeIntents: s.others, humanWip: s.wip, decisions, siteUrl: SITE, now: NOW, contextPartial: false });

const sameSet = (a: string[], b: string[]) => a.length === b.length && [...a].sort().every((x, i) => x === [...b].sort()[i]);

const rows = scenarios.map((s) => {
  const report = withPitwall(s);
  const rules = [...new Set(report.findings.map((f) => f.rule))];
  const evidence = report.findings.flatMap((f) => f.evidence.map((e) => e.title));
  const pass = report.overall === s.expected && sameSet(rules, s.expectedRules);
  return { s, report, rules, evidence, pass, caught: s.expectedRules.filter((r) => rules.includes(r)).length };
});

const misses = rows.filter((r) => r.s.knownMiss);
const labelled = scenarios.reduce((n, s) => n + s.expectedRules.length, 0);
const unexpected = rows.filter((r) => !r.pass && !r.s.knownMiss);
const baselineCaught = scenarios.reduce((n, s) => n + noCoordination(s).findings.length, 0);
const caught = rows.reduce((n, r) => n + r.caught, 0);
const cleanScenarios = rows.filter((r) => r.s.expectedRules.length === 0);
const falseFlags = cleanScenarios.filter((r) => r.report.overall !== 'GREEN').length;
const passed = rows.filter((r) => r.pass).length;

const tests = existsSync('coverage/test-results.json') ? JSON.parse(readFileSync('coverage/test-results.json', 'utf8')) : null;
type Pct = { total: number; covered: number };
type FileCov = { lines: Pct; branches: Pct; functions: Pct };
const summary: Record<string, FileCov> | null = existsSync('coverage/coverage-summary.json') ? JSON.parse(readFileSync('coverage/coverage-summary.json', 'utf8')) : null;
/** Aggregates coverage for files whose path contains `part`. */
const covOf = (part: string) => {
  const files = Object.entries(summary ?? {}).filter(([f]) => f !== 'total' && f.includes(part)).map(([, c]) => c);
  const pct = (k: keyof FileCov) => {
    const t = files.reduce((n, c) => n + c[k].total, 0);
    return t ? ((100 * files.reduce((n, c) => n + c[k].covered, 0)) / t).toFixed(2) : 'n/a';
  };
  return `lines ${pct('lines')}%, branches ${pct('branches')}%, functions ${pct('functions')}%`;
};

const md = `# Proof: what the flag engine catches

Generated by \`npm run prove\` (\`scripts/prove.ts\`). Do not edit by hand; CI regenerates this file and fails if it changes.

These are ${scenarios.length} scenarios we wrote to mirror the RACE demo seed (two agents, human work in progress,
ADR-007 active, ADR-003 superseded). Each scenario carries a hand-written label: the flag and rules a reviewer should
expect. The numbers describe these labelled cases only; they are not field data.

## Summary

| Measure | Result |
| --- | --- |
| Scenarios whose flag and rules match their label exactly | ${passed} of ${scenarios.length} (${misses.length} known miss, listed below) |
| Must-stay-GREEN scenarios that stayed GREEN (false flags) | ${cleanScenarios.length - falseFlags} of ${cleanScenarios.length} (${falseFlags} false flags) |
| Labelled conflicts flagged before work starts | ${caught} of ${labelled} |
| Same conflicts surfaced by agents with no pre-work check | ${baselineCaught} (by construction) |

This is regression coverage of the rules on our own hand-labelled cases, not an impact study. Known misses are
listed so the limits are visible:

${misses.map((r) => `- **${r.s.name}** (expected ${r.s.expected}, got ${r.report.overall}). ${r.s.knownMiss}`).join('\n')}

## Scenarios (real \`evaluate()\` output)

| # | Scenario | Expected | Pitwall flag | Rules fired | Evidence attached | Match |
| --- | --- | --- | --- | --- | --- | --- |
${rows
  .map((r, i) => `| ${i + 1} | ${r.s.name} | ${r.s.expected} | ${r.report.overall} | ${r.rules.join(', ') || 'none'} | ${r.evidence.join('; ') || 'none'} | ${r.pass ? '✅' : r.s.knownMiss ? '⚠️ known miss' : '❌'} |`)
  .join('\n')}

## Test suite

${tests ? `- Unit tests: ${tests.numPassedTests} passed of ${tests.numTotalTests} (\`vitest run\`)` : '- Unit tests: run `npm run prove` to include results'}
${summary ? `- Coverage of \`src/domain/\` (pure rules): ${covOf('/src/domain/')}
- Coverage of \`src/service.ts\` (tools, with in-memory fakes for Jira, Confluence, Teamwork Graph and storage): ${covOf('/src/service.ts')}
- Not unit-tested: the thin adapters in \`src/data/\` and the UI Kit frontend; those were exercised live (\`docs/e2e-claude-code.md\`).` : ''}

## Reproduce

\`\`\`sh
git clone https://github.com/Aaditya1273/pitwall-forge && cd pitwall-forge
npm ci
npm run prove
\`\`\`
`;

mkdirSync('docs/judging', { recursive: true });
writeFileSync('docs/judging/PROOF.md', md);
console.log(`prove: ${passed}/${scenarios.length} scenarios match (${misses.length} known miss); ${caught}/${labelled} labelled conflicts flagged; ${falseFlags} false flags`);
if (unexpected.length) process.exit(1);
