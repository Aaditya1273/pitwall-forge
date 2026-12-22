/**
 * The landing-page demo. It feeds the RACE demo data to the same `evaluate()` that runs in Jira (src/domain/rules.ts),
 * bundled for the browser. Nothing here decides a flag. Run directly (`npm run site`) to check the four steps.
 */
import { evaluate } from '../src/domain/rules';
import { normScope } from '../src/domain/scope';
import type { Decision, FlagReport, Intent, Scope, Severity, WorkInProgress } from '../src/domain/types';

const NOW = '2026-12-21T12:00:00.000Z';
const SITE = 'https://pitwalls.atlassian.net';

export type Area = 'auth' | 'gateway' | 'billing';
export interface Plan {
  area: Area;
  contract: boolean;
  citesOld: boolean;
  acknowledged: boolean;
  secondAgent: boolean;
}

export const PATHS: Record<Area, string> = {
  auth: 'services/auth/token/**',
  gateway: 'services/gateway/token/rotation/**',
  billing: 'services/billing/proration/**',
};

const ADR007: Decision = {
  id: '524289', title: 'ADR-007: Refresh tokens move to the gateway', url: `${SITE}/wiki/spaces/PIT/pages/524289`,
  decidedAt: '2026-11-18', updatedAt: '2026-11-18T00:00:00.000Z', owners: ['Aaditya'], status: 'ACTIVE',
  statement: 'Refresh tokens are issued, rotated and revoked only by the API gateway.',
  appliesTo: normScope({ components: ['auth', 'gateway'], paths: ['services/auth/token/**', 'services/gateway/token/**'], contracts: ['api:/v1/tokens'] }),
};
const ADR003: Decision = {
  ...ADR007, id: '557057', title: 'ADR-003: Auth service owns refresh tokens', url: `${SITE}/wiki/spaces/PIT/pages/557057`,
  decidedAt: '2025-06-02', status: 'SUPERSEDED', statement: 'The auth service issues and stores refresh tokens.',
  appliesTo: normScope({ components: ['auth'], paths: ['services/auth/token/**'], contracts: ['api:/v1/tokens'] }),
};

const wip = (issueKey: string, component: string): WorkInProgress => ({
  issueKey, summary: `${component} work`, url: `${SITE}/browse/${issueKey}`, components: [component],
  assigneeAccountId: 'acc-teammate', assigneeName: 'a teammate',
});

const intent = (id: string, issueKey: string, agentName: string, priority: number, scope: Partial<Scope>, extra: Partial<Intent>): Intent => ({
  id, siteId: 'site', issueKey, projectKey: 'RACE', plan: `${agentName} work on ${issueKey}`, priority,
  actor: { kind: 'agent', agentName, accountId: 'acc-aaditya' }, scope: normScope({ issueKeys: [issueKey], ...scope }),
  assumptions: [], acknowledgedDecisionIds: [], status: 'ACTIVE', flag: 'GREEN', flagHistory: [],
  flagReport: { overall: 'GREEN', findings: [], contextPartial: false, generatedAt: NOW },
  createdAt: NOW, lastCheckedAt: NOW, leaseExpiresAt: '2026-12-21T16:00:00.000Z', ...extra,
});

export const check = (p: Plan): FlagReport =>
  evaluate({
    intent: intent('you', p.area === 'billing' ? 'RACE-4' : 'RACE-1', 'claude-code', 3,
      { components: [p.area], paths: [PATHS[p.area]], contracts: p.contract ? ['api:/v1/tokens'] : [] },
      { assumptions: p.citesOld ? [ADR003.title] : [], acknowledgedDecisionIds: p.acknowledged ? [ADR007.id] : [] }),
    activeIntents: p.secondAgent
      ? [intent('second', 'RACE-2', 'cursor', 2, { components: ['gateway'], paths: ['services/gateway/token/**'], contracts: ['api:/v1/tokens'] },
          { acknowledgedDecisionIds: [ADR007.id], createdAt: '2026-12-21T11:00:00.000Z' })]
      : [],
    humanWip: [wip('RACE-3', 'auth'), wip('RACE-5', 'gateway')],
    decisions: [ADR007, ADR003], siteUrl: SITE, now: NOW, contextPartial: false,
  });

export const STEPS: { plan: Plan; expect: Severity }[] = [
  { plan: { area: 'auth', contract: true, citesOld: true, acknowledged: false, secondAgent: false }, expect: 'RED' },
  { plan: { area: 'gateway', contract: true, citesOld: false, acknowledged: true, secondAgent: false }, expect: 'YELLOW' },
  { plan: { area: 'gateway', contract: true, citesOld: false, acknowledged: true, secondAgent: true }, expect: 'BLUE' },
  { plan: { area: 'billing', contract: false, citesOld: false, acknowledged: false, secondAgent: true }, expect: 'GREEN' },
];
