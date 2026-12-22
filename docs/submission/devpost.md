# Pitwall

**Tagline (≤ 60 chars):** Rovo MCP check-ins so coding agents stop colliding

In our demo, Claude Code is about to move refresh-token logic into the auth service for a Jira issue. The team has
decided in Confluence (ADR-007) that tokens belong to the gateway, a teammate has gateway work in progress, and Cursor is changing the
same API contract on a higher-priority ticket. Today all of that surfaces at code review. With **Pitwall**, the agent
checks in over the **Rovo MCP server** before writing code. It gets 🔴 RED citing the Confluence decision and its
owner, plus a next step. It rescopes, and gets 🟡 then 🔵 as it learns about the teammate and the higher-priority work.
**Proof:** real Claude Code ran this on our production site. `npm run prove` replays 8 labelled scenarios. Every
claim has a file and a command in [JUDGES.md](https://github.com/Aaditya1273/pitwall-forge/blob/master/JUDGES.md).

**Try it:** [browser demo](https://aaditya1273.github.io/pitwall-forge/) · [film](https://youtu.be/r20lRZh5BXs) · [install in Jira](https://developer.atlassian.com/console/install/d0910321-ae91-4e85-88ff-3de8c9b93207?signature=AYABeGchC1scMBXYXtj6xNoz1LgAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBgb9Gk5aGrNTNIsLpHU5ixQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDLDJgUBYaugLBUbuAAIBEIA77wi4DJVTGK%2FU2FdShtMR%2Bvqxni4S8OuttHfUfxJ7AdlQotVp56UhqrDZetcyViFYZfqzyJ3KCZa%2BjGQAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgE777NFbzbbYYzFlZlF9xDRAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMVgkY1VzL1O1mbhU4AgEQgDs%2BOO7jGURifDkh7NjFG001csh%2BxT05B8gzYAl18jBqJOYor9YfPYTtA2s%2BXG0VyYM5z4UC1hdrikySEQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAd5S6ocdzQ940yw9f0zXxSUAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzEYH82RQKaIW%2BzKXcCARCAO3%2BqQkt639CwGj0b1JoSxyZyLdAVyZmZQeTTcGkSaIRwAg9Xv8sLuGfV%2F3CI3pnp14v2GxejNX70prWeAgAAAAAMAAAQAAAAAAAAAAAAAAAAANfwHM%2BeZufZ09SGQr77RRj%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADKi3WtZNTyXrwJ0ijPWbe7Ma5%2Bn%2FSSYBCfXKH3mosFVRXrujSH09zdAUgcTw32v1D3Ab04HlC7X1kSNL9EM6ZjvRFc%3D&product=jira&product=confluence) ·
[code](https://github.com/Aaditya1273/pitwall-forge)

## Judging criteria at a glance

- **Technological implementation** (a non-trivial app that genuinely works): its own deterministic 6-rule engine,
  storage model and per-viewer redaction behind 5 `rovo:mcp` tools, driven by real Claude Code on production.
- **Design** (a complete, coherent product): one loop seen by the agent (MCP), people (issue panel, board), admins
  (health page) and the team (provenance comment).
- **Potential impact** (a real problem and audience): conflicts with decisions, contracts and teammates' work, caught
  before code is written, for teams running coding agents on a shared Jira backlog.
- **Innovation** (novelty): coordination before the edit, from organisational context, with agents acting for a named
  person.
- **Presentation:** a 2:37 video, a judge map and a claim audit.

## Inspiration

Research on parallel coding agents (arXiv 2610.07261) shows agents that each pass their own tests and still fail
together, and that declaring scope up front fixes it. 46% of developers say they don't trust the accuracy of AI output
(Stack Overflow 2025). The status quo is file-level locks or code review. Locks can't see team decisions, and review
comes after the work is done. **Pitwall checks a plan against Confluence decisions, Jira work and other agents before
the first edit.**

## What it does

1. **`pitwall-checkin`:** the agent sends its plan, components, file globs, API contracts and assumptions.
2. Pitwall returns a flag with evidence links and a `requiredAction`:
   - 🔴 **RED**: the plan touches an unacknowledged Active decision, or relies on a superseded one.
   - 🔵 **BLUE**: a higher-priority check-in is changing the same contract.
   - 🟡 **YELLOW**: overlap with another check-in or with someone's In Progress issue.
   - 🟢 **GREEN**: clear.
3. **`pitwall-flags`:** re-check after rescoping or acknowledging a decision.
4. **`pitwall-debrief`:** posts a provenance comment on the issue (actor, on whose behalf, flag chain, decisions
   relied on) and curates the lessons into **Pit Notes** for the next agent.
5. People see the same data in a Jira issue panel and a flag board.

## How we built it

All of this was built during the submission period; the first commit is dated 2026-12-21.

- **Forge modules:** `rovo:mcp`; 7 `action`s; `rovo:agent`; `jira:issuePanel`, `jira:globalPage`, `jira:adminPage`
  (UI Kit); an hourly `scheduledTrigger`; and KVS custom entities with indexes.
- **Confluence** decision pages (`pitwall-decision` label) drive RED flags.
- **Jira REST** supplies priority (BLUE), In Progress work (YELLOW) and the provenance comments.
- **Teamwork Graph** curated queries (`jiraWorkItemDevelopmentArtifacts`, `jiraWorkItemHierarchy`,
  `atlassianUserInTeams`) supply linked work and owners' teams. They run as the user and degrade to
  `contextPartial: true` if they fail.
- **Flag engine:** a pure TypeScript function with no I/O and no LLM, so every flag is reproducible.
- **Security:** every call is `api.asUser()`, evidence is redacted for each viewer, and there is no external egress.

## Challenges

- **Live testing with real Claude Code found two bugs.**
  - Re-checking with no fields wiped a check-in's scope, turning a RED situation GREEN.
  - A Teamwork Graph field mismatch made every lookup partial. After the fix, `contextPartial` went from `true` to
    `false` on the same issue.
- **Our adversarial self-review found a permission leak.** Stored findings were redacted only for whoever checked in.
  Redaction now runs for each viewer, with a test.

## Accomplishments

- A full RED → YELLOW → BLUE → debrief → Pit Note loop on a live site. Production returns RED from a real Confluence
  decision.
- A share-link install that works on a fresh site.
- 71 tests and the proof script run in CI.

## What is live and what isn't

- **Live:** MCP tools, the issue panel, board, provenance comments, Pit Notes and the hourly sweep.
- **Not exercised live:**
  - The Race Engineer Rovo agent (Jira Free has no Rovo).
  - Redaction with a second user.
- **Proof numbers:** they come from our own labelled scenarios, not field data.
- **Platform status:** `rovo:mcp` and Teamwork Graph are Preview features.

## What we learned

A `requiredAction` naming the exact decision id let the agent rescope in one step.

## What's next

- Enforce RED at merge time through Bitbucket or GitHub checks.
- A one-click Confluence decision template.
- Human approval of Pit Notes.

## Built with

Atlassian Forge · Rovo MCP · Rovo agents · Teamwork Graph · Jira · Confluence · Forge KVS · UI Kit · TypeScript · zod ·
Vitest · Claude Code

## Custom field: how was the project built or improved during the hackathon?

Pitwall is new. Every commit falls inside the submission period (`git log --reverse`), and nothing was reused from
an earlier project.
