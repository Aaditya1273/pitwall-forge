# Judge map

Where to verify each Codegeist criterion. Every bullet ends with a pointer. The full claim-by-claim audit is in
[docs/judging/CLAIMS.md](docs/judging/CLAIMS.md).

Stage Two has five criteria worth 20% each. Under each heading we quote what judges look for, give a one-line answer,
and then the evidence.

**Fastest check (no Atlassian site needed):** `npm ci && npm run prove` → [docs/judging/PROOF.md](docs/judging/PROOF.md).

## 1. Technological implementation

> **Judges look for:** a non-trivial app that genuinely works, not a shallow wrapper.
>
> **Our answer:** Pitwall has its own deterministic coordination engine, storage model and permission layer behind 5 MCP
> tools, and it was driven end to end by real Claude Code on production. It does not wrap an LLM or another API.


- `rovo:mcp` server with 5 tools (`pitwall-checkin`, `-flags`, `-debrief`, `-context`, `-release`), each a typed Forge
  `action` whose input is validated with zod. → `manifest.yml:2-10`, `manifest.yml:26-102`, `src/service.ts` (`CheckinInput`, `FlagsInput`, `DebriefInput`)
- A deterministic flag engine: 6 rules in a pure function with no I/O and no LLM. 8 labelled scenarios match exactly (one is a documented known miss),
  and CI regenerates the table. → `src/domain/rules.ts`, `scripts/prove.ts`, [PROOF.md](docs/judging/PROOF.md)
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
- Regression coverage of the demo: 8 hand-labelled scenarios, including 3 that must stay GREEN and 1 known miss, all match through the
  real engine, and CI fails if any flag changes. This shows the rules do what we claim. It is not an impact study:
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


- Demo video (≤ 4:30), linked on the Devpost page. Beats: problem 0:00 · ADR in Confluence 0:20 · RED 0:45 ·
  rescope to YELLOW 1:25 · second agent 1:55 · BLUE 2:25 · debrief and provenance 2:50 · Pit Note 3:20 · Jira panel and
  board 3:40 · `npm run prove` 4:00. → [video-script.md](docs/submission/video-script.md)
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
