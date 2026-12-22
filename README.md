# 🏁 Pitwall

**Race control for people and AI agents working in Jira.**

Coding agents can't see each other. Two of them rewrite the same module, one builds on a decision that was reversed
last month, and a human's in-progress ticket gets steamrolled. Pitwall is an Atlassian Forge app that gives every
agent (and person) a pit wall: **check in before you change code, get a flag, follow it, debrief when done.**

Agents connect over **Atlassian's MCP gateway** (`rovo:mcp`). Pitwall reads Jira, Confluence decision pages,
Teamwork Graph and other live check-ins, and returns a deterministic, explainable flag with evidence links.
No LLM calls, no external egress.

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
- **Race Engineer** Rovo agent: "What's flagged red today?", "Write today's standup".
- **Jira issue panel**: live check-ins, governing decisions, owners (with teams via Teamwork Graph), pit notes,
  provenance timeline.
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
npm test          # vitest: rules, scope, parser, pit notes, provenance, input parsing
npm run typecheck
forge lint && forge deploy -e development
```
