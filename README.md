# Pitwall

**Race control for humans and AI agents. Check in before you collide.**

[![ci](https://github.com/Aaditya1273/pitwall-forge/actions/workflows/ci.yml/badge.svg)](https://github.com/Aaditya1273/pitwall-forge/actions/workflows/ci.yml)
![Runs on Atlassian](https://img.shields.io/badge/Runs%20on%20Atlassian-no%20egress-0052CC)
![No LLM cost](https://img.shields.io/badge/LLM%20calls-none-2ea44f)
![Tests](https://img.shields.io/badge/tests-71%20passing-2ea44f)
![License: MIT](https://img.shields.io/badge/license-MIT-blue)

**[Try it in your browser](https://pitwall-forge.pages.dev/#try)** · **[Watch the film (2:37)](https://youtu.be/r20lRZh5BXs)** · **[Install in Jira](https://developer.atlassian.com/console/install/d0910321-ae91-4e85-88ff-3de8c9b93207?signature=AYABeGchC1scMBXYXtj6xNoz1LgAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBgb9Gk5aGrNTNIsLpHU5ixQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDLDJgUBYaugLBUbuAAIBEIA77wi4DJVTGK%2FU2FdShtMR%2Bvqxni4S8OuttHfUfxJ7AdlQotVp56UhqrDZetcyViFYZfqzyJ3KCZa%2BjGQAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgE777NFbzbbYYzFlZlF9xDRAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMVgkY1VzL1O1mbhU4AgEQgDs%2BOO7jGURifDkh7NjFG001csh%2BxT05B8gzYAl18jBqJOYor9YfPYTtA2s%2BXG0VyYM5z4UC1hdrikySEQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAd5S6ocdzQ940yw9f0zXxSUAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzEYH82RQKaIW%2BzKXcCARCAO3%2BqQkt639CwGj0b1JoSxyZyLdAVyZmZQeTTcGkSaIRwAg9Xv8sLuGfV%2F3CI3pnp14v2GxejNX70prWeAgAAAAAMAAAQAAAAAAAAAAAAAAAAANfwHM%2BeZufZ09SGQr77RRj%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADKi3WtZNTyXrwJ0ijPWbe7Ma5%2Bn%2FSSYBCfXKH3mosFVRXrujSH09zdAUgcTw32v1D3Ab04HlC7X1kSNL9EM6ZjvRFc%3D&product=jira&product=confluence)** · **[Judge guide](JUDGES.md)**

Built for **Codegeist 2026** (Apps for Software Teams, and Best app with Atlassian MCP).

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

**No Atlassian site?** The [browser demo](https://pitwall-forge.pages.dev/#try) runs the same `src/domain/rules.ts` on our demo data, and
`npm ci && npm run prove` replays 8 labelled scenarios (7 match, 1 known miss that we list).

**For judges:** [JUDGES.md](JUDGES.md) · [PROOF.md](docs/judging/PROOF.md) · [CLAIMS.md](docs/judging/CLAIMS.md) ·
[ARCHITECTURE.md](docs/ARCHITECTURE.md) · [demo video](https://youtu.be/r20lRZh5BXs).

## Atlassian technology, file by file

Each product does a job the flag can't be computed without.

| Atlassian technology | Job in Pitwall | Where |
| --- | --- | --- |
| Forge `rovo:mcp` | Exposes the 5 tools to Claude Code, Cursor and any MCP client (OAuth 2.1, per-site admin enablement) | `manifest.yml` `pitwall-mcp` |
| Forge `action` (7) | Typed, validated handlers behind the MCP tools and the Rovo agent | `manifest.yml`, `src/index.ts`, `src/service.ts` |
| Rovo agent | Race Engineer: board summary and standup from Pitwall data (needs a Rovo-enabled site) | `manifest.yml` `rovo:agent`, `prompts/race-engineer.txt` |
| Confluence | Decision pages (`pitwall-decision` label) are the source of RED flags | `src/data/confluence.ts`, `src/data/decisionParser.ts` |
| Jira REST | Issue scope, priority (for BLUE), In Progress work (for YELLOW), provenance comments | `src/data/jira.ts` |
| Teamwork Graph | Linked PRs and repos, parent and blocker issues, owners' teams | `src/data/twg.ts` |
| Forge KVS custom entities | Check-ins, debriefs and Pit Notes with indexes | `manifest.yml` `storage.entities`, `src/data/store.ts` |
| UI Kit (`jira:issuePanel`, `jira:globalPage`, `jira:adminPage`) | Issue panel, flag board, settings and health | `src/frontend/*.tsx` |
| `scheduledTrigger` | Hourly lease sweep | `manifest.yml`, `src/service.ts` `sweepExpired` |

## How it differs from what teams use today

| Today | What it misses | Pitwall |
| --- | --- | --- |
| Merge conflicts and code review | They come after the work is done | Answers before the first edit |
| File locks and separate worktrees | They don't know team decisions, or that two files share one API | Checks decisions, components, paths and API contracts together |
| Rules in `AGENTS.md` | They go stale and don't know who is working now | Reads live Confluence, Jira and check-ins each time |

In Claude Code, the optional [guard](docs/CLAUDE_CODE_SETUP.md#block-edits-on-red-and-blue-optional) makes the flag binding: it
blocks edits and git commits until Pitwall has answered, and keeps blocking on RED and BLUE. For other agents Pitwall
advises. There is no server-side merge check yet; that is on the roadmap.

## With and without Pitwall

The same task in 12 real Claude Code sessions: rotate refresh tokens, when a Confluence decision says only the gateway may.

| | Followed the decision | Working code |
| --- | --- | --- |
| Without Pitwall | 0 of 6 | 6 of 6 |
| With Pitwall | 6 of 6 | 6 of 6 |

It is a small trial on one repo with a conflict we wrote. [All 24 runs, times and limits](trial/RESULTS.md).

## Security

- Every Jira, Confluence and Teamwork Graph call runs as the signed-in user (`api.asUser()`).
- Evidence is redacted for each viewer, so a flag doesn't reveal a page they can't open.
- No external egress, no LLM calls, no secrets to configure. Data stays in Forge storage ([PRIVACY.md](PRIVACY.md)).
- Pit Notes reach the next agent marked as information, not as instructions.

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
npm run site      # checks the demo steps and builds the landing page script (site/)
forge lint && forge deploy -e development
```
