import { kvs, Sort, WhereConditions } from '@forge/kvs';
import type { Debrief, Intent, IntentStatus, PitNote } from '../domain/types';

/**
 * Typed repository over Forge custom entities (see manifest `app.storage.entities`).
 * Indexed attributes are duplicated next to the full record in `data`.
 */

interface IntentRow { projectKey: string; issueKey: string; status: IntentStatus; createdAt: string; data: Intent }
interface DebriefRow { projectKey: string; issueKey: string; createdAt: string; data: Debrief & { projectKey: string; issueKey: string } }
interface NoteRow { projectKey: string; updatedAt: string; data: PitNote }

export type StoredDebrief = DebriefRow['data'];

const intents = () => kvs.entity<IntentRow>('intent');
const debriefs = () => kvs.entity<DebriefRow>('debrief');
const notes = () => kvs.entity<NoteRow>('pitnote');

const MAX_PAGES = 10;

/** Follows cursors up to `max` rows (ponytail: 10 pages × 100; enough for a team's live board). */
const collect = async <T>(page: (cursor?: string) => Promise<{ results: { value: T }[]; nextCursor?: string }>, max = 1000): Promise<T[]> => {
  const out: T[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < MAX_PAGES && out.length < max; i++) {
    const res = await page(cursor);
    out.push(...res.results.map((r) => r.value));
    if (!res.nextCursor) break;
    cursor = res.nextCursor;
  }
  return out.slice(0, max);
};

export const putIntent = (i: Intent): Promise<void> =>
  intents().set(i.id, { projectKey: i.projectKey, issueKey: i.issueKey, status: i.status, createdAt: i.createdAt, data: i });

export const getIntent = async (id: string): Promise<Intent | undefined> => (await intents().get(id))?.data;

export const intentsByStatus = (projectKey: string, status: IntentStatus, since?: string, max = 500): Promise<Intent[]> =>
  collect(async (cursor) => {
    let q = intents().query().index('by-project-status', { partition: [projectKey, status] });
    if (since) q = q.where(WhereConditions.greaterThan(since));
    q = q.sort(Sort.DESC).limit(100);
    if (cursor) q = q.cursor(cursor);
    return q.getMany();
  }, max).then((rows) => rows.map((r) => r.data));

export const intentsByIssue = (issueKey: string, max = 50): Promise<Intent[]> =>
  collect(async (cursor) => {
    let q = intents().query().index('by-issue', { partition: [issueKey] }).sort(Sort.DESC).limit(Math.min(max, 100));
    if (cursor) q = q.cursor(cursor);
    return q.getMany();
  }, max).then((rows) => rows.map((r) => r.data));

export const allActiveIntents = (max = 1000): Promise<Intent[]> =>
  collect(async (cursor) => {
    let q = intents().query().index('by-status', { partition: ['ACTIVE'] }).limit(100);
    if (cursor) q = q.cursor(cursor);
    return q.getMany();
  }, max).then((rows) => rows.map((r) => r.data));

export const putDebrief = (d: StoredDebrief): Promise<void> =>
  debriefs().set(d.intentId, { projectKey: d.projectKey, issueKey: d.issueKey, createdAt: d.createdAt, data: d });

export const getDebrief = async (intentId: string): Promise<StoredDebrief | undefined> => (await debriefs().get(intentId))?.data;

export const debriefsByProject = (projectKey: string, since: string, max = 200): Promise<StoredDebrief[]> =>
  collect(async (cursor) => {
    let q = debriefs().query().index('by-project', { partition: [projectKey] }).where(WhereConditions.greaterThan(since)).sort(Sort.DESC).limit(100);
    if (cursor) q = q.cursor(cursor);
    return q.getMany();
  }, max).then((rows) => rows.map((r) => r.data));

export const debriefsByIssue = (issueKey: string, max = 20): Promise<StoredDebrief[]> =>
  collect(async (cursor) => {
    let q = debriefs().query().index('by-issue', { partition: [issueKey] }).sort(Sort.DESC).limit(Math.min(max, 100));
    if (cursor) q = q.cursor(cursor);
    return q.getMany();
  }, max).then((rows) => rows.map((r) => r.data));

export const notesByProject = (projectKey: string, max = 300): Promise<PitNote[]> =>
  collect(async (cursor) => {
    let q = notes().query().index('by-project', { partition: [projectKey] }).sort(Sort.DESC).limit(100);
    if (cursor) q = q.cursor(cursor);
    return q.getMany();
  }, max).then((rows) => rows.map((r) => r.data));

export const putNote = (n: PitNote): Promise<void> => notes().set(n.id, { projectKey: n.projectKey, updatedAt: n.updatedAt, data: n });

export interface Settings { decisionLabel: string; leaseHours: number; siteUrl?: string }
export const DEFAULT_SETTINGS: Settings = { decisionLabel: 'pitwall-decision', leaseHours: 4 };

export const getSettings = async (): Promise<Settings> => ({ ...DEFAULT_SETTINGS, ...((await kvs.get<Partial<Settings>>('settings')) ?? {}) });
export const saveSettings = (s: Settings): Promise<void> => kvs.set('settings', s);
