# Pitwall: race control for people and AI agents in Jira

**Tagline:** Agents check in before they touch code. Pitwall flags conflicts with decisions, teammates and other
agents, then records what they relied on.

## Inspiration

Teams now run several coding agents next to the humans on one backlog, and the agents are blind to each other and to
the team. One rewrites the auth service to own refresh tokens three weeks after an ADR moved them to the gateway.
Another changes `/v1/tokens` while a higher-priority ticket is versioning it. Nobody knows until the merge, and
afterwards nobody can tell which decision the agent relied on. The Stack Overflow 2025 survey puts distrust of AI
output at 46%. We think much of that comes from agents acting without the team's context.

Motor racing solved a version of this: drivers can't see the whole track, so the pit wall watches it and shows flags.

## What it does

Before an agent edits code for a Jira issue, it calls **`pitwall-checkin`** over Atlassian's MCP gateway with its plan
and scope (components, file globs, API contracts, assumptions). Pitwall reads Jira, Confluence decision pages,
Teamwork Graph and every other live check-in, and returns a flag with evidence:

- 🔴 **RED**: the plan touches an Active decision you haven't acknowledged, or relies on a superseded one.
- 🔵 **BLUE**: a higher-priority check-in is changing the same contract. Yield.
- 🟡 **YELLOW**: overlap with another agent's or a human's in-progress work.
- 🟢 **GREEN**: clear.

When the work is done, **`pitwall-debrief`** posts a provenance panel on the issue (who, on whose behalf, plan, flag
chain, decisions relied on, links, lessons) and curates the lessons into **Pit Notes** that the next agent in that
scope gets back automatically.

Humans get the same picture in Jira: an issue panel, a RED/BLUE/YELLOW/GREEN board per project, and the **Race
Engineer** Rovo agent ("What's flagged red?", "Write today's standup").

## How we built it

- Forge: `rovo:mcp` + 7 `action`s, `rovo:agent`, UI Kit issue panel / global page / admin page, KVS custom entities
  with indexes, and an hourly lease sweep.
- A pure TypeScript rules engine with 6 rules, fully unit-tested. No LLM in the flag path, so every flag is
  reproducible and explainable.
- Confluence ADRs parsed from a simple two-column table; Teamwork Graph curated queries for linked PRs, parent and
  blockers, and owners' teams.
- Everything runs `asUser`, and check-ins on issues you can't view are redacted.
- Pit Note curation follows ACE (arXiv 2510.04618): incremental merge of near-duplicates instead of rewriting.

## Challenges

- **Live testing found two real bugs.** Driving Pitwall from real Claude Code showed that re-evaluating with no fields
  wiped a check-in's scope (a zod `.default([])` made omitted look like "cleared"), turning a RED situation GREEN.
  It also showed that our Teamwork Graph query used a field `JiraWorkItem` doesn't have, so every graph lookup was
  silently partial. Both are fixed, tested and redeployed, and documented in DECISIONS.md.
- Teamwork Graph for new apps means curated queries only, so we built around what the API reference guarantees and
  made every graph failure degrade to `contextPartial` rather than an error.
- Keeping agent responses small (finding/evidence caps) while still useful.

## Accomplishments

- A full RED → YELLOW → BLUE → debrief → Pit Note loop driven by a real coding agent on a live Jira/Confluence site.
- Deterministic, permission-aware coordination with zero external egress.

## What we learned

Agents follow structured flags with a `requiredAction` reliably. The hard part is grounding: decisions must be
machine-readable, and every signal needs a source link a human can check.

## What's next

- Git-host enforcement (block merges on RED) via Bitbucket/GitHub checks.
- Learned path-overlap from real diff history instead of glob heuristics.
- Decision templates for Confluence so writing a machine-readable ADR takes one click.

## Built with

Atlassian Forge · Rovo MCP · Rovo agents · Teamwork Graph · Forge KVS · UI Kit · Jira REST · Confluence REST ·
TypeScript · zod · Vitest · Claude Code
