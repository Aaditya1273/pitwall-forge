import api from '@forge/api';
import { errorFields, log } from '../util/log';
import { withTimeout } from './http';

/**
 * Teamwork Graph via curated queries (no raw Cypher for new apps). Every query is
 * permission-filtered for the calling user. Missing scopes yield empty data, so callers
 * treat "no data" as normal and only `partial` (request failed) as degraded context.
 */

export const issueAri = (cloudId: string, issueId: string): string => `ari:cloud:jira:${cloudId}:issue/${issueId}`;
export const userAri = (accountId: string): string => `ari:cloud:identity::user/${accountId}`;

interface Edge<N> { node: N | null }
interface Conn<N> { edges?: Edge<N>[] }
interface GqlResponse<D> { data?: D; errors?: { message: string }[] }

const run = async <D>(query: string, variables: Record<string, unknown>, name: string): Promise<{ data: D | null; partial: boolean }> => {
  try {
    const res = await withTimeout(api.asUser().requestTeamworkGraph(query, variables), 8_000, `Teamwork Graph ${name}`);
    const body = (await res.json()) as GqlResponse<D>;
    if (body.errors?.length) log('warn', 'twg.errors', { name, errors: body.errors.slice(0, 3).map((e) => e.message) });
    return { data: body.data ?? null, partial: !body.data || !res.ok };
  } catch (e) {
    log('warn', 'twg.failed', { name, ...errorFields(e) });
    return { data: null, partial: true };
  }
};

export interface LinkedArtifact { id: string; kind: string; title: string }
/** Linked PRs/repos (development artifacts) and parent/blocker issues (hierarchy), shown as "Linked work". */
export interface IssueGraph { artifacts: LinkedArtifact[]; partial: boolean }

type DevNode = { __typename: string; id?: string; title?: string; name?: string };
type ItemNode = { __typename: string; id?: string; key?: string; summary?: string };

const ISSUE_QUERY = `query pitwall_issueGraph($issue: ID!) {
  dev: jiraWorkItemDevelopmentArtifacts(id: $issue, first: 10) {
    edges { node { __typename ... on ExternalPullRequest { id title } ... on ExternalRepository { id name } } }
  }
  related: jiraWorkItemHierarchy(id: $issue, kinds: [PARENT, BLOCKED_BY], first: 10) {
    edges { node { __typename ... on JiraWorkItem { id key summary } } }
  }
}`;

/** PRs and repos linked to the issue, plus parent and blocker issues. */
export const issueGraph = async (cloudId: string, issueId: string): Promise<IssueGraph> => {
  const { data, partial } = await run<{ dev?: Conn<DevNode>; related?: Conn<ItemNode> }>(ISSUE_QUERY, { issue: issueAri(cloudId, issueId) }, 'issueGraph');
  const dev = (data?.dev?.edges ?? [])
    .map((e) => e.node)
    .filter((n): n is DevNode => !!n)
    .map((n) => ({ id: n.id ?? '', kind: n.__typename.replace(/^External/, ''), title: n.title ?? n.name ?? n.__typename }));
  const related = (data?.related?.edges ?? [])
    .map((e) => e.node)
    .filter((n): n is ItemNode => !!n?.key)
    .map((n) => ({ id: n.id ?? '', kind: 'Related issue', title: `${n.key}: ${n.summary ?? ''}` }));
  return {
    artifacts: [...dev, ...related],
    partial,
  };
};

type TeamNode = { __typename: string; id?: string; displayName?: string };

/** accountId -> team display names, one aliased round trip for up to 10 users. */
export const teamsFor = async (accountIds: string[]): Promise<{ teams: Record<string, string[]>; partial: boolean }> => {
  const ids = [...new Set(accountIds.filter(Boolean))].slice(0, 10);
  if (!ids.length) return { teams: {}, partial: false };
  const vars = ids.map((_, i) => `$u${i}: ID!`).join(', ');
  const fields = ids
    .map((_, i) => `u${i}: atlassianUserInTeams(userId: $u${i}, first: 5) { edges { node { __typename ... on AtlassianTeam { id displayName } } } }`)
    .join('\n');
  const { data, partial } = await run<Record<string, Conn<TeamNode>>>(
    `query pitwall_teams(${vars}) {\n${fields}\n}`,
    Object.fromEntries(ids.map((id, i) => [`u${i}`, userAri(id)])),
    'teams',
  );
  const teams: Record<string, string[]> = {};
  ids.forEach((id, i) => {
    const names = (data?.[`u${i}`]?.edges ?? []).map((e) => e.node?.displayName).filter((n): n is string => !!n);
    if (names.length) teams[id] = names;
  });
  return { teams, partial };
};

/** Raw probe used by the admin health check. */
export const probe = async (): Promise<{ ok: boolean; detail: string }> => {
  const { data, partial } = await run<{ __typename?: string }>('query pitwall_probe { __typename }', {}, 'probe');
  return { ok: !partial && !!data, detail: partial ? 'Teamwork Graph request failed' : 'Reachable' };
};
