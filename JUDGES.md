# Judge map

Where to verify each Codegeist criterion. Every bullet ends with a pointer. The full claim-by-claim audit is in
[docs/judging/CLAIMS.md](docs/judging/CLAIMS.md).

Stage Two has five criteria worth 20% each. Under each heading we quote what judges look for, give a one-line answer,
and then the evidence.

**Fastest look:** [try the real rules engine in your browser](https://pitwall-forge.pages.dev/#try), or [watch the film](https://youtu.be/r20lRZh5BXs) (2:37).

**Fastest check (no Atlassian site needed):** `npm ci && npm run prove` → [docs/judging/PROOF.md](docs/judging/PROOF.md).

## Verify in 5 minutes: claim → code → command

Every command runs from a fresh clone after `npm ci`, with no Atlassian account and no keys. Results were checked on
2026-12-22 against `master`.

| # | Claim | Code | Verify | Status |
| --- | --- | --- | --- | --- |
| 1 | `rovo:mcp` server exposes 5 tools | `manifest.yml` `pitwall-mcp` | `grep -A8 "rovo:mcp" manifest.yml` → checkin, flags, debrief, context, release | Verified |
| 2 | 7 Forge `action` modules back the tools and the Rovo agent | `manifest.yml` `action:`; `src/index.ts:44-50` | `sed -n '/^  action:/,/jira:issuePanel/p' manifest.yml \| grep -c "key: pitwall-"` → 7 | Verified |
| 3 | Deterministic flag engine, 6 rules, no I/O | `src/domain/rules.ts` `evaluate` | `npx vitest run test/domain.test.ts` → 40 passed | Verified |
| 4 | Labelled scenarios match through the real engine | `scripts/prove.ts` | `npm run prove` → 7/8 match (1 listed known miss), 8/9 conflicts flagged, 0 false flags | Verified |
| 5 | Confluence decision pages parsed from a two-column table | `src/data/decisionParser.ts` `parseDecisionPage` | `npx vitest run test/decisionParser.test.ts` → 5 passed | Verified |
| 6 | Teamwork Graph curated queries (dev artifacts, hierarchy, teams) as the user | `src/data/twg.ts` `issueGraph`, `teamsFor` | `grep -nE "requestTeamworkGraph\|jiraWorkItem\|atlassianUserInTeams" src/data/twg.ts` | Verified in code; live RED with `contextPartial: false` on production ([e2e](docs/e2e-claude-code.md)) |
| 7 | Every product call runs as the user | `src/data/*.ts` `api.asUser()` | `grep -rn "asApp" src` → no matches | Verified |
| 8 | Per-viewer redaction on every read | `src/service.ts` `redactEvidence`, `redactFor` | `npx vitest run -t "permission redaction"` → 3 passed; `npx vitest run -t "issue panel redacts"` → 1 passed | Verified with fakes; not tested live with a second user |
| 9 | Only the owner can change a check-in | `src/service.ts` `requireOwnIntent` | `npx vitest run -t "only the owner"` → 1 passed | Verified |
| 10 | Debrief is idempotent and posts one provenance comment | `src/service.ts` `debrief`; `src/domain/provenance.ts` | `npx vitest run -t "debrief is idempotent"` → 1 passed; screenshot [provenance-comment.png](docs/judging/img/provenance-comment.png) | Verified |
| 11 | Hourly lease sweep | `manifest.yml` `scheduledTrigger`; `src/service.ts` `sweepExpired` | `grep -n "interval: hour" manifest.yml`; `npx vitest run -t "lease sweep"` → 1 passed | Verified; `sweep.ok` in production logs |
| 12 | Pit Notes curated incrementally (Jaccard ≥ 0.6) | `src/domain/pitnotes.ts` `curate` | `npx vitest run -t "pit notes"` → 6 passed | Verified |
| 13 | No external egress and no LLM calls | `manifest.yml` (no `permissions.external`) | `grep -rnE "fetch\(\|@forge/llm" src package.json` → no matches | Verified |
| 14 | Real Claude Code drove the flow on a live site | n/a (live run) | [docs/e2e-claude-code.md](docs/e2e-claude-code.md); [issue-panel-red.png](docs/judging/img/issue-panel-red.png), [board-red.png](docs/judging/img/board-red.png) | Verified on development and production |
| 15 | Installs from the share link on a fresh site | n/a (live) | [board-clean-site.png](docs/judging/img/board-clean-site.png), [admin-health.png](docs/judging/img/admin-health.png) | Verified on pitwall-judge.atlassian.net |
| 16 | Race Engineer Rovo agent | `manifest.yml` `rovo:agent`; `prompts/race-engineer.txt` | `grep -A12 "rovo:agent" manifest.yml` | **Partial**: declared and lints clean, not run live (Jira Free has no Rovo) |
| 17 | The guard blocks Claude Code edits and commits without a check-in, and on RED and BLUE | `integrations/claude-code/pitwall-guard.mjs` | `npm run test:guard` → 7 passed | Verified; also live, see [trial/RESULTS.md](trial/RESULTS.md#does-the-block-really-stop-claude-code) |
| 18 | With Pitwall 6 of 6 Claude Code runs followed the team decision; without it 0 of 6 | `trial/run.mjs` | `node trial/report.mjs trial/results/2026-12-22.jsonl` → the tables in [trial/RESULTS.md](trial/RESULTS.md) | Verified; small trial, one conflict we wrote |

The full audit, including claims we removed, is in [docs/judging/CLAIMS.md](docs/judging/CLAIMS.md).

## 1. Technological implementation

> **Judges look for:** a non-trivial app that genuinely works, not a shallow wrapper.
>
> **Our answer:** Pitwall has its own deterministic coordination engine, storage model and permission layer behind 5 MCP
> tools, and it was driven end to end by real Claude Code on production. It does not wrap an LLM or another API.


- `rovo:mcp` server with 5 tools (`pitwall-checkin`, `-flags`, `-debrief`, `-context`, `-release`), each a typed Forge
  `action` whose input is validated with zod. → `manifest.yml:2-10`, `manifest.yml:26-102`, `src/service.ts` (`CheckinInput`, `FlagsInput`, `DebriefInput`)
- A deterministic flag engine: 6 rules in a pure function with no I/O and no LLM. 7 of 8 labelled scenarios match exactly; the eighth is a listed known miss. CI
  regenerates the table. → `src/domain/rules.ts`, `scripts/prove.ts`, [PROOF.md](docs/judging/PROOF.md)
- Teamwork Graph **curated** queries (`jiraWorkItemDevelopmentArtifacts`, `jiraWorkItemHierarchy`,
  `atlassianUserInTeams`) run `asUser`. Jira REST supplies parent and link keys, and every source degrades to
  `contextPartial: true` instead of failing. → `src/data/twg.ts:36-71`, `src/data/jira.ts:50`, `src/service.ts:170`
- Permission filtering: every call is `asUser`. Evidence about issues the **current viewer** can't see is redacted on
  every read (check-in, issue panel, board), including issue keys in message text. Mutating tools are limited to the
  owner. → `src/service.ts` `redactEvidence`/`redactFor`, tests `permission redaction` (`test/pure.test.ts`) and
  `service > issue panel redacts stored findings…` (`test/service.test.ts`)
- Operations: an hourly lease sweep (in our production logs), retries with Retry-After, and structured logs with
  correlation ids. Tests: domain unit tests plus service tests with in-memory fakes (owner checks, re-evaluate merge,
  debrief idempotency, sweep, redaction), all run in CI. → `manifest.yml:126-129`, `test/service.test.ts`,
  [PROOF.md](docs/judging/PROOF.md), `.github/workflows/ci.yml`

## 2. Design

> **Judges look for:** a complete, coherent product.
>
> **Our answer:** one loop (check in → flag → act → debrief → Pit Note) seen from every side: the agent over MCP,
> people in the issue panel and board, admins in the health page, and the team in the provenance comment.


- Issue panel: a live RED check-in with each finding's flag pill (emoji **and** text, never colour alone), evidence
  linked to Confluence and Jira, and a "Next:" step. Below it are governing decisions, owners and provenance.
  → [img/issue-panel-red.png](docs/judging/img/issue-panel-red.png) (production, RACE-1), [img/issue-panel.png](docs/judging/img/issue-panel.png) (after a debrief, with a Pit Note), `src/frontend/issue-panel.tsx`
- Debriefs post a provenance comment, an ADF panel coloured by outcome, with the flag chain and the decisions relied on.
  → [img/provenance-comment.png](docs/judging/img/provenance-comment.png), `src/domain/provenance.ts`
- Board with RED/BLUE/YELLOW/GREEN lanes per project: a card shows issue, agent, person, plan, top finding and lease.
  It auto-refreshes and has explicit empty states. → [img/board-red.png](docs/judging/img/board-red.png) (production), [img/board-clean-site.png](docs/judging/img/board-clean-site.png) (fresh site), `src/frontend/board.tsx`
- Admin page: settings, copy-paste MCP setup, and a health check that states which source is unreachable and why.
  → [img/admin-health.png](docs/judging/img/admin-health.png), `src/frontend/admin.tsx`
- Agent-facing design: every finding has a `requiredAction`, responses are capped (8 findings, 3 evidence items,
  240-character details), and errors are typed with a hint. → `src/service.ts:133-140`, `src/util/errors.ts`

## 3. Potential impact

> **Judges look for:** a credible case for a real problem and audience.
>
> **Our answer:** teams running coding agents on a shared Jira backlog hit decision, contract and overlap conflicts
> that today surface at review. Pitwall surfaces them before code is written, inside tools those teams already use.


- The problem: parallel coding agents each pass their own checks and then collide on shared code, contracts and team
  decisions. Declaring scope up front is what fixes it in the NP-Bench study. → [research.md](docs/submission/research.md) (arXiv 2610.07261)
- The trust gap: 46% of developers said they don't trust AI output accuracy (Stack Overflow 2025). → [research.md](docs/submission/research.md)
- Who it's for: teams running Claude Code, Cursor or Copilot against a shared Jira backlog with Confluence decisions.
  Nothing new to adopt beyond one check-in call. → [integrations/claude-code/AGENTS.md](integrations/claude-code/AGENTS.md)
- Regression coverage of the demo: 8 hand-labelled scenarios through the real engine: 7 match, including 3 that must stay GREEN, and 1 is a listed known miss. CI fails if any
  flag changes. This shows the rules do what we claim. It is not an impact study:
  the "no coordination" baseline is 0 by construction, and the cases are ours. → [PROOF.md](docs/judging/PROOF.md)

## 4. Innovation

> **Judges look for:** novelty.
>
> **Our answer:** coordination happens before the edit, from organisational context (decisions, owners, work in
> progress), with agents accountable to a named person. File-level locks and audit logs can't do this.


- Coordination happens **before** the edit and uses org context: Confluence decisions, Jira work in progress,
  Teamwork Graph owners and teams, and other live check-ins. Tools that only look at files can't see decisions, and
  audit logs only help after the conflict. → `src/service.ts` `evaluateIntent`, [ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Agents and people share one picture. Agents check in over MCP, and every check-in and debrief records the human it
  acts for ("on behalf of"). People's In Progress Jira issues raise `HUMAN_WIP_OVERLAP`, and people see all flags in
  the panel and board. People don't check in themselves yet. → `src/service.ts` `checkin`, `src/domain/rules.ts`
  `wipRules`, `src/domain/provenance.ts`
- The split is deterministic authority vs. probabilistic planning: the agent plans, Pitwall decides the flag
  (after Claim Plane, arXiv 2607.21909). → [research.md](docs/submission/research.md)
- Pit Notes: lessons curated incrementally (after ACE, arXiv 2510.04618). Near-duplicates (Jaccard ≥ 0.6) reinforce
  an existing note instead of being added again. → `src/domain/pitnotes.ts:30`, tests `pit notes` in `test/pure.test.ts`
- Provenance with typed evidence sources (confluence / jira / teamwork-graph / pitwall), after the provenance survey
  arXiv 2606.04990. → `src/domain/types.ts` `Evidence`

## 5. Presentation

> **Judges look for:** how clear the video and pitch are.
>
> **Our answer:** a video that follows one story beat by beat, a pitch where every claim is checkable, and this map.


- [Demo video](https://youtu.be/r20lRZh5BXs) (2:37, under the 3:00 cut-off). Every key point is spoken: problem 0:11 ·
  Pitwall and how a check-in works 0:28 · the four flags 0:50 · a real Claude Code session gets RED 1:02 · rescope to
  YELLOW 1:16 · BLUE and the debrief 1:30 · Pit Note 1:44 · Jira panel and board 1:52 · proof 2:10.
  → [captions](docs/submission/film/captions.srt), [what is real](docs/submission/film/PROVENANCE.md)
- Transcript of the real Claude Code run, including the two bugs it found. → [docs/e2e-claude-code.md](docs/e2e-claude-code.md)

## How Pitwall meets the Codegeist requirements

| Requirement | Where |
| --- | --- |
| Built on Forge | `manifest.yml` (no remotes, no egress); `nodejs26.x` runtime |
| Uses Jira, Confluence, Rovo and Teamwork Graph | Jira REST + UI modules; Confluence decision pages; `rovo:mcp` + `rovo:agent`; `src/data/twg.ts` |
| Category: Apps for Software Teams | Coordination of coding agents and developers on a Jira backlog |
| Bonus track: Best app with Atlassian MCP | `rovo:mcp` module `pitwall-mcp`, driven by real Claude Code ([e2e](docs/e2e-claude-code.md)) |
| Working install link and judge steps | [docs/INSTALL.md](docs/INSTALL.md); clean-site install verified on a fresh site |
| New work in the submission period | `git log` (first commit 2026-12-21) |

## Known limits (stated, not hidden)

- The Race Engineer Rovo agent is declared but untested live: Jira Free has no Rovo. → [DECISIONS #10](docs/DECISIONS.md)
- `rovo:mcp` and Teamwork Graph are Preview platform features.
- Two requested graph scopes are currently unused. → [DECISIONS #11](docs/DECISIONS.md)
- Permission redaction is unit-tested, not tested live with a second user. → [CLAIMS.md](docs/judging/CLAIMS.md)
