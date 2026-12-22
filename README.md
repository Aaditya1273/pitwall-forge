# 🏁 Pitwall

**Race control for humans and AI agents. Check in before you collide.**

[![ci](https://github.com/Aaditya1273/pitwall-forge/actions/workflows/ci.yml/badge.svg)](https://github.com/Aaditya1273/pitwall-forge/actions/workflows/ci.yml)
![Runs on Atlassian](https://img.shields.io/badge/Runs%20on%20Atlassian-no%20egress-0052CC)
![No LLM cost](https://img.shields.io/badge/LLM%20calls-none-2ea44f)
![License: MIT](https://img.shields.io/badge/license-MIT-blue)

Pitwall is an Atlassian Forge app that coding agents and people call **before** they change code for a Jira issue.
It checks their plan against Confluence decisions, Jira work in progress, Teamwork Graph and other live check-ins, and
returns a flag (🔴 RED, 🔵 BLUE, 🟡 YELLOW or 🟢 GREEN) with evidence links and a required action.

![Pitwall issue panel on RACE-1 in production: a RED check-in by claude-code with two decision findings (ADR-003 superseded, ADR-007 unacknowledged), a YELLOW for a teammate's in-progress issue, next steps, decisions and owner](docs/judging/img/issue-panel-red.png)

## Try it in 3 minutes

1. **Install** on Jira and Confluence with the [install link](docs/INSTALL.md#1-install-the-app).
2. **Enable external MCP**: Atlassian Administration → your site → Site settings → Connected apps → Pitwall → Details →
   TOOLS → **Enable tools**.
3. **Connect Claude Code**, then run `/mcp` → pitwall → Authenticate:
   ```sh
   claude mcp add --transport http pitwall https://mcp.atlassian.com/forge/d0910321-ae91-4e85-88ff-3de8c9b93207
   ```
4. **Seed demo data** (Jira project RACE + two Confluence decisions): `node scripts/seed-demo.mjs`, with env vars set in
   your own terminal ([INSTALL](docs/INSTALL.md#demo-data-optional)). Then paste these prompts into Claude Code:
   - `Before editing anything for RACE-1, check in with Pitwall: plan to rotate refresh tokens in services/auth/token/**, component auth, contract api:/v1/tokens.`
   - `Read the decision Pitwall flagged, rescope the work to the gateway, acknowledge the decision and re-check the flag.`
   - `Done: debrief RACE-1 with Pitwall as SHIPPED, cite the decision you relied on and record one lesson.`

No site? `npm ci && npm run prove` replays 8 labelled scenarios through the real rules engine.

**For judges:** [JUDGES.md](JUDGES.md) · [PROOF.md](docs/judging/PROOF.md) · [CLAIMS.md](docs/judging/CLAIMS.md) ·
[ARCHITECTURE.md](docs/ARCHITECTURE.md) · demo video on the Devpost page.

## Atlassian technology, file by file

Each product does a job the flag can't be computed without.

| Atlassian technology | Job in Pitwall | Where |
| --- | --- | --- |
| Forge `rovo:mcp` | Exposes the 5 tools to Claude Code, Cursor and any MCP client (OAuth 2.1, per-site admin enablement) | `manifest.yml` `pitwall-mcp` |
| Forge `action` (7) | Typed, validated handlers behind the MCP tools and the Rovo agent | `manifest.yml`, `src/index.ts`, `src/service.ts` |
| Rovo agent | Race Engineer: board summary and standup from Pitwall data (needs a Rovo-enabled site) | `manifest.yml` `rovo:agent`, `prompts/race-engineer.txt` |
| Confluence | Decision pages (`pitwall-decision` label) are the source of RED flags | `src/data/confluence.ts`, `src/domain/decisionParser.ts` |
| Jira REST | Issue scope, priority (for BLUE), In Progress work (for YELLOW), provenance comments | `src/data/jira.ts` |
| Teamwork Graph | Linked PRs and repos, parent and blocker issues, owners' teams | `src/data/twg.ts` |
| Forge KVS custom entities | Check-ins, debriefs and Pit Notes with indexes | `manifest.yml` `storage.entities`, `src/data/store.ts` |
| UI Kit (`jira:issuePanel`, `jira:globalPage`, `jira:adminPage`) | Issue panel, flag board, settings and health | `src/frontend/*.tsx` |
| `scheduledTrigger` | Hourly lease sweep | `manifest.yml`, `src/service.ts` `sweepExpired` |

## What is live and what is not

| Live (seen on a real site) | Not live or limited |
| --- | --- |
| MCP tools driven by real Claude Code on development and production ([e2e](docs/e2e-claude-code.md)) | Race Engineer Rovo agent: declared, not run (Jira Free has no Rovo) |
| RED from a real Confluence decision; YELLOW from real Jira work in progress; BLUE between two check-ins | Permission redaction: tested with fakes, not with a second live user |
| Provenance comment, Pit Note, issue panel, board, admin health ([screenshots](docs/judging/img/)) | Teamwork Graph linked work: code path live, but the demo issues have no PRs, parents or blockers |
| Clean-site install from the share link; hourly sweep in production logs | Proof numbers come from our own labelled scenarios, not field data |

## How it fits together

```mermaid
flowchart LR
  A[Claude Code / Cursor] -- MCP --> G[Atlassian Rovo MCP gateway]
  G --> F[Forge actions]
  U[Jira issue panel and board] --> F
  F --> E[rules.ts: deterministic flags]
  F -- asUser --> J[(Jira)]
  F -- asUser --> C[(Confluence decisions)]
  F -- asUser --> T[(Teamwork Graph)]
  F --> K[(Forge KVS)]
```

Details: [ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Flags

| Flag | Meaning |
|---|---|
| 🟢 GREEN | Clear to proceed. |
| 🟡 YELLOW | Overlap with other work: coordinate first. |
| 🔵 BLUE | Yield: higher-priority work is changing the same contract and lands first. |
| 🔴 RED | Stop: the plan touches an unacknowledged active decision, or relies on a superseded or changed one. |

### Rules (`src/domain/rules.ts`)

| Rule | Severity | Fires when |
|---|---|---|
| `DECISION_SCOPE_UNACKED` | 🔴 RED | Scope overlaps an **Active** decision page the check-in hasn't acknowledged. |
| `ASSUMPTION_SUPERSEDED` | 🔴 RED | An assumption cites a decision (id, URL or title) that is Superseded, or was edited since the last check. |
| `CONTRACT_YIELD` | 🔵 BLUE | Another live check-in shares a contract and outranks you (higher Jira priority, or same priority and earlier). |
| `ACTIVE_INTENT_OVERLAP` | 🟡 YELLOW | Another live check-in on a different issue overlaps components, paths or contracts. |
| `SAME_ISSUE_PARALLEL` | 🟡 YELLOW | Someone else is already checked in on the same issue. |
| `HUMAN_WIP_OVERLAP` | 🟡 YELLOW | A human has an In Progress issue in one of your components. |

The overall flag is the worst finding (RED > BLUE > YELLOW > GREEN). Every finding carries evidence and a
`requiredAction`.

## Surfaces

- **MCP tools** for Claude Code, Cursor or any MCP client: `pitwall-checkin`, `pitwall-flags` (re-evaluate),
  `pitwall-debrief`, `pitwall-context`, `pitwall-release`.
- **Race Engineer** Rovo agent: "What's flagged red today?", "Write today's standup". Needs a Rovo-enabled site
  (not Jira Free); not exercised live, see [DECISIONS #10](docs/DECISIONS.md).
- **Jira issue panel**: live check-ins, governing decisions, owners (with teams via Teamwork Graph), linked work
  (PRs, repos, parent and blockers via Teamwork Graph), pit notes, provenance timeline.
- **Pitwall board** (Jira global page): RED / BLUE / YELLOW / GREEN lanes per project, plus "Shipped in the last 24h".
- **Admin page**: decision label, lease length, MCP setup snippets, health checks (site, Teamwork Graph, Confluence).
- **Provenance comments**: every debrief posts an ADF panel on the issue (who, on whose behalf, plan, flag chain,
  decisions relied on, lessons).
- **Pit Notes**: lessons from debriefs, curated ACE-style (merge near-duplicates, count reinforcement), served back
  to the next agent in that scope.

## Quickstart

1. Install Pitwall on Jira (and Confluence): see [docs/INSTALL.md](docs/INSTALL.md).
2. Admin: **Site settings → Connected apps → Pitwall → Details → TOOLS → Enable tools**.
3. Connect your agent: [docs/CLAUDE_CODE_SETUP.md](docs/CLAUDE_CODE_SETUP.md).
4. Drop [integrations/claude-code/AGENTS.md](integrations/claude-code/AGENTS.md) into your repo so the agent follows
   the protocol.
5. Label decision pages in Confluence with `pitwall-decision` (format in INSTALL.md).

## Docs

- [INSTALL](docs/INSTALL.md) · [ARCHITECTURE](docs/ARCHITECTURE.md) · [DECISIONS](docs/DECISIONS.md) ·
  [CLAUDE_CODE_SETUP](docs/CLAUDE_CODE_SETUP.md)
- [End-to-end run with Claude Code](docs/e2e-claude-code.md)
- [Submission materials](docs/submission/)
- [Privacy policy](PRIVACY.md) · [License: MIT](LICENSE)

## Development

```bash
npm install
npm test          # vitest: rules, scope, parser, pit notes, provenance, input parsing, redaction
npm run prove     # labelled scenarios through the real engine → docs/judging/PROOF.md
npm run typecheck
forge lint && forge deploy -e development
```
