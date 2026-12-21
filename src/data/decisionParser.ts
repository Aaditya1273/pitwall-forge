import { normScope } from '../domain/scope';
import type { Decision } from '../domain/types';

/**
 * Parses a Confluence decision page (storage format) into a Decision.
 * Expected: a two-column key/value table (Page Properties style) with rows
 * Decision, Status, Owners, Components, Paths, Contracts, Decided on.
 * Returns the list of problems instead when the page cannot be used.
 */

export interface RawPage {
  id: string;
  title: string;
  url: string;
  storage: string;
  updatedAt: string;
}

export type ParseResult = { ok: true; decision: Decision } | { ok: false; problems: string[] };

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

const decode = (s: string): string =>
  s
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n: string) => ENTITIES[n.toLowerCase()] ?? m);

/** Text with block boundaries kept as newlines so lists split cleanly. */
const text = (html: string): string =>
  decode(
    html
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/<(br|\/p|\/li|\/div)\b[^>]*>/gi, '\n')
      .replace(/<[^>]+>/g, ''),
  )
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');

const list = (value: string): string[] =>
  value
    .split(/[\n,;]+/)
    .map((v) => v.trim().replace(/^`|`$/g, ''))
    .filter(Boolean);

const accountIds = (html: string): string[] => [...html.matchAll(/ri:account-id="([^"]+)"/g)].map((m) => m[1] ?? '').filter(Boolean);

const KEYS = {
  decision: ['decision', 'statement'],
  status: ['status'],
  owners: ['owners', 'owner', 'approvers'],
  components: ['components', 'component'],
  paths: ['paths', 'path', 'files'],
  contracts: ['contracts', 'contract', 'apis'],
  decidedOn: ['decided on', 'decided', 'date'],
} as const;

type Field = keyof typeof KEYS;

const fieldFor = (label: string): Field | undefined => {
  const l = label.toLowerCase().replace(/[:*]/g, '').trim();
  return (Object.keys(KEYS) as Field[]).find((f) => (KEYS[f] as readonly string[]).includes(l));
};

/** Two-cell table rows as [labelText, valueHtml]. */
const rows = (storage: string): [string, string][] =>
  [...storage.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].flatMap((tr) => {
    const cells = [...(tr[1] ?? '').matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((c) => c[1] ?? '');
    return cells.length >= 2 ? [[text(cells[0] ?? ''), cells[1] ?? '']] : [];
  });

export const parseDecisionPage = (page: RawPage): ParseResult => {
  const fields: Partial<Record<Field, string>> = {};
  const html: Partial<Record<Field, string>> = {};
  for (const [label, valueHtml] of rows(page.storage)) {
    const f = fieldFor(label);
    if (f && fields[f] === undefined) {
      fields[f] = text(valueHtml);
      html[f] = valueHtml;
    }
  }

  const problems: string[] = [];
  if (!fields.decision) problems.push('Missing "Decision" row');
  const statusText = (fields.status ?? 'Active').toLowerCase();
  const status = statusText.startsWith('supersed') ? 'SUPERSEDED' : statusText.startsWith('active') ? 'ACTIVE' : undefined;
  if (!status) problems.push(`Unknown status "${fields.status}" (use Active or Superseded)`);
  const appliesTo = normScope({
    components: list(fields.components ?? ''),
    paths: list(fields.paths ?? ''),
    contracts: list(fields.contracts ?? ''),
  });
  if (!appliesTo.components.length && !appliesTo.paths.length && !appliesTo.contracts.length) {
    problems.push('No scope: add Components, Paths or Contracts');
  }
  if (problems.length || !status) return { ok: false, problems };

  const ownerIds = accountIds(html.owners ?? '');
  return {
    ok: true,
    decision: {
      id: page.id,
      title: page.title,
      url: page.url,
      decidedAt: /datetime="([^"]+)"/.exec(html.decidedOn ?? '')?.[1] || fields.decidedOn || page.updatedAt,
      updatedAt: page.updatedAt,
      owners: ownerIds.length ? ownerIds : list(fields.owners ?? ''),
      appliesTo,
      statement: fields.decision ?? '',
      status,
    },
  };
};
