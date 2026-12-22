import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Intent, PitNote } from '../src/domain/types';
import { decision } from './fixtures';

// Service-level tests with the Atlassian adapters replaced by in-memory fakes.
const db = vi.hoisted(() => ({
  intents: new Map<string, unknown>(),
  debriefs: new Map<string, unknown>(),
  notes: new Map<string, unknown>(),
  visible: new Set<string>(),
  comments: [] as string[],
}));

vi.mock('../src/data/store', () => ({
  getSettings: async () => ({ decisionLabel: 'pitwall-decision', leaseHours: 4, siteUrl: 'https://x.atlassian.net' }),
  saveSettings: async () => {},
  putIntent: async (i: Intent) => void db.intents.set(i.id, structuredClone(i)),
  getIntent: async (id: string) => db.intents.get(id),
  intentsByStatus: async (projectKey: string, status: string) =>
    [...db.intents.values()].filter((i) => (i as Intent).projectKey === projectKey && (i as Intent).status === status),
  intentsByIssue: async (key: string) => [...db.intents.values()].filter((i) => (i as Intent).issueKey === key),
  allActiveIntents: async () => [...db.intents.values()].filter((i) => (i as Intent).status === 'ACTIVE'),
  putDebrief: async (d: { intentId: string }) => void db.debriefs.set(d.intentId, d),
  getDebrief: async (id: string) => db.debriefs.get(id),
  debriefsByIssue: async () => [...db.debriefs.values()],
  debriefsByProject: async () => [...db.debriefs.values()],
  notesByProject: async () => [...db.notes.values()],
  putNote: async (n: PitNote) => void db.notes.set(n.id, n),
}));

vi.mock('../src/data/jira', () => ({
  getIssue: async (key: string) => ({
    id: key.replace(/\D/g, ''), key, projectKey: 'RACE', summary: key, url: '', statusCategory: 'new',
    priority: key === 'RACE-2' ? 2 : 3, components: ['auth'], assigneeAccountId: null, assigneeName: null, relatedKeys: [],
  }),
  inProgress: async () => [],
  visibleKeys: async (keys: string[]) => new Set(keys.filter((k) => db.visible.has(k))),
  addComment: async (key: string) => (db.comments.push(key), true),
  userNames: async (ids: string[]) => Object.fromEntries(ids.map((id) => [id, `name-${id}`])),
  siteBaseUrl: async () => 'https://x.atlassian.net',
}));

vi.mock('../src/data/confluence', () => ({
  fetchDecisions: async () => ({ decisions: [decision({ id: '524289', appliesTo: { components: ['auth'], contracts: ['api:/v1/tokens'] } })], needsFormat: [], partial: false }),
}));

vi.mock('../src/data/twg', () => ({
  issueGraph: async () => ({ artifacts: [], partial: false }),
  teamsFor: async () => ({ teams: {}, partial: false }),
}));

const svc = await import('../src/service');
const ada = { accountId: 'acc-ada', cloudId: 'c' };
const bob = { accountId: 'acc-bob', cloudId: 'c' };

beforeEach(() => {
  db.intents.clear();
  db.debriefs.clear();
  db.notes.clear();
  db.comments.length = 0;
  db.visible = new Set(['RACE-1', 'RACE-2']);
});

describe('service', () => {
  it('check-in is RED on an unacknowledged decision; re-evaluate keeps omitted fields and clears on ack', async () => {
    const first = await svc.checkin({ issueKey: 'race-1', agentName: 'Claude-Code', plan: 'p', paths: 'services/auth/**', contracts: 'api:/v1/tokens' }, ada);
    expect(first.flag).toBe('RED');
    const again = await svc.reevaluate({ intentId: first.intentId, acknowledgedDecisionIds: '524289' }, ada);
    expect(again.flag).toBe('GREEN');
    expect(again.scope.paths).toEqual(['services/auth/**']);
    expect((db.intents.get(first.intentId) as Intent).flagHistory.map((h) => h.flag)).toEqual(['RED', 'GREEN']);
  });

  it('only the owner can change a check-in', async () => {
    const { intentId } = await svc.checkin({ issueKey: 'RACE-1', agentName: 'a', plan: 'p' }, ada);
    await expect(svc.reevaluate({ intentId }, bob)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(svc.release({ intentId }, bob)).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('debrief is idempotent: one comment, one note, intent DONE', async () => {
    const { intentId } = await svc.checkin({ issueKey: 'RACE-1', agentName: 'a', plan: 'p', acknowledgedDecisionIds: '524289' }, ada);
    const input = { intentId, outcome: 'shipped', summary: 's', lessons: 'Gateway owns refresh tokens' };
    const one = await svc.debrief(input, ada);
    const two = await svc.debrief(input, ada);
    expect(one).toMatchObject({ alreadyRecorded: false, commentPosted: true, pitNotesUpdated: 1 });
    expect(two).toMatchObject({ alreadyRecorded: true });
    expect(db.comments).toEqual(['RACE-1']);
    expect((db.intents.get(intentId) as Intent).status).toBe('DONE');
  });

  it('the lease sweep expires only lapsed check-ins', async () => {
    const live = await svc.checkin({ issueKey: 'RACE-1', agentName: 'a', plan: 'p' }, ada);
    const lapsed = await svc.checkin({ issueKey: 'RACE-2', agentName: 'b', plan: 'p' }, ada);
    db.intents.set(lapsed.intentId, { ...(db.intents.get(lapsed.intentId) as Intent), leaseExpiresAt: '2000-01-01T00:00:00.000Z' });
    expect(await svc.sweepExpired()).toBe(1);
    expect((db.intents.get(lapsed.intentId) as Intent).status).toBe('EXPIRED');
    expect((db.intents.get(live.intentId) as Intent).status).toBe('ACTIVE');
  });

  it('issue panel redacts stored findings for a viewer who cannot see the other issue', async () => {
    await svc.checkin({ issueKey: 'RACE-2', agentName: 'cursor', plan: 'secret plan', contracts: 'api:/v1/tokens', acknowledgedDecisionIds: '524289' }, bob);
    await svc.checkin({ issueKey: 'RACE-1', agentName: 'claude', plan: 'p', contracts: 'api:/v1/tokens', acknowledgedDecisionIds: '524289' }, ada);
    db.visible = new Set(['RACE-1']);
    const ctx = await svc.context({ issueKey: 'RACE-1' }, ada);
    const text = JSON.stringify(ctx.activeCheckins);
    expect(ctx.activeCheckins[0]?.flag).toBe('BLUE');
    expect(text).not.toMatch(/RACE-2|secret plan/);
    const board = await svc.board({ projectKey: 'RACE' });
    expect(JSON.stringify(board.lanes)).not.toMatch(/RACE-2|secret plan/);
  });
});
