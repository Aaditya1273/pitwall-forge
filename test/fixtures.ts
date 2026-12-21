import { normScope } from '../src/domain/scope';
import type { Decision, Intent, Scope, WorkInProgress } from '../src/domain/types';

export const NOW = '2026-12-21T12:00:00.000Z';
export const SITE = 'https://race.atlassian.net';

export const intent = (over: Partial<Omit<Intent, 'scope'>> & { scope?: Partial<Scope> } = {}): Intent => ({
  id: 'i-candidate',
  siteId: 'site',
  issueKey: 'RACE-1',
  projectKey: 'RACE',
  actor: { kind: 'agent', agentName: 'claude-code', accountId: 'acc-me', displayName: 'Ada' },
  plan: 'Move refresh token logic',
  assumptions: [],
  acknowledgedDecisionIds: [],
  priority: 3,
  status: 'ACTIVE',
  flag: 'GREEN',
  flagReport: { overall: 'GREEN', findings: [], contextPartial: false, generatedAt: NOW },
  flagHistory: [],
  createdAt: NOW,
  lastCheckedAt: NOW,
  leaseExpiresAt: '2026-12-21T16:00:00.000Z',
  ...over,
  scope: normScope(over.scope ?? {}),
});

export const decision = (over: Partial<Omit<Decision, 'appliesTo'>> & { appliesTo?: Partial<Scope> } = {}): Decision => ({
  id: '1001',
  title: 'Refresh tokens move to the gateway',
  url: `${SITE}/wiki/spaces/ENG/pages/1001`,
  decidedAt: '2026-11-01',
  updatedAt: '2026-11-01T00:00:00.000Z',
  owners: ['Grace'],
  statement: 'Refresh tokens are issued and rotated only by the gateway.',
  status: 'ACTIVE',
  ...over,
  appliesTo: normScope(over.appliesTo ?? { components: ['auth'] }),
});

export const wip = (over: Partial<WorkInProgress> = {}): WorkInProgress => ({
  issueKey: 'RACE-9',
  summary: 'Rate limit login',
  url: `${SITE}/browse/RACE-9`,
  components: ['Auth'],
  assigneeAccountId: 'acc-bob',
  assigneeName: 'Bob',
  ...over,
});
