# Claim audit

Every factual claim in README.md, JUDGES.md, docs/*.md and docs/submission/*.md, with the evidence a reviewer can
check. Line numbers refer to commit `HEAD` of `master`.

✅ verified · ⚠️ partial (stated with its limit) · ❌ unsupported (claim removed or rewritten, noted in the last column)

## Platform and modules

| Claim | Evidence | Status |
| --- | --- | --- |
| Built 100% on Forge; no Forge Remote | `manifest.yml` has no `remotes:` or `endpoint` entries | ✅ |
| `rovo:mcp` module exposes 5 tools: checkin, flags, debrief, context, release | `manifest.yml:2-10` | ✅ |
| 7 `action` modules (the 5 MCP tools plus `pitwall-board-summary`, `pitwall-standup`) | `manifest.yml:26-102`; handlers `src/index.ts:44-50` | ✅ |
| `rovo:agent` Race Engineer uses context, board summary and standup actions | `manifest.yml:12-24`, prompt `prompts/race-engineer.txt` | ✅ declared, ⚠️ not exercised live: the demo sites are on Jira Free, which has no Rovo (DECISIONS #10) |
| UI Kit issue panel, global page (board), admin page | `manifest.yml:104-124`; `src/frontend/{issue-panel,board,admin}.tsx` | ✅ screenshots in `docs/judging/img/` |
| Hourly lease-expiry sweep | `manifest.yml:126-129` (`interval: hour`); `src/index.ts:116`; `src/service.ts:441` | ✅ production and development logs show `sweep.ok` every hour, `expired: 1` at 2026-12-21T20:32Z (`docs/e2e-claude-code.md`) |
| Forge KVS custom entities with indexes | `manifest.yml:194-233`; queries in `src/data/store.ts` | ✅ |
| Multi-product: Jira required, Confluence optional | `manifest.yml` `app.compatibility` | ✅ |

## Flag engine

| Claim | Evidence | Status |
| --- | --- | --- |
| 6 rules: DECISION_SCOPE_UNACKED, ASSUMPTION_SUPERSEDED, CONTRACT_YIELD, ACTIVE_INTENT_OVERLAP, SAME_ISSUE_PARALLEL, HUMAN_WIP_OVERLAP | `src/domain/types.ts` `RuleId`; `src/domain/rules.ts` | ✅ |
| Deterministic, pure function with no I/O | `src/domain/rules.ts` imports only `./scope`, `./severity`, `./types` | ✅ |
| Overall flag is the worst finding (RED > BLUE > YELLOW > GREEN) | `src/domain/severity.ts`; test `severity > orders GREEN < YELLOW < BLUE < RED` | ✅ |
| Every finding carries evidence and a required action | `src/domain/rules.ts` (all six `findings.push`) | ✅ |
| Expired leases and the caller's own check-in are ignored | `isLive` and `o.id !== intent.id` in `rules.ts`; tests `ignores self…`; `npm run prove` scenarios 5–6 | ✅ |
| Labelled scenarios: 8 of 8 conflict findings surfaced before work, 0 false flags | `npm run prove` → `docs/judging/PROOF.md` (CI fails if it drifts) | ✅ numbers describe our 7 hand-labelled scenarios only |
| Domain coverage ~98% | `npm run prove` writes the measured figures to PROOF.md (lines 99.35%, branches 98.01%) | ✅ (README/ARCHITECTURE now point to PROOF.md instead of "~98%") |
| "Fully unit-tested" rules engine | Measured coverage above | ❌ wording removed; replaced by the measured numbers |

## Data sources and Teamwork Graph

| Claim | Evidence | Status |
| --- | --- | --- |
| All product calls run as the user (`api.asUser()`) | `src/data/jira.ts`, `confluence.ts`, `twg.ts:20`; no `asApp` anywhere in `src/` | ✅ |
| Teamwork Graph via **curated** queries (not persisted Cypher) | `src/data/twg.ts:36-44` (`jiraWorkItemDevelopmentArtifacts`, `jiraWorkItemHierarchy`), `twg.ts:66-71` (`atlassianUserInTeams`) | ✅; "persisted queries" wording ❌ removed: Pitwall uses curated queries |
| TWG development artifacts (PRs, repos) appear as "Linked work" | `twg.ts` `issueGraph` → `service.ts` `artifacts`/`linkedWork` → `issue-panel.tsx` | ✅ (none exist on the demo site, so the section is empty there) |
| TWG hierarchy (parent, blockers) appears as "Linked work" | `twg.ts` `issueGraph` `related` → `kind: 'Related issue'` | ✅ since commit "Show TWG parent and blockers"; before that the result was fetched but unused. Not yet seen live (no RACE issue has a parent or blocker) |
| Related issue keys added to the check-in scope | `src/data/jira.ts:50` (parent + issue links via **Jira REST**) → `service.ts:222` | ✅ via Jira REST. The old claim that this comes from TWG ❌ was corrected |
| TWG teams shown for owners, tagged "via Teamwork Graph" | `service.ts` `buildOwners`; `issue-panel.tsx:89-90` | ⚠️ code path verified; on the demo site the owner belongs to no team, so no tag appears |
| TWG failures degrade to `contextPartial: true` instead of errors | `twg.ts` `run()`; `service.ts:170` | ✅ observed live before the field-name fix (`docs/e2e-claude-code.md`, bug 2) |
| Confluence decisions read from pages labelled `pitwall-decision` | `src/data/confluence.ts:21-32`; parser `src/domain/decisionParser.ts`; 5 parser tests | ✅ live RED from ADR-007 page 524289 |
| Retries on 429/5xx honouring Retry-After ≤ 4 s; TWG timeout 8 s | `src/data/http.ts:12-17`; `twg.ts:20` | ✅ |

## Security and privacy

| Claim | Evidence | Status |
| --- | --- | --- |
| No external egress | `manifest.yml` has no `permissions.external`; no `fetch(` in `src/` | ✅ |
| No LLM calls | no `@forge/llm` or model SDK in `package.json`; no model calls in `src/` | ✅ |
| Check-ins on issues the caller can't view are redacted, including their issue keys in message text | `src/service.ts:97` `redactEvidence`; test `permission redaction > hides evidence and issue keys…` | ✅ unit-tested; ⚠️ not tested live with a second user. The other actor's name and the overlapping scope stay visible by design (so you know whom to ask) |
| Mutating tools only work on the caller's own check-ins | `service.ts:86-90` `requireOwnIntent` | ✅ |
| Admin resolvers only answer from the admin page | `src/index.ts:79` | ✅ |
| Minimal scopes | `manifest.yml:163-176` | ❌ not claimed. `read:graph:page:confluence` and `read:graph:commit:external` are requested but no current query uses them (DECISIONS #11) |

## Live behaviour

| Claim | Evidence | Status |
| --- | --- | --- |
| Real Claude Code drove RED → YELLOW → BLUE → debrief → Pit Note on a live site | `docs/e2e-claude-code.md` (development) | ✅ |
| Production MCP tools return RED from ADR-007 | `docs/e2e-claude-code.md` "Production check" | ✅ |
| Debrief posts a provenance comment | screenshot `docs/judging/img/provenance-comment.png`; `service.ts:309` | ✅ |
| Clean-site install from the share link works | screenshots `img/board-clean-site.png`, `img/admin-health.png` (pitwall-judge.atlassian.net) | ✅ |
| Live runs found two bugs, both fixed | `docs/DECISIONS.md`, commits "Keep scope on re-evaluate", "Fix TWG work item fields" | ✅ |
| "Agents follow structured flags reliably" | one agent (Claude Code) in one session | ❌ removed; now "in our run, Claude Code followed the `requiredAction`" |

## Research citations

| Claim | Evidence | Status |
| --- | --- | --- |
| arXiv 2510.04618 (ACE), 2610.07261, 2607.21909, 2606.04990 exist and say what we cite | checked with the arXiv API on 2026-12-21 (`docs/submission/research.md`) | ✅ |
| Stack Overflow 2025: 46% distrust AI output accuracy | stackoverflow.co press release linked in research.md | ✅ |
| Pit Note near-duplicate threshold is Jaccard ≥ 0.6 | `src/domain/pitnotes.ts:30` | ✅ |
