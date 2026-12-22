# Pitwall

**Tagline (≤ 60 chars):** Rovo MCP check-ins so coding agents stop colliding

**Pitwall stops coding agents from colliding with your team's decisions, and with each other, before any code is written.** It is an Atlassian Forge app. An agent checks in over the Rovo MCP server, and Pitwall answers with one flag, the evidence behind it and the next step.

**See it in 60 seconds, no account needed:** [change a plan and watch the flag](https://pitwall-forge.pages.dev/#try). The page runs the same rules file as the Jira app.

**More:** [film, 2:37](https://youtu.be/r20lRZh5BXs) · [code](https://github.com/Aaditya1273/pitwall-forge) · [install in Jira](https://github.com/Aaditya1273/pitwall-forge/blob/master/docs/INSTALL.md) · [judge guide: 16 claims, each with where to check it](https://github.com/Aaditya1273/pitwall-forge/blob/master/JUDGES.md)

## Inspiration

Two agents can each pass their own tests and still break each other's work. An agent can also follow a decision that the team replaced last month. Today both problems show up at code review, after the code is written.

- File locks don't know what the team decided.
- Rules files such as AGENTS.md don't know who is working right now.
- In a 2026 benchmark, planning from scopes declared up front raised clean integration of parallel agents from 1 of 9 scenarios to 9 of 9 ([arXiv 2610.07261](https://arxiv.org/abs/2610.07261)). That result is the paper's, not ours. It is why Pitwall asks for a plan first.

The decisions and the live work are already in Confluence and Jira. Pitwall puts them in front of the agent at the moment it plans. In racing, the pit wall is where a team watches the whole track and calls the driver.

## What it does

This is the run in our film: real Claude Code sessions calling our production app.

1. **RED, stop.** Claude Code plans to put refresh-token logic in the auth service, based on decision ADR-003. Pitwall finds that ADR-007 replaced it, links both Confluence pages, and says what to do.
2. **YELLOW, careful.** The agent moves its plan to the gateway. RED clears, but a person already has gateway work in progress in Jira.
3. **BLUE, yield.** A second agent checks in on a higher-priority issue that changes the same API. The first agent is told to wait or change scope. (The second agent is another Claude Code session, labelled `cursor`.)
4. **Debrief.** Pitwall posts a record on the Jira issue: who acted, for whom, the flags, the decision used and the lesson. The next agent gets that lesson as a Pit Note.

**GREEN** means nothing overlaps. People see the same flags in a Jira issue panel and on a project board.

## How it meets each judging criterion

### Technological implementation

- **A real engine, not a wrapper around a model.** Six rules in a pure TypeScript function with no I/O and no LLM, so the same input always gives the same flag. [`rules.ts`](https://github.com/Aaditya1273/pitwall-forge/blob/master/src/domain/rules.ts)
- **Deep use of Atlassian.** 5 `rovo:mcp` tools, 7 Forge actions, a Jira issue panel, board and admin page in UI Kit, KVS custom entities with indexes, Teamwork Graph queries and an hourly sweep.
- **Tested.** 71 of 71 tests pass in CI. In our 8 hand-labelled scenarios, 8 of 9 conflicts are flagged with 0 false flags. The one miss is published. [`PROOF.md`](https://github.com/Aaditya1273/pitwall-forge/blob/master/docs/judging/PROOF.md)
- **Safe by design.** Every product call runs as the signed-in user, evidence is redacted for each viewer, and nothing leaves Atlassian.

### Design

- **One loop, four views.** The agent sees flags over MCP, people see the panel and board, admins see a health page, and the team sees the record on the issue.
- **Every flag explains itself.** It has a reason, a link to the evidence and a required next step.
- **No new place to work.** It lives in Jira and in the coding agent the team already uses.

### Potential impact

- **Who it is for:** software teams running several coding agents on a shared Jira backlog.
- **What changes:** a conflict costs one re-plan before the first edit, instead of a rewrite at code review.
- **Why it grows:** each debrief leaves a lesson, so the next agent starts with what the last one learned.

### Innovation

Pitwall puts three things in one answer, before the edit: what the team **decided** (Confluence), who is working **now** (Jira and other agents), and whose work has **priority** (Jira). BLUE goes further than a warning, because it tells the agent which work lands first.

### Presentation

The film uses real product footage, the demo runs the real rules in your browser, and the judge guide says where to check each claim. No Atlassian account is needed for the tests or the proof:

```
git clone https://github.com/Aaditya1273/pitwall-forge && cd pitwall-forge
npm ci && npm test && npm run prove
```

## How we built it

Pitwall is new. The first commit is dated 21 December 2026, inside the submission period. It is 100% Forge, with no remote server.

- **Confluence** pages labelled `pitwall-decision` drive RED.
- **Jira** supplies priority for BLUE, work in progress for YELLOW, and holds the record.
- **Teamwork Graph** adds linked work and the teams of decision owners. If it fails, Pitwall still answers and marks the context as partial.
- **Forge KVS** stores check-ins, which expire after a set time so an abandoned one can't block others.

## Challenges we ran into

- **Testing with a real agent found a dangerous bug.** Re-checking with empty fields wiped the plan's scope, which turned a RED situation GREEN. We fixed it and added a test.
- **Every Teamwork Graph lookup came back partial.** We had one field name wrong. After the fix, the same issue returned full context.
- **We attacked our own app and found a permission leak.** Stored evidence was redacted only for the person who checked in. It is now redacted for each viewer, with a test.

## Accomplishments that we're proud of

- The full loop, RED to YELLOW to BLUE to debrief, works on our live Jira site with real Claude Code.
- The app installs from a share link on a fresh Jira site.
- We publish our known miss and our limits next to our results.

## What we learned

A warning is not enough. When the flag named the exact decision to read, Claude Code changed its plan in one step. The next action matters as much as the flag.

## Limits

- Our scenarios are our own test cases, not results from real teams.
- Pitwall advises the agent. It does not block a commit or a merge yet.
- The Race Engineer Rovo agent is included but has not been run live, because Jira Free has no Rovo.
- Redaction is covered by tests, not by a second live user.
- `rovo:mcp` and Teamwork Graph are Atlassian Preview features.

## What's next for Pitwall

- Enforce RED at merge time with Bitbucket and GitHub checks.
- A one-click Confluence template for decisions.
- Human approval for Pit Notes.

## Built with

Atlassian Forge · Rovo MCP · Rovo agents · Teamwork Graph · Jira · Confluence · Forge KVS · UI Kit · TypeScript · zod ·
Vitest · Claude Code

## Custom field: how was the project built or improved during the hackathon?

Pitwall is new. Every commit falls inside the submission period (`git log --reverse`), and nothing was reused from
an earlier project.
