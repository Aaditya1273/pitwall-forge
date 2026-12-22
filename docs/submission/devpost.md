# Pitwall

**Tagline (≤ 60 chars):** Race control for humans and AI agents in Jira

**Links:** [Repo](https://github.com/Aaditya1273/pitwall-forge) · [Judge map](https://github.com/Aaditya1273/pitwall-forge/blob/master/JUDGES.md) ·
[Proof](https://github.com/Aaditya1273/pitwall-forge/blob/master/docs/judging/PROOF.md) ·
[Install](https://github.com/Aaditya1273/pitwall-forge/blob/master/docs/INSTALL.md)

## Judging criteria at a glance

- **Technological implementation:** a `rovo:mcp` server with 5 tools; a deterministic 6-rule engine; Teamwork Graph
  curated queries; `asUser` permission filtering with redaction; an hourly lease sweep; 64 unit tests in CI.
- **Design:** a Jira issue panel, flag board, admin health page and provenance comments. Flags always show emoji plus
  text.
- **Potential impact:** on our 7 labelled scenarios, 8 of 8 conflict findings surface before work starts (0 without a
  pre-work check), with 0 false flags. Reproduce with `npm run prove`.
- **Innovation:** pre-work coordination from org context (decisions, work in progress, owners) for humans and agents
  alike.
- **Presentation:** a demo video, a judge map with file pointers, a claim audit, and a real Claude Code transcript.

## Inspiration

Coding agents can't see each other, the team's decisions, or the human work in progress next to them. Research on
parallel coding agents (arXiv 2610.07261) shows agents that each pass their own tests and still fail together, and
that declaring scope up front fixes it. The Stack Overflow 2025 survey found 46% of developers don't trust the
accuracy of AI output. A pit wall sees the whole track and shows flags; we built that for Jira.

## What it does

An agent calls **`pitwall-checkin`** over Atlassian's MCP gateway before editing code for a Jira issue. It sends its
plan and scope: components, file globs, API contracts and assumptions. Pitwall returns a flag with evidence links and
a `requiredAction`:

- 🔴 **RED**: the scope touches an Active Confluence decision you haven't acknowledged, or an assumption relies on a
  superseded or changed decision.
- 🔵 **BLUE**: a higher-priority check-in changes the same contract, so you yield.
- 🟡 **YELLOW**: overlap with another check-in, the same issue, or a human's In Progress issue.
- 🟢 **GREEN**: clear.

`pitwall-flags` re-evaluates after the agent rescopes or acknowledges a decision, and `pitwall-release` drops a
check-in. `pitwall-debrief` posts a provenance comment on the issue (actor, on whose behalf, plan, flag chain,
decisions relied on, lessons). The lessons are curated into **Pit Notes**, which the next agent in that scope
receives. `pitwall-context` is a read-only view of all of this.

People see the same data in Jira: an issue panel, a RED/BLUE/YELLOW/GREEN board, and an admin page with health checks.

## How we built it

- **Forge modules:** `rovo:mcp` (`pitwall-mcp`, 5 tools); 7 `action`s; `rovo:agent` (Race Engineer);
  `jira:issuePanel`; `jira:globalPage`; `jira:adminPage`; an hourly `scheduledTrigger`; and KVS custom entities
  (`intent`, `debrief`, `pitnote`) with indexes. UI Kit (`render: native`) throughout.
- **Flag engine:** `src/domain/rules.ts` is a pure TypeScript function with 6 rules, no I/O and no LLM. Every flag is
  reproducible.
- **Teamwork Graph curated queries**, run as the user:
  - `jiraWorkItemDevelopmentArtifacts` returns linked PRs and repos.
  - `jiraWorkItemHierarchy` (`PARENT`, `BLOCKED_BY`) returns parent and blocker issues.
  - `atlassianUserInTeams` returns decision owners' teams.

  Any failed source degrades to `contextPartial: true` instead of an error.
- **Confluence:** decisions are pages labelled `pitwall-decision` with a two-column table (Decision, Status, Owners,
  Components, Paths, Contracts), found by CQL.
- **Security:** every call is `api.asUser()`. Check-ins on issues you can't view are redacted, including their keys in
  message text. Mutating tools only work on your own check-ins. There is no `external.fetch` egress.
- **Proof:** `npm run prove` replays 7 hand-labelled scenarios mirroring the demo through the real engine, writes
  `docs/judging/PROOF.md`, and CI fails if the table changes. Unit tests: 64. `src/domain` line coverage: 99.35%.

## Challenges

- **Live testing with real Claude Code found two bugs.**
  - Re-evaluating with no fields wiped a check-in's scope, because a zod `.default([])` made "omitted" look like
    "cleared". That turned a RED situation GREEN.
  - Our Teamwork Graph query used a field (`title`) that `JiraWorkItem` doesn't have, so every graph lookup was
    silently partial.

  Both are fixed, tested and redeployed.
- **The claim audit for this submission found two gaps.**
  - The TWG hierarchy result was fetched but never shown. It now appears under Linked work.
  - Two requested graph scopes are unused. They're documented rather than removed, to avoid re-consent before the
    deadline.

## Accomplishments

- Real Claude Code drove RED → YELLOW → BLUE → debrief → Pit Note on a live site. Production MCP tools return RED
  from a live Confluence decision.
- The app installs from a share link on a fresh site with no manual steps beyond enabling MCP tools.

## What we learned

In our run, the RED finding's `requiredAction` (acknowledge decision `524289` or ask its owner) gave the agent
everything it needed to rescope and re-check in one step. The hard part is grounding: decisions need to be machine-readable, and every signal
needs a source link a human can check.

## What's next

- Enforce RED at merge time through Bitbucket or GitHub checks.
- Derive path overlap from real diff history instead of glob heuristics.
- A Confluence template so writing a machine-readable decision takes one click.
- Remove the two unused graph scopes.

## Limitations

- The Race Engineer Rovo agent is declared but untested live. Our sites are on Jira Free, which has no Rovo.
- `rovo:mcp` and Teamwork Graph are Preview features.
- Permission redaction is unit-tested but hasn't been tested live with a second user.
- The proof numbers come from our labelled scenarios, not field data.

## Built with

Atlassian Forge · Rovo MCP (`rovo:mcp`) · Rovo agents · Teamwork Graph · Forge KVS · UI Kit · Jira REST ·
Confluence REST · TypeScript · zod · Vitest · Claude Code
