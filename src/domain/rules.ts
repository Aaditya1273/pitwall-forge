/**
 * Deterministic flag engine: six rules over a check-in and its org context, as a pure function with no I/O and
 * no LLM, so every flag is reproducible (see scripts/prove.ts). Severity order: RED > BLUE > YELLOW > GREEN.
 */
import { describeOverlap, hasOverlap, overlap } from './scope';
import { maxSeverity, rank } from './severity';
import type { Decision, Evidence, FlagFinding, FlagReport, Intent, WorkInProgress } from './types';

export interface RuleInput {
  /** The candidate check-in. Its scope must already be normalised. */
  intent: Intent;
  /** Intents currently stored for the project; the engine filters inactive/expired/self. */
  activeIntents: Intent[];
  humanWip: WorkInProgress[];
  decisions: Decision[];
  siteUrl: string;
  now: string;
  contextPartial: boolean;
}

const issueUrl = (siteUrl: string, key: string): string => `${siteUrl.replace(/\/+$/, '')}/browse/${key}`;

const actorLabel = (i: Intent): string =>
  i.actor.kind === 'agent'
    ? `${i.actor.agentName ?? 'agent'}${i.actor.displayName ? ` (for ${i.actor.displayName})` : ''}`
    : (i.actor.displayName ?? 'a teammate');

const intentEvidence = (i: Intent, siteUrl: string, detail: string): Evidence => ({
  kind: 'intent',
  id: i.id,
  title: `${actorLabel(i)} on ${i.issueKey}`,
  url: issueUrl(siteUrl, i.issueKey),
  detail,
  source: 'pitwall',
});

const decisionEvidence = (d: Decision, detail: string): Evidence => ({
  kind: 'decision',
  id: d.id,
  title: d.title,
  url: d.url,
  detail,
  source: 'confluence',
});

export const isLive = (i: Intent, now: string): boolean => i.status === 'ACTIVE' && i.leaseExpiresAt > now;

/** True when `other` should land before `mine`: higher priority, or same priority and checked in first. */
const outranks = (other: Intent, mine: Intent): boolean =>
  other.priority < mine.priority || (other.priority === mine.priority && other.createdAt < mine.createdAt);

/** An assumption references a decision by id, URL or (sufficiently specific) title. */
export const referencesDecision = (assumption: string, d: Decision): boolean => {
  const a = assumption.toLowerCase();
  if (a.includes(d.url.toLowerCase())) return true;
  const id = d.id.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (new RegExp(`(^|[^a-z0-9])${id}([^a-z0-9]|$)`).test(a)) return true;
  const title = d.title.trim().toLowerCase();
  return title.length >= 8 && a.includes(title);
};

const decisionRules = (input: RuleInput): FlagFinding[] => {
  const { intent } = input;
  const findings: FlagFinding[] = [];
  for (const d of input.decisions) {
    const o = overlap(intent.scope, d.appliesTo);
    if (d.status === 'ACTIVE' && hasOverlap(o) && !intent.acknowledgedDecisionIds.includes(d.id)) {
      const owners = d.owners.length ? d.owners.join(', ') : 'the decision owners';
      findings.push({
        severity: 'RED',
        rule: 'DECISION_SCOPE_UNACKED',
        message: `Plan touches scope governed by decision "${d.title}" (${describeOverlap(o)}), which has not been acknowledged.`,
        evidence: [decisionEvidence(d, d.statement)],
        requiredAction: `Read the decision, then re-check in with acknowledgedDecisionIds including "${d.id}", or ask ${owners} to approve a change.`,
      });
    }
    for (const assumption of intent.assumptions) {
      if (!referencesDecision(assumption, d)) continue;
      const superseded = d.status === 'SUPERSEDED';
      // A fresh check-in has lastCheckedAt == now; only re-evaluations can be stale.
      const changedSince = d.updatedAt > intent.lastCheckedAt && intent.lastCheckedAt < input.now;
      if (!superseded && !changedSince) continue;
      findings.push({
        severity: 'RED',
        rule: 'ASSUMPTION_SUPERSEDED',
        message: superseded
          ? `Assumption "${assumption}" relies on decision "${d.title}", which is superseded.`
          : `Assumption "${assumption}" relies on decision "${d.title}", which changed after this check-in.`,
        evidence: [decisionEvidence(d, superseded ? 'Status: Superseded' : `Updated ${d.updatedAt}`)],
        requiredAction: 'Re-read the decision and re-check in with refreshed assumptions.',
      });
    }
  }
  return findings;
};

const intentRules = (input: RuleInput): FlagFinding[] => {
  const { intent, siteUrl } = input;
  const findings: FlagFinding[] = [];
  const others = input.activeIntents.filter((o) => o.id !== intent.id && isLive(o, input.now));
  for (const other of others) {
    const who = actorLabel(other);
    if (other.issueKey === intent.issueKey) {
      findings.push({
        severity: 'YELLOW',
        rule: 'SAME_ISSUE_PARALLEL',
        message: `${who} is already checked in on ${intent.issueKey}.`,
        evidence: [intentEvidence(other, siteUrl, other.plan)],
        requiredAction: `Pick one owner for ${intent.issueKey}, or split the work into separate issues.`,
      });
    }
    const o = overlap(intent.scope, other.scope);
    if (o.contracts.length > 0 && outranks(other, intent)) {
      findings.push({
        severity: 'BLUE',
        rule: 'CONTRACT_YIELD',
        message: `${who} is changing contract ${o.contracts.join(', ')} with higher priority; theirs lands first.`,
        evidence: [intentEvidence(other, siteUrl, other.plan)],
        requiredAction: `Wait for ${other.issueKey} to land, or rescope to avoid ${o.contracts.join(', ')}.`,
      });
    } else if (other.issueKey !== intent.issueKey && hasOverlap(o)) {
      findings.push({
        severity: 'YELLOW',
        rule: 'ACTIVE_INTENT_OVERLAP',
        message: `${who} is working on overlapping scope (${describeOverlap(o)}).`,
        evidence: [intentEvidence(other, siteUrl, other.plan)],
        requiredAction: `Coordinate with ${who} before touching the shared scope.`,
      });
    }
  }
  return findings;
};

const wipRules = (input: RuleInput): FlagFinding[] => {
  const { intent } = input;
  return input.humanWip
    .filter((w) => w.issueKey !== intent.issueKey && w.assigneeAccountId !== intent.actor.accountId)
    .flatMap((w): FlagFinding[] => {
      const shared = w.components.map((c) => c.toLowerCase()).filter((c) => intent.scope.components.includes(c));
      if (!shared.length) return [];
      const who = w.assigneeName ?? 'someone';
      return [
        {
          severity: 'YELLOW',
          rule: 'HUMAN_WIP_OVERLAP',
          message: `${who} has ${w.issueKey} in progress in ${shared.join(', ')}.`,
          evidence: [{ kind: 'issue', id: w.issueKey, title: `${w.issueKey}: ${w.summary}`, url: w.url, detail: `In progress, assigned to ${who}`, source: 'jira' }],
          requiredAction: `Ping ${who} before changing ${shared.join(', ')}.`,
        },
      ];
    });
};

export const evaluate = (input: RuleInput): FlagReport => {
  const findings = [...decisionRules(input), ...intentRules(input), ...wipRules(input)].sort(
    (a, b) => rank(b.severity) - rank(a.severity),
  );
  return {
    overall: maxSeverity(findings.map((f) => f.severity)),
    findings,
    contextPartial: input.contextPartial,
    generatedAt: input.now,
  };
};
