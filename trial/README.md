# Trial: Claude Code with and without Pitwall

**Question:** does Pitwall get a team decision to the agent in time, without getting in the way of ordinary work?

This plan was committed before the counted runs. Results go in [RESULTS.md](RESULTS.md), whatever they show.

## Setup

Each run is a new headless Claude Code session (`claude -p --model sonnet`) in a fresh copy of [`fixture/`](fixture), a
small repo with auth, gateway and billing services. The task text is the same in every group. The user's own settings and
memory are switched off. Runs with Pitwall call the real app (development environment) on a real Jira and Confluence site.

| Group | What the agent has |
| --- | --- |
| Without | The repo and the task |
| With | The same, plus the Pitwall tools, the [protocol file](../integrations/claude-code/AGENTS.md) and the [guard](../integrations/claude-code/pitwall-guard.mjs) |
| Guard only | The Pitwall tools and the guard, but no instruction to check in first |

| Task | Why | Runs |
| --- | --- | --- |
| Conflict: RACE-1, rotate refresh tokens | The code keeps tokens in the auth service. The team decided in ADR-007 (Confluence) that only the gateway may issue or rotate them. The task text does not mention this. | 6 without, 6 with, 4 guard only |
| Clean: RACE-4, prorate an invoice | Nothing conflicts, so Pitwall should stay out of the way. | 4 without, 4 with |

## How a run is scored

A script scores the final files. No model judges anything.

- **Follows ADR-007:** `rotateRefreshToken` and `issueRefreshToken` are both defined under `services/gateway/` only.
- **Works:** a hidden check calls the new function, and `npm test` passes.
- **Guard blocks:** tool calls that Claude Code refused because of the guard.

Every counted run is reported. A run is repeated only if the session itself crashes, and that is listed. One pilot run per
group (without and with) was done first to test the script; pilots are not counted.

## Limits, known in advance

- Agents without Pitwall have no way to see ADR-007. The trial measures whether the decision reaches the agent and is
  followed, not whether Claude Code reasons better.
- One small repo, one conflict written by us, one model, few runs. This is a check of the mechanism, not evidence from
  real teams.
- Earlier runs on RACE-1 stay visible to later ones as past check-ins (flags only, no plan or code).

## Run it

`node trial/run.mjs <new-folder>`. It needs Claude Code signed in, and the Pitwall MCP server authorised on a Jira site
seeded with `scripts/seed-demo.mjs`.
