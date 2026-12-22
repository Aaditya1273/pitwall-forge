# End-to-end run: Claude Code → Pitwall MCP

Recorded 2026-12-21 on `pitwalls.atlassian.net`, development environment. Claude Code connected over
`https://mcp.atlassian.com/forge/d0910321-ae91-4e85-88ff-3de8c9b93207` with OAuth. Every call below is a real tool
call; responses are trimmed to the fields that matter.

Seed data: Jira project RACE (`scripts/seed-demo.mjs`), RACE-3 (auth) and RACE-5 (gateway, Highest) in progress,
Confluence ADR-007 (Active, page 524289) and ADR-003 (Superseded, page 557057).

## 1. 🔴 RED: the plan contradicts an active decision

`pitwall-checkin` (agent `claude-code`)

```json
{ "issueKey": "RACE-1", "plan": "Implement refresh-token rotation inside the auth service ...",
  "components": "auth", "paths": "services/auth/token/**", "contracts": "api:/v1/tokens",
  "assumptions": "The auth service owns refresh tokens" }
```

```json
{ "intentId": "75a9c683-…", "flag": "RED",
  "findings": [
    { "severity": "RED", "rule": "DECISION_SCOPE_UNACKED",
      "message": "Plan touches scope governed by decision \"ADR-007: Refresh tokens move to the gateway\" (components auth; paths services/auth/token/**; contracts api:/v1/tokens), which has not been acknowledged.",
      "requiredAction": "Read the decision, then re-check in with acknowledgedDecisionIds including \"524289\" ..." },
    { "severity": "YELLOW", "rule": "HUMAN_WIP_OVERLAP", "message": "someone has RACE-3 in progress in auth." } ] }
```

## 2. 🟡 Acknowledge and rescope to the gateway

`pitwall-flags` with `acknowledgedDecisionIds: 524289`, `components: gateway`,
`paths: services/gateway/token/rotation/**`. RED clears. YELLOW remains because a human has RACE-5 in progress in
`gateway`.

## 3. 🟡 A second agent overlaps

`pitwall-checkin` (agent `cursor`) on RACE-2 (High), `paths: services/gateway/token/**`, `contracts: api:/v1/tokens`,
ADR-007 acknowledged:

```json
{ "flag": "YELLOW", "findings": [
  { "rule": "ACTIVE_INTENT_OVERLAP",
    "message": "claude-code (for Aaditya) is working on overlapping scope (components gateway; paths services/gateway/token/** ↔ services/gateway/token/rotation/**; contracts api:/v1/tokens)." } ] }
```

## 4. 🔵 BLUE: yield on the shared contract

`pitwall-flags` for claude-code's RACE-1 (Medium) with an updated plan:

```json
{ "flag": "BLUE", "findings": [
  { "rule": "CONTRACT_YIELD",
    "message": "cursor (for Aaditya) is changing contract api:/v1/tokens with higher priority; theirs lands first.",
    "requiredAction": "Wait for RACE-2 to land, or rescope to avoid api:/v1/tokens." } ] }
```

## 5. 🏁 Debrief, provenance and Pit Note

`pitwall-debrief` for cursor's intent, `outcome: SHIPPED`, `decisionsUsed: 524289`, with one lesson:

```json
{ "outcome": "SHIPPED", "commentPosted": true, "pitNotesUpdated": 1 }
```

A provenance comment was posted on RACE-2. Re-evaluating claude-code: BLUE clears (cursor's intent is DONE), and
the lesson now comes back as a Pit Note:

```json
{ "flag": "YELLOW", "pitNotes": [ { "lesson": "Token endpoints live in services/gateway/token; never add refresh-token logic to the auth service (ADR-007)", "helpfulCount": 1 } ] }
```

`pitwall-context RACE-1` shows the full flag chain for the intent: `RED → YELLOW → GREEN → BLUE → YELLOW`. The
GREEN step came from a bug found during this run (see below).

## Bugs this run found (both fixed, tested and redeployed)

1. **Re-evaluate wiped scope.** `list()` had `.default([])`, so omitted fields parsed as `[]` and replaced the
   stored scope. Re-evaluate now uses `optionalList()`, and a test covers it. `pitwall-flags` also accepts `plan`;
   before, overlap evidence showed the stale auth-service plan.
2. **TWG field mismatch.** `JiraWorkItem` has `key`/`summary`, not `title`, so every `issueGraph` query failed
   validation and set `contextPartial: true`. After the fix, `pitwall-context RACE-5` returns `contextPartial: false`.

## Production check (2026-12-22)

After enabling tools on the production install, `pitwall-checkin` on RACE-1 through the production MCP tools returned
🔴 RED from ADR-007 with `contextPartial: false`; the required action names the owner ("ask Aaditya") rather than an
account id. The check-in was then released with `pitwall-release`. The hourly sweep was confirmed in logs
(`sweep.ok`, `expired: 1` at 20:32 UTC after the dev check-in's lease ran out).
