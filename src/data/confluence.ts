import api, { route } from '@forge/api';
import type { Decision } from '../domain/types';
import { errorFields, log } from '../util/log';
import { parseDecisionPage } from './decisionParser';
import { withRetry, withTimeout } from './http';

export interface NeedsFormat { id: string; title: string; url: string; problems: string[] }
export interface DecisionSet { decisions: Decision[]; needsFormat: NeedsFormat[]; partial: boolean }

interface SearchResult { results?: { content?: { id: string; title: string; type: string } }[] }
interface PageV2 { id: string; title: string; body?: { storage?: { value?: string } }; version?: { createdAt?: string }; _links?: { webui?: string } }

const MAX_DECISION_PAGES = 50;

/** Decision pages (by label) the calling user can read. Missing Confluence => empty + partial. */
export const fetchDecisions = async (label: string, siteUrl: string): Promise<DecisionSet> => {
  const safeLabel = label.replace(/[^a-zA-Z0-9_\-:.]/g, '');
  const cql = `type = page AND label = "${safeLabel}"`;
  try {
    const res = await withTimeout(
      withRetry(() => api.asUser().requestConfluence(route`/wiki/rest/api/search?cql=${cql}&limit=${MAX_DECISION_PAGES}`)),
      10_000,
      'Confluence search',
    );
    if (!res.ok) {
      log('warn', 'confluence.search_failed', { status: res.status });
      return { decisions: [], needsFormat: [], partial: true };
    }
    const hits = (((await res.json()) as SearchResult).results ?? []).map((r) => r.content).filter((c): c is NonNullable<typeof c> => !!c && c.type === 'page');
    const pages = await Promise.all(
      hits.map(async (h) => {
        const r = await withRetry(() => api.asUser().requestConfluence(route`/wiki/api/v2/pages/${h.id}?body-format=storage`));
        return r.ok ? ((await r.json()) as PageV2) : null;
      }),
    );
    const out: DecisionSet = { decisions: [], needsFormat: [], partial: pages.some((p) => !p) };
    for (const p of pages) {
      if (!p) continue;
      const url = `${siteUrl}/wiki${p._links?.webui ?? `/pages/viewpage.action?pageId=${p.id}`}`;
      const parsed = parseDecisionPage({ id: p.id, title: p.title, url, storage: p.body?.storage?.value ?? '', updatedAt: p.version?.createdAt ?? '' });
      if (parsed.ok) out.decisions.push(parsed.decision);
      else out.needsFormat.push({ id: p.id, title: p.title, url, problems: parsed.problems });
    }
    return out;
  } catch (e) {
    log('warn', 'confluence.unavailable', errorFields(e));
    return { decisions: [], needsFormat: [], partial: true };
  }
};
