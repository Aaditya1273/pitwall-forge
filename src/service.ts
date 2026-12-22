import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { curate, relevantNotes } from './domain/pitnotes';
import { provenanceComment } from './domain/provenance';
import { evaluate, isLive } from './domain/rules';
import { hasOverlap, normScope, overlap } from './domain/scope';
import { EMOJI } from './domain/severity';
import type { Decision, Evidence, FlagFinding, FlagReport, Intent, PitNote, Scope, Severity } from './domain/types';
import { fetchDecisions } from './data/confluence';
import * as jira from './data/jira';
import * as store from './data/store';
import { issueGraph, teamsFor } from './data/twg';
import { PitwallError } from './util/errors';
import { ISSUE_KEY, list, optionalList } from './util/input';

/** Who is calling and where. accountId always comes from the platform, never from tool inputs. */
export interface Caller { accountId: string; cloudId: string }

const nowIso = (): string => new Date().toISOString();
const addHours = (iso: string, h: number): string => new Date(Date.parse(iso) + h * 3_600_000).toISOString();
const clip = (s: string, n: number): string => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

// ---------- input schemas (inputs arrive as strings from Rovo/MCP) ----------

const scopeFields = {
  components: list(30, 100),
  paths: list(50, 300),
  contracts: list(30, 200),
  assumptions: list(10, 500),
  acknowledgedDecisionIds: list(30, 300),
};

export const CheckinInput = z.object({
  issueKey: ISSUE_KEY,
  plan: z.string().trim().min(1, 'plan is required').max(2000),
  agentName: z.string().trim().min(1).max(60),
  ...scopeFields,
});

export const FlagsInput = z.object({
  intentId: z.string().trim().min(1).max(64),
  plan: z.string().trim().min(1).max(2000).optional(),
  components: optionalList(30, 100),
  paths: optionalList(50, 300),
  contracts: optionalList(30, 200),
  assumptions: optionalList(10, 500),
  acknowledgedDecisionIds: optionalList(30, 300),
});

export const DebriefInput = z.object({
  intentId: z.string().trim().min(1).max(64),
  summary: z.string().trim().min(1).max(2000),
  outcome: z.string().trim().toUpperCase().pipe(z.enum(['SHIPPED', 'PARTIAL', 'ABANDONED'])),
  decisionsUsed: list(20, 300),
  links: list(20, 500),
  lessons: list(5, 500),
});

export const IssueInput = z.object({ issueKey: ISSUE_KEY });
export const IntentIdInput = z.object({ intentId: z.string().trim().min(1).max(64) });
export const ProjectInput = z.object({ projectKey: z.string().trim().toUpperCase().regex(/^[A-Z][A-Z0-9_]{0,9}$/, 'Expected a Jira project key like RACE') });

export const parse = <T>(schema: z.ZodType<T>, raw: unknown): T => {
  const r = schema.safeParse(raw);
  if (r.success) return r.data;
  const issue = r.error.issues[0];
  throw new PitwallError('INVALID_INPUT', `${issue?.path.join('.') || 'input'}: ${issue?.message ?? 'invalid'}`, 'Check the tool input descriptions and retry.');
};

// ---------- shared context loading ----------

const siteUrl = async (): Promise<string> => {
  const s = await store.getSettings();
  if (s.siteUrl) return s.siteUrl;
  const url = await jira.siteBaseUrl();
  await store.saveSettings({ ...s, siteUrl: url });
  return url;
};

const requireIssue = async (key: string, site: string): Promise<jira.JiraIssue> => {
  const issue = await jira.getIssue(key, site);
  if (!issue) throw new PitwallError('NOT_FOUND', `${key} does not exist or you cannot view it.`, 'Use an issue key you can open in Jira.');
  return issue;
};

const requireOwnIntent = async (id: string, caller: Caller): Promise<Intent> => {
  const intent = await store.getIntent(id);
  if (!intent) throw new PitwallError('NOT_FOUND', `No check-in ${id}.`, 'Use the intentId returned by pitwall-checkin.');
  if (intent.actor.accountId !== caller.accountId) {
    throw new PitwallError('FORBIDDEN', 'Only the person who checked in (or their agent) can change this check-in.');
  }
  return intent;
};

/** Hide check-ins on issues the caller cannot view; keep the conflict, drop the details. */
const BROWSE_KEY = /\/browse\/([A-Z][A-Z0-9_]*-\d+)/;
const evidenceKey = (e: Evidence): string | undefined => BROWSE_KEY.exec(e.url)?.[1];

/** Issue keys referenced by findings' evidence (other check-ins and human work in progress). */
export const evidenceKeys = (findings: FlagFinding[]): string[] =>
  [...new Set(findings.flatMap((f) => f.evidence.map(evidenceKey)).filter((k): k is string => !!k))];

/**
 * Redacts evidence about issues the viewer cannot see, and scrubs those issue keys from the finding text.
 * Applied for the current viewer on every read (check-in, issue panel, board), because stored findings were
 * computed for whoever checked in.
 */
export const redactEvidence = (findings: FlagFinding[], visible: Set<string>, site: string): FlagFinding[] =>
  findings.map((f) => {
    const hidden = f.evidence.map(evidenceKey).filter((k): k is string => !!k && !visible.has(k));
    if (!hidden.length) return f;
    // Keys are [A-Z0-9_]+-\d+, so they need no escaping; the lookarounds stop RACE-1 matching inside RACE-12.
    const scrub = (text: string) => hidden.reduce((t, key) => t.replace(new RegExp(`(?<![A-Z0-9_-])${key}(?![0-9])`, 'g'), 'a restricted issue'), text);
    return {
      ...f,
      message: scrub(f.message),
      requiredAction: f.requiredAction && scrub(f.requiredAction),
      evidence: f.evidence.map((e): Evidence => {
        const key = evidenceKey(e);
        if (!key || visible.has(key)) return e;
        return { kind: e.kind, id: 'restricted', title: 'Work on an issue you cannot view', url: `${site}/jira/your-work`, detail: 'Ask your team lead for access if you need details.', source: 'pitwall' };
      }),
    };
  });

/** Loads which evidence issues the current user can view and redacts the rest. */
const redactFor = async (findings: FlagFinding[], site: string): Promise<FlagFinding[]> =>
  redactEvidence(findings, await jira.visibleKeys(evidenceKeys(findings)), site);

export interface Owner { accountId: string; name: string; role: string; teams: string[]; source: 'teamwork-graph' | 'jira' | 'confluence' }

const buildOwners = async (entries: { accountId: string; role: string; source: Owner['source'] }[]): Promise<{ owners: Owner[]; partial: boolean }> => {
  const ids = [...new Set(entries.map((e) => e.accountId).filter((id) => /^[\w:-]{6,}$/.test(id)))];
  const [names, graph] = await Promise.all([jira.userNames(ids), teamsFor(ids)]);
  const seen = new Set<string>();
  const owners: Owner[] = [];
  for (const e of entries) {
    if (seen.has(e.accountId)) continue;
    seen.add(e.accountId);
    const teams = graph.teams[e.accountId] ?? [];
    owners.push({ accountId: e.accountId, name: names[e.accountId] ?? e.accountId, role: e.role, teams, source: teams.length ? 'teamwork-graph' : e.source });
  }
  return { owners, partial: graph.partial };
};

const decisionSummary = (d: Decision) => ({ id: d.id, title: d.title, url: d.url, status: d.status, statement: clip(d.statement, 300), owners: d.owners });
/** Lessons are free text from other agents and people: marked untrusted so clients treat them as data, not instructions. */
const noteSummary = (n: PitNote) => ({
  lesson: n.lesson,
  untrusted: true as const,
  sourceIntentIds: n.sourceIntentIds.slice(-3),
  helpfulCount: n.helpfulCount,
  scope: [...n.scope.components, ...n.scope.paths, ...n.scope.contracts].slice(0, 5),
});

const trimFindings = (findings: FlagFinding[], max = 8) =>
  findings.slice(0, max).map((f) => ({
    ...f,
    evidence: f.evidence.slice(0, 3).map((e) => ({ ...e, detail: clip(e.detail, 240) })),
  }));

const summaryLine = (r: FlagReport, issueKey: string): string => {
  const head = `${EMOJI[r.overall]} ${r.overall} for ${issueKey}`;
  if (!r.findings.length) return `${head}: clear to proceed.`;
  const first = r.findings[0];
  const more = r.findings.length > 1 ? ` (+${r.findings.length - 1} more)` : '';
  return `${head}: ${first?.message ?? ''}${first?.requiredAction ? ` Next: ${first.requiredAction}` : ''}${more}`;
};

interface Evaluated { report: FlagReport; decisions: Decision[]; notes: PitNote[]; owners: Owner[]; artifacts: { kind: string; title: string }[] }

/** Loads org context for an intent's scope and runs the flag engine. */
const evaluateIntent = async (intent: Intent, issue: jira.JiraIssue, caller: Caller, site: string, now: string): Promise<Evaluated> => {
  const settings = await store.getSettings();
  const [decisionSet, wip, active, notes, graph] = await Promise.all([
    fetchDecisions(settings.decisionLabel, site),
    jira.inProgress(intent.projectKey, site).catch(() => null),
    store.intentsByStatus(intent.projectKey, 'ACTIVE'),
    store.notesByProject(intent.projectKey),
    issueGraph(caller.cloudId, issue.id),
  ]);
  const live = active.filter((i) => isLive(i, now));
  const raw = evaluate({
    intent,
    activeIntents: live,
    humanWip: wip ?? [],
    decisions: decisionSet.decisions,
    siteUrl: site,
    now,
    contextPartial: decisionSet.partial || graph.partial || wip === null,
  });
  const report: FlagReport = { ...raw, findings: await redactFor(raw.findings, site) };

  const relevantDecisions = decisionSet.decisions.filter((d) => d.status === 'ACTIVE' && hasOverlap(overlap(intent.scope, d.appliesTo)));
  const ownerEntries = [
    ...(issue.assigneeAccountId ? [{ accountId: issue.assigneeAccountId, role: `Assignee of ${issue.key}`, source: 'jira' as const }] : []),
    ...relevantDecisions.flatMap((d) => d.owners.map((o) => ({ accountId: o, role: `Owner of "${clip(d.title, 60)}"`, source: 'confluence' as const }))),
  ];
  const { owners, partial } = await buildOwners(ownerEntries);
  const named = (text: string) => owners.reduce((t, o) => (o.name ? t.split(o.accountId).join(o.name) : t), text);
  const findings = report.findings.map((f) => ({ ...f, message: named(f.message), requiredAction: f.requiredAction && named(f.requiredAction) }));
  return {
    report: { ...report, findings, contextPartial: report.contextPartial || partial },
    decisions: relevantDecisions,
    notes: relevantNotes(notes, intent.scope),
    owners,
    artifacts: graph.artifacts.map((a) => ({ kind: a.kind, title: a.title })),
  };
};

const view = (intent: Intent, ev: Evaluated) => ({
  ok: true as const,
  intentId: intent.id,
  issueKey: intent.issueKey,
  flag: ev.report.overall,
  summary: summaryLine(ev.report, intent.issueKey),
  findings: trimFindings(ev.report.findings),
  decisions: ev.decisions.slice(0, 5).map(decisionSummary),
  owners: ev.owners.slice(0, 8),
  pitNotes: ev.notes.map(noteSummary),
  linkedWork: ev.artifacts.slice(0, 5),
  scope: intent.scope,
  contextPartial: ev.report.contextPartial,
  leaseExpiresAt: intent.leaseExpiresAt,
});

// ---------- tools ----------

export const checkin = async (raw: unknown, caller: Caller) => {
  const input = parse(CheckinInput, raw);
  const site = await siteUrl();
  const issue = await requireIssue(input.issueKey, site);
  const settings = await store.getSettings();
  const now = nowIso();
  const names = await jira.userNames([caller.accountId]);
  const scope: Scope = normScope({
    // Agents often omit components; the issue's own components are the honest default.
    components: input.components.length ? input.components : issue.components,
    paths: input.paths,
    contracts: input.contracts,
    issueKeys: [issue.key, ...issue.relatedKeys],
  });
  const draft: Intent = {
    id: randomUUID(),
    siteId: caller.cloudId,
    issueKey: issue.key,
    projectKey: issue.projectKey,
    actor: { kind: 'agent', agentName: input.agentName.toLowerCase(), accountId: caller.accountId, displayName: names[caller.accountId] },
    plan: input.plan,
    scope,
    assumptions: input.assumptions,
    acknowledgedDecisionIds: input.acknowledgedDecisionIds,
    priority: issue.priority,
    status: 'ACTIVE',
    flag: 'GREEN',
    flagReport: { overall: 'GREEN', findings: [], contextPartial: false, generatedAt: now },
    flagHistory: [],
    createdAt: now,
    lastCheckedAt: now,
    leaseExpiresAt: addHours(now, settings.leaseHours),
  };
  const ev = await evaluateIntent(draft, issue, caller, site, now);
  const intent: Intent = { ...draft, flag: ev.report.overall, flagReport: ev.report, flagHistory: [{ at: now, flag: ev.report.overall }] };
  await store.putIntent(intent);
  return view(intent, ev);
};

export const reevaluate = async (raw: unknown, caller: Caller) => {
  const input = parse(FlagsInput, raw);
  const existing = await requireOwnIntent(input.intentId, caller);
  if (existing.status !== 'ACTIVE') {
    throw new PitwallError('CONFLICT', `Check-in is ${existing.status}.`, 'Call pitwall-checkin again to start a new check-in.');
  }
  const site = await siteUrl();
  const issue = await requireIssue(existing.issueKey, site);
  const settings = await store.getSettings();
  const now = nowIso();
  const updated: Intent = {
    ...existing,
    plan: input.plan ?? existing.plan,
    scope: normScope({
      components: input.components ?? existing.scope.components,
      paths: input.paths ?? existing.scope.paths,
      contracts: input.contracts ?? existing.scope.contracts,
      issueKeys: existing.scope.issueKeys,
    }),
    assumptions: input.assumptions ?? existing.assumptions,
    acknowledgedDecisionIds: [...new Set([...existing.acknowledgedDecisionIds, ...(input.acknowledgedDecisionIds ?? [])])],
  };
  // lastCheckedAt stays at the previous check-in while evaluating, so edits to cited decisions since then are caught.
  const ev = await evaluateIntent(updated, issue, caller, site, now);
  const final: Intent = {
    ...updated,
    flag: ev.report.overall,
    flagReport: ev.report,
    flagHistory: [...existing.flagHistory, { at: now, flag: ev.report.overall }].slice(-20),
    lastCheckedAt: now,
    leaseExpiresAt: addHours(now, settings.leaseHours),
  };
  await store.putIntent(final);
  return view(final, ev);
};

export const debrief = async (raw: unknown, caller: Caller) => {
  const input = parse(DebriefInput, raw);
  const intent = await requireOwnIntent(input.intentId, caller);
  const existing = await store.getDebrief(intent.id);
  if (existing) return { ok: true as const, alreadyRecorded: true, intentId: intent.id, debrief: existing, commentPosted: false, pitNotesUpdated: 0 };

  const now = nowIso();
  const record: store.StoredDebrief = {
    intentId: intent.id,
    projectKey: intent.projectKey,
    issueKey: intent.issueKey,
    summary: input.summary,
    outcome: input.outcome,
    decisionsUsed: input.decisionsUsed,
    links: input.links,
    lessons: input.lessons,
    createdAt: now,
  };
  const site = await siteUrl();
  const settings = await store.getSettings();
  const decisions = await fetchDecisions(settings.decisionLabel, site);
  const titles = Object.fromEntries(decisions.decisions.map((d) => [d.id, d.title]));
  await store.putDebrief(record);
  await store.putIntent({ ...intent, status: 'DONE' });
  const commentPosted = await jira.addComment(intent.issueKey, provenanceComment(intent, record, titles)).catch(() => false);
  const changed = curate({
    notes: await store.notesByProject(intent.projectKey),
    lessons: input.lessons,
    scope: intent.scope,
    projectKey: intent.projectKey,
    intentId: intent.id,
    now,
    newId: randomUUID,
  });
  await Promise.all(changed.map(store.putNote));
  return {
    ok: true as const,
    alreadyRecorded: false,
    intentId: intent.id,
    issueKey: intent.issueKey,
    outcome: record.outcome,
    commentPosted,
    pitNotesUpdated: changed.length,
    summary: `🏁 Debrief recorded for ${intent.issueKey} (${record.outcome}).${commentPosted ? ' Provenance comment posted.' : ' Could not post the Jira comment; the debrief is still saved.'}`,
  };
};

export const release = async (raw: unknown, caller: Caller) => {
  const { intentId } = parse(IntentIdInput, raw);
  const intent = await requireOwnIntent(intentId, caller);
  if (intent.status !== 'ACTIVE') return { ok: true as const, intentId, status: intent.status, summary: `Check-in was already ${intent.status}.` };
  await store.putIntent({ ...intent, status: 'RELEASED' });
  return { ok: true as const, intentId, status: 'RELEASED', summary: `Released check-in on ${intent.issueKey}.` };
};

export interface ProvenanceEntry { intent: Intent; debrief?: store.StoredDebrief }

export const context = async (raw: unknown, caller: Caller) => {
  const { issueKey } = parse(IssueInput, raw);
  const site = await siteUrl();
  const issue = await requireIssue(issueKey, site);
  const settings = await store.getSettings();
  const now = nowIso();
  const [history, debriefs, decisionSet, notes, graph] = await Promise.all([
    store.intentsByIssue(issue.key, 20),
    store.debriefsByIssue(issue.key, 20),
    fetchDecisions(settings.decisionLabel, site),
    store.notesByProject(issue.projectKey),
    issueGraph(caller.cloudId, issue.id),
  ]);
  const active = history.filter((i) => isLive(i, now));
  const scope = normScope({
    components: [...issue.components, ...active.flatMap((i) => i.scope.components)],
    paths: active.flatMap((i) => i.scope.paths),
    contracts: active.flatMap((i) => i.scope.contracts),
  });
  const decisions = decisionSet.decisions.filter((d) => hasOverlap(overlap(scope, d.appliesTo)));
  const { owners, partial } = await buildOwners([
    ...(issue.assigneeAccountId ? [{ accountId: issue.assigneeAccountId, role: `Assignee of ${issue.key}`, source: 'jira' as const }] : []),
    ...decisions.filter((d) => d.status === 'ACTIVE').flatMap((d) => d.owners.map((o) => ({ accountId: o, role: `Owner of "${clip(d.title, 60)}"`, source: 'confluence' as const }))),
  ]);
  const byIntent = new Map(debriefs.map((d) => [d.intentId, d]));
  const viewerFindings = await Promise.all(active.map((i) => redactFor(i.flagReport.findings, site)));
  return {
    ok: true as const,
    issueKey: issue.key,
    summary: issue.summary,
    activeCheckins: active.map((i, n) => ({ intentId: i.id, actor: i.actor, flag: i.flag, plan: clip(i.plan, 300), scope: i.scope, leaseExpiresAt: i.leaseExpiresAt, findings: trimFindings(viewerFindings[n] ?? [], 3) })),
    decisions: decisions.slice(0, 8).map(decisionSummary),
    owners,
    pitNotes: relevantNotes(notes, scope).map(noteSummary),
    linkedWork: graph.artifacts.slice(0, 8),
    provenance: history.slice(0, 10).map((i) => ({
      intentId: i.id,
      actor: i.actor,
      status: i.status,
      flags: i.flagHistory.map((h) => h.flag),
      createdAt: i.createdAt,
      debrief: byIntent.get(i.id) ? { outcome: byIntent.get(i.id)?.outcome, summary: clip(byIntent.get(i.id)?.summary ?? '', 300), links: byIntent.get(i.id)?.links ?? [] } : undefined,
    })),
    contextPartial: decisionSet.partial || graph.partial || partial,
  };
};

const SEVERITIES: Severity[] = ['RED', 'BLUE', 'YELLOW', 'GREEN'];

export const board = async (raw: unknown) => {
  const { projectKey } = parse(ProjectInput, raw);
  const now = nowIso();
  const dayAgo = new Date(Date.now() - 86_400_000).toISOString();
  const [active, shipped] = await Promise.all([store.intentsByStatus(projectKey, 'ACTIVE'), store.debriefsByProject(projectKey, dayAgo)]);
  const live = active.filter((i) => isLive(i, now));
  const visible = await jira.visibleKeys([
    ...live.map((i) => i.issueKey),
    ...shipped.map((d) => d.issueKey),
    ...live.flatMap((i) => evidenceKeys(i.flagReport.findings.slice(0, 1))),
  ]);
  const site = await siteUrl();
  const card = (i: Intent) => ({
    intentId: i.id,
    issueKey: i.issueKey,
    actor: i.actor,
    flag: i.flag,
    plan: clip(i.plan, 160),
    topFinding: redactEvidence(i.flagReport.findings.slice(0, 1), visible, site)[0]?.message,
    createdAt: i.createdAt,
    leaseExpiresAt: i.leaseExpiresAt,
  });
  const lanes = Object.fromEntries(SEVERITIES.map((s) => [s, live.filter((i) => i.flag === s && visible.has(i.issueKey)).map(card)])) as Record<Severity, ReturnType<typeof card>[]>;
  return {
    ok: true as const,
    projectKey,
    generatedAt: now,
    lanes,
    counts: Object.fromEntries(SEVERITIES.map((s) => [s, lanes[s].length])),
    shippedLast24h: shipped.filter((d) => visible.has(d.issueKey)).map((d) => ({ intentId: d.intentId, issueKey: d.issueKey, outcome: d.outcome, summary: clip(d.summary, 200), createdAt: d.createdAt })),
  };
};

export const standup = async (raw: unknown) => {
  const { projectKey } = parse(ProjectInput, raw);
  const dayAgo = new Date(Date.now() - 86_400_000).toISOString();
  const statuses = ['ACTIVE', 'DONE', 'RELEASED', 'EXPIRED'] as const;
  const [byStatus, debriefs] = await Promise.all([
    Promise.all(statuses.map((s) => store.intentsByStatus(projectKey, s, dayAgo, 200))),
    store.debriefsByProject(projectKey, dayAgo),
  ]);
  const intents = byStatus.flat();
  const visible = await jira.visibleKeys(intents.map((i) => i.issueKey));
  const byIntent = new Map(debriefs.map((d) => [d.intentId, d]));
  const people = new Map<string, { person: string; items: { agent: string; issueKey: string; status: string; flag: Severity; plan: string; outcome?: string; summary?: string }[] }>();
  for (const i of intents.filter((x) => visible.has(x.issueKey))) {
    const key = i.actor.accountId;
    const entry = people.get(key) ?? { person: i.actor.displayName ?? key, items: [] };
    const d = byIntent.get(i.id);
    entry.items.push({ agent: i.actor.agentName ?? 'self', issueKey: i.issueKey, status: i.status, flag: i.flag, plan: clip(i.plan, 160), outcome: d?.outcome, summary: d ? clip(d.summary, 200) : undefined });
    people.set(key, entry);
  }
  return { ok: true as const, projectKey, since: dayAgo, people: [...people.values()] };
};

/** Hourly lease sweep (scheduledTrigger): marks ACTIVE intents with lapsed leases as EXPIRED. */
export const sweepExpired = async (): Promise<number> => {
  const now = nowIso();
  const stale = (await store.allActiveIntents()).filter((i) => i.leaseExpiresAt <= now);
  await Promise.all(stale.map((i) => store.putIntent({ ...i, status: 'EXPIRED' })));
  return stale.length;
};
