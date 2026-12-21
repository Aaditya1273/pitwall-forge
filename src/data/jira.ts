import api, { route } from '@forge/api';
import type { WorkInProgress } from '../domain/types';
import { PitwallError } from '../util/errors';
import { withRetry, withTimeout } from './http';

export interface JiraIssue {
  id: string;
  key: string;
  projectKey: string;
  summary: string;
  url: string;
  statusCategory: string;
  priority: number;
  components: string[];
  assigneeAccountId: string | null;
  assigneeName: string | null;
  relatedKeys: string[]; // parent + issue links
}

const PRIORITY: Record<string, number> = { highest: 1, blocker: 1, critical: 1, high: 2, major: 2, medium: 3, low: 4, minor: 4, lowest: 5, trivial: 5 };

const browse = (siteUrl: string, key: string): string => `${siteUrl}/browse/${key}`;

interface RawIssue {
  id: string;
  key: string;
  fields: {
    summary?: string;
    status?: { statusCategory?: { key?: string } };
    priority?: { name?: string } | null;
    components?: { name: string }[];
    assignee?: { accountId: string; displayName?: string } | null;
    project?: { key: string };
    parent?: { key: string };
    issuelinks?: { inwardIssue?: { key: string }; outwardIssue?: { key: string } }[];
  };
}

const toIssue = (raw: RawIssue, siteUrl: string): JiraIssue => ({
  id: raw.id,
  key: raw.key,
  projectKey: raw.fields.project?.key ?? raw.key.split('-')[0] ?? '',
  summary: raw.fields.summary ?? '',
  url: browse(siteUrl, raw.key),
  statusCategory: raw.fields.status?.statusCategory?.key ?? 'unknown',
  priority: PRIORITY[(raw.fields.priority?.name ?? '').toLowerCase()] ?? 3,
  components: (raw.fields.components ?? []).map((c) => c.name),
  assigneeAccountId: raw.fields.assignee?.accountId ?? null,
  assigneeName: raw.fields.assignee?.displayName ?? null,
  relatedKeys: [
    ...(raw.fields.parent ? [raw.fields.parent.key] : []),
    ...(raw.fields.issuelinks ?? []).map((l) => l.inwardIssue?.key ?? l.outwardIssue?.key).filter((k): k is string => !!k),
  ],
});

const FIELDS = 'summary,status,priority,components,assignee,project,parent,issuelinks';

/** The issue as the calling user sees it; null when it does not exist or they cannot view it. */
export const getIssue = async (key: string, siteUrl: string): Promise<JiraIssue | null> => {
  const res = await withTimeout(withRetry(() => api.asUser().requestJira(route`/rest/api/3/issue/${key}?fields=${FIELDS}`)), 10_000, 'Jira issue');
  if (res.status === 404 || res.status === 403 || res.status === 401) return null;
  if (!res.ok) throw new PitwallError('UPSTREAM', `Jira returned ${res.status} for ${key}`);
  return toIssue((await res.json()) as RawIssue, siteUrl);
};

const search = async (jql: string, fields: string[], maxResults = 100): Promise<RawIssue[]> => {
  const res = await withTimeout(
    withRetry(() =>
      api.asUser().requestJira(route`/rest/api/3/search/jql`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ jql, fields, maxResults }),
      }),
    ),
    10_000,
    'Jira search',
  );
  if (!res.ok) throw new PitwallError('UPSTREAM', `Jira search returned ${res.status}`);
  return ((await res.json()) as { issues?: RawIssue[] }).issues ?? [];
};

const quote = (s: string): string => `"${s.replace(/["\\]/g, '\\$&')}"`;

/**
 * In-progress issues in a project. Components are filtered here, not in JQL: JQL rejects
 * component names that do not exist, and agents send free-text components.
 */
export const inProgress = async (projectKey: string, siteUrl: string): Promise<WorkInProgress[]> => {
  const issues = await search(`project = ${quote(projectKey)} AND statusCategory = "In Progress" ORDER BY updated DESC`, ['summary', 'components', 'assignee']);
  return issues.map((i) => ({
    issueKey: i.key,
    summary: i.fields.summary ?? '',
    url: browse(siteUrl, i.key),
    components: (i.fields.components ?? []).map((c) => c.name),
    assigneeAccountId: i.fields.assignee?.accountId ?? null,
    assigneeName: i.fields.assignee?.displayName ?? null,
  }));
};

/** Subset of `keys` the calling user can view. */
export const visibleKeys = async (keys: string[]): Promise<Set<string>> => {
  const unique = [...new Set(keys)];
  if (!unique.length) return new Set();
  try {
    const issues = await search(`key in (${unique.join(',')})`, ['summary'], unique.length);
    return new Set(issues.map((i) => i.key));
  } catch {
    // JQL fails outright if any key was deleted; fall back to per-issue checks.
    const checks = await Promise.all(unique.map(async (k) => ((await getIssue(k, '')) ? k : null)));
    return new Set(checks.filter((k): k is string => !!k));
  }
};

export const addComment = async (key: string, body: unknown): Promise<boolean> => {
  const res = await withRetry(() =>
    api.asUser().requestJira(route`/rest/api/3/issue/${key}/comment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ body }),
    }),
  );
  return res.ok;
};

/** accountId -> display name, for the ids the caller is allowed to see. */
export const userNames = async (accountIds: string[]): Promise<Record<string, string>> => {
  const ids = [...new Set(accountIds.filter(Boolean))].slice(0, 50);
  if (!ids.length) return {};
  const params = new URLSearchParams(ids.map((id) => ['accountId', id]));
  const res = await api.asUser().requestJira(route`/rest/api/3/user/bulk?${params}`);
  if (!res.ok) return {};
  const body = (await res.json()) as { values?: { accountId: string; displayName: string }[] };
  return Object.fromEntries((body.values ?? []).map((u) => [u.accountId, u.displayName]));
};

export const siteBaseUrl = async (): Promise<string> => {
  const res = await api.asUser().requestJira(route`/rest/api/3/serverInfo`);
  if (!res.ok) throw new PitwallError('UPSTREAM', `Jira serverInfo returned ${res.status}`);
  return ((await res.json()) as { baseUrl: string }).baseUrl.replace(/\/+$/, '');
};

export interface Project { key: string; name: string }
export const projects = async (): Promise<Project[]> => {
  const res = await api.asUser().requestJira(route`/rest/api/3/project/search?maxResults=100&orderBy=name`);
  if (!res.ok) return [];
  return (((await res.json()) as { values?: Project[] }).values ?? []).map((p) => ({ key: p.key, name: p.name }));
};
