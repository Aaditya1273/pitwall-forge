export type Severity = 'GREEN' | 'YELLOW' | 'BLUE' | 'RED';

export type RuleId =
  | 'DECISION_SCOPE_UNACKED'
  | 'ASSUMPTION_SUPERSEDED'
  | 'ACTIVE_INTENT_OVERLAP'
  | 'HUMAN_WIP_OVERLAP'
  | 'SAME_ISSUE_PARALLEL'
  | 'CONTRACT_YIELD';

export interface Scope {
  components: string[]; // Jira component names, normalised lowercase
  paths: string[]; // file globs, e.g. "src/auth/**"
  contracts: string[]; // API/contract identifiers, e.g. "api:/v1/tokens"
  issueKeys: string[]; // primary + related
}

export interface Actor {
  kind: 'agent' | 'human';
  agentName?: string;
  accountId: string; // the human on whose behalf the work happens
  displayName?: string;
}

export type IntentStatus = 'ACTIVE' | 'DONE' | 'RELEASED' | 'EXPIRED';

export interface Intent {
  id: string;
  siteId: string;
  issueKey: string;
  projectKey: string;
  actor: Actor;
  plan: string;
  scope: Scope;
  assumptions: string[];
  acknowledgedDecisionIds: string[];
  priority: number; // 1 = highest
  status: IntentStatus;
  flag: Severity;
  flagReport: FlagReport;
  flagHistory: { at: string; flag: Severity }[];
  createdAt: string;
  lastCheckedAt: string;
  leaseExpiresAt: string;
}

export interface Evidence {
  kind: 'intent' | 'decision' | 'issue' | 'owner' | 'pitnote';
  id: string;
  title: string;
  url: string;
  detail: string;
  source?: 'teamwork-graph' | 'jira' | 'confluence' | 'pitwall';
}

export interface FlagFinding {
  severity: Severity;
  rule: RuleId;
  message: string;
  evidence: Evidence[];
  requiredAction?: string;
}

export interface FlagReport {
  overall: Severity;
  findings: FlagFinding[];
  contextPartial: boolean;
  generatedAt: string;
}

export interface Decision {
  id: string; // Confluence page id
  title: string;
  url: string;
  decidedAt: string;
  updatedAt: string;
  owners: string[];
  appliesTo: Scope;
  statement: string;
  status: 'ACTIVE' | 'SUPERSEDED';
}

/** A Jira issue someone is actively working on (status category "In Progress"). */
export interface WorkInProgress {
  issueKey: string;
  summary: string;
  url: string;
  components: string[];
  assigneeAccountId: string | null;
  assigneeName: string | null;
}

export interface Debrief {
  intentId: string;
  summary: string;
  decisionsUsed: string[];
  links: string[];
  lessons: string[];
  outcome: 'SHIPPED' | 'PARTIAL' | 'ABANDONED';
  createdAt: string;
}

export interface PitNote {
  id: string;
  projectKey: string;
  scope: Scope;
  lesson: string;
  sourceIntentIds: string[];
  helpfulCount: number;
  createdAt: string;
  updatedAt: string;
}
