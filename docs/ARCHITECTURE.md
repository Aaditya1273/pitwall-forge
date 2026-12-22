# Architecture

```mermaid
flowchart LR
  subgraph Clients
    CC[Claude Code / Cursor<br/>MCP client]
    RE[Race Engineer<br/>Rovo agent]
    UI[Issue panel · Board · Admin<br/>UI Kit]
  end
  CC -- OAuth 2.1 --> GW[Atlassian MCP gateway<br/>rovo:mcp]
  GW --> ACT[Forge actions<br/>checkin · flags · debrief · context · release]
  RE --> ACT2[Forge actions<br/>context · boardSummary · standup]
  UI --> RES[UI resolver]
  ACT & ACT2 & RES --> SVC[service.ts<br/>zod validation · permission checks · redaction]
  SVC --> ENG[rules.ts<br/>pure, deterministic flag engine]
  SVC --> PN[pitnotes.ts · provenance.ts]
  SVC -- asUser --> JIRA[(Jira REST<br/>issue, JQL, comments)]
  SVC -- asUser --> CONF[(Confluence<br/>CQL by label + v2 page body)]
  SVC -- asUser --> TWG[(Teamwork Graph<br/>curated queries)]
  SVC --> KVS[(Forge KVS entities<br/>intent · debrief · pitnote)]
  CRON[scheduledTrigger hourly] --> SWEEP[expire leases] --> KVS
```

## Flow of a check-in

1. `pitwall-checkin` → the `action()` wrapper in `src/index.ts` resolves the caller (`context.accountId`) and cloudId,
   adds a correlation id, and converts any error into a typed `{ok:false, code, message, hint}`.
2. `service.checkin` validates input with zod, loads the issue **as the user** (no access means `NOT_FOUND`), and
   defaults components to the issue's components.
3. `evaluateIntent` gathers, in parallel: decision pages (Confluence CQL), In Progress issues (JQL), live intents
   (KVS), pit notes (KVS), and the issue's graph (Teamwork Graph curated queries: linked PRs/repos and parent/blocker issues, shown as Linked work; teams of
   owners). Related issue keys for the scope come from the Jira issue's parent and links (REST).
4. `rules.evaluate` is a pure function over that input with no I/O. Measured coverage of `src/domain/` is in
   [judging/PROOF.md](judging/PROOF.md) (`npm run prove`).
5. The result is redacted, size-capped and stored with a lease (default 4 h) and a flag history.

## Data model (KVS custom entities)

| Entity | Key | Indexes | Holds |
|---|---|---|---|
| `intent` | uuid | `by-project-status`, `by-issue`, `by-status` (range `createdAt`) | actor, plan, scope, assumptions, acks, priority, flag report, flag history, lease |
| `debrief` | intent id | `by-project`, `by-issue` | outcome, summary, decisions used, links, lessons |
| `pitnote` | uuid | `by-project` (range `updatedAt`) | lesson, scope, helpfulCount, source intents |
| key `settings` | n/a | n/a | decision label, lease hours, cached site URL |

Scope = `{components, paths (globs), contracts, issueKeys}`, normalised. Path overlap is a glob heuristic (picomatch
plus static-prefix containment).

## Permissions and privacy

- Every product call uses `api.asUser()`, so Jira, Confluence and Teamwork Graph results are filtered by the caller's
  own permissions.
- Check-ins from other people on issues the caller can't view are **redacted** to "Work on an issue you cannot view".
  Their issue key is also scrubbed from finding text. The flag still reflects the conflict, and the other actor's
  name and the overlapping scope stay visible so you know whom to ask; titles, plans and issue keys do not leak.
- `pitwall-flags`, `pitwall-debrief` and `pitwall-release` only work on the caller's own check-ins (`FORBIDDEN`
  otherwise).
- Admin resolvers check `moduleKey === 'pitwall-admin'`.
- No LLM calls and no external egress: the manifest declares no `external.fetch`. Agents bring their own model; Pitwall
  stays deterministic and auditable.

## Limits and degradation

- Actions: 55 s budget. Teamwork Graph calls have an 8 s timeout; Jira/Confluence retry 429/5xx up to 3 times
  (honouring `Retry-After` ≤ 4 s).
- Payloads are capped (8 findings, 3 evidence items each, 240-character details) to stay far below the 1 MB MCP limit
  and keep agent context small.
- Any failed source sets `contextPartial: true` instead of failing the call. Flags are computed on what loaded, and
  the agent is told.
- Decision search reads up to 50 labelled pages; KVS listing reads up to 10 pages per query.
