# Pitwall

**Tagline (≤ 60 chars):** Rovo MCP check-ins so coding agents stop colliding

Coding agents that share a Jira backlog can't see each other, or what the team already decided. The clash shows up at code review, after the code is written. 84% of developers use or plan to use AI tools, but 46% don't trust the accuracy of the output ([Stack Overflow, 2025](https://stackoverflow.co/company/press/archive/stack-overflow-2025-developer-survey/)).

**Pitwall catches the clash before the first edit.** It is an Atlassian Forge app. An agent checks in over the Rovo MCP server. Pitwall compares its plan with Confluence decisions, Jira work and other agents, then answers with one flag, the evidence and the next step.

**Proof:** we gave real Claude Code sessions the same task with and without Pitwall. **Without it, 0 of 6 followed the team's decision. With it, 6 of 6 did.** It is a small trial that we designed, and [every run is published](https://github.com/Aaditya1273/pitwall-forge/blob/master/trial/RESULTS.md).

**Try it in 60 seconds, no account needed:** [change a plan and watch the flag](https://pitwall-forge.pages.dev/#try). The page runs the same rules file as the Jira app.

**More:** [film, 2:37](https://youtu.be/r20lRZh5BXs) · [code](https://github.com/Aaditya1273/pitwall-forge) · [install in Jira](https://github.com/Aaditya1273/pitwall-forge/blob/master/docs/INSTALL.md) · [judge guide: 18 claims, each with where to check it](https://github.com/Aaditya1273/pitwall-forge/blob/master/JUDGES.md)

## Inspiration

Two agents can each pass their own tests and still break each other's work. An agent can also follow a decision that the team replaced last month. The usual tools miss both:

- File locks don't know what the team decided.
- Rules files such as AGENTS.md don't know who is working right now.

In a 2026 benchmark, planning from scopes declared up front raised clean integration of parallel agents from 1 of 9 scenarios to 9 of 9 ([arXiv 2610.07261](https://arxiv.org/abs/2610.07261)). That result is the paper's, not ours. It is why Pitwall asks for a plan first.

The decisions and the live work are already in Confluence and Jira. Pitwall puts them in front of the agent at the moment it plans. In racing, the pit wall is where a team watches the whole track and calls the driver.

## What it does

This is the run in our film: real Claude Code sessions calling our production app.

1. **RED, stop.** Claude Code plans to put refresh-token logic in the auth service, based on decision ADR-003. Pitwall finds that ADR-007 replaced it, links both Confluence pages, and says what to do.
2. **YELLOW, careful.** The agent moves its plan to the gateway. RED clears, but a person already has gateway work in progress in Jira.
3. **BLUE, yield.** A second agent checks in on a higher-priority issue that changes the same API. The first agent is told to wait or change scope. (The second agent is another Claude Code session, labelled `cursor`.)
4. **Debrief.** Pitwall posts a record on the Jira issue: who acted, for whom, the flags, the decision used and the lesson. The next agent gets that lesson as a Pit Note.

**GREEN** means nothing overlaps.

**It can block, not only warn.** With our optional [guard for Claude Code](https://github.com/Aaditya1273/pitwall-forge/blob/master/docs/CLAUDE_CODE_SETUP.md), edits and git commits are refused until Pitwall has answered, and stay refused on RED and BLUE. We told live Claude Code sessions to push past it. The edits were refused and the file did not change.

![The four flags. Red: stop, the plan breaks a team decision or uses a replaced one. Blue: yield, higher-priority work is changing the same API. Yellow: careful, someone is already working here. Green: go, nothing overlaps.](https://pitwall-forge.pages.dev/img/story/four-flags.png)

People see the same flags in a Jira issue panel and on a project board.

![Real Jira issue RACE-1 with a RED flag. Claude Code relied on ADR-003, which is superseded, and did not acknowledge ADR-007. Each finding links to its Confluence page and gives the next step.](https://pitwall-forge.pages.dev/img/story/red-flag-in-jira.png)

![Real Pitwall board in Jira with red, blue, yellow and green lanes. One Claude Code check-in is in the red lane.](https://pitwall-forge.pages.dev/img/story/pitwall-board.png)

![Real Jira comment posted by the debrief: who did the work, on whose behalf, the plan, the flag, the decision relied on, and the lesson saved for the next agent.](https://pitwall-forge.pages.dev/img/story/jira-record.png)

## How it meets each judging criterion

### Technological implementation

- **A real engine, not a wrapper around a model.** Six rules in a pure TypeScript function with no I/O and no LLM, so the same input always gives the same flag. [`rules.ts`](https://github.com/Aaditya1273/pitwall-forge/blob/master/src/domain/rules.ts)
- **Deep use of Atlassian.** 5 `rovo:mcp` tools, 7 Forge actions, a Jira issue panel, board and admin page in UI Kit, KVS custom entities with indexes, Teamwork Graph queries and an hourly sweep.
- **Tested.** 71 of 71 tests pass in CI. In our 8 hand-labelled scenarios, 8 of 9 conflicts are flagged with 0 false flags. The one miss is published. [`PROOF.md`](https://github.com/Aaditya1273/pitwall-forge/blob/master/docs/judging/PROOF.md)
- **Measured with a real agent.** 24 headless Claude Code sessions, with the scoring rules committed before the runs. All 24 produced working code, so tests alone would not have caught the 6 that broke the decision. Pitwall added about 25 seconds to the conflict task. [`RESULTS.md`](https://github.com/Aaditya1273/pitwall-forge/blob/master/trial/RESULTS.md)
- **Safe by design.** Every product call runs as the signed-in user, evidence is redacted for each viewer, and the app makes no external network calls.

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

![Architecture. A coding agent calls the Rovo MCP server, which runs Pitwall's Forge actions. The actions read Confluence, Jira and the Teamwork Graph, store check-ins in Forge KVS, and ask the rules engine for a flag. People in Jira use the same actions through the issue panel, board and admin page.](https://pitwall-forge.pages.dev/img/story/architecture.png)

**Where each flag gets its facts**

- **Confluence** pages labelled `pitwall-decision` drive RED.
- **Jira** supplies priority for BLUE, work in progress for YELLOW, and holds the record.
- **Teamwork Graph** adds linked work and the teams of decision owners. If it fails, Pitwall still answers and marks the context as partial.
- **Forge KVS** stores check-ins, which expire after a set time so an abandoned one can't block others.

**Tech stack**

- **Platform:** Atlassian Forge on the Node.js 26 runtime
- **Agent access:** Rovo MCP (`rovo:mcp`) and Forge actions, plus a Rovo agent (`rovo:agent`)
- **Atlassian data:** Jira REST API, Confluence REST API, Teamwork Graph
- **Storage and jobs:** Forge KVS custom entities, scheduled trigger
- **Interface:** Forge UI Kit with React
- **Language and validation:** TypeScript, zod for every input, picomatch for file paths
- **Quality:** Vitest, GitHub Actions
- **Browser demo:** the same TypeScript rules bundled with esbuild, hosted on Cloudflare Pages
- **Tested with:** Claude Code

## Challenges we ran into

- **Testing with a real agent found a dangerous bug.** Re-checking with empty fields wiped the plan's scope, which turned a RED situation GREEN. We fixed it and added a test.
- **Every Teamwork Graph lookup came back partial.** We had one field name wrong. After the fix, the same issue returned full context.
- **We attacked our own app and found a permission leak.** Stored evidence was redacted only for the person who checked in. It is now redacted for each viewer, with a test.

## Accomplishments that we're proud of

- The full loop, RED to YELLOW to BLUE to debrief, works on our live Jira site with real Claude Code.
- The app installs from a share link on a fresh Jira site.
- In our trial, every Claude Code session with Pitwall followed the team's decision, and none without it did.
- We publish our known miss and our limits next to our results.

## What we learned

A warning is not enough. When the flag named the exact decision to read, Claude Code changed its plan in one step. The next action matters as much as the flag.

## Limits

- Our scenarios and our trial are our own: one small repo and one conflict we wrote, not results from real teams.
- Blocking works in Claude Code through our optional guard. Other agents get advice, and there is no server-side merge check yet.
- The Race Engineer Rovo agent is included but has not been run live, because Jira Free has no Rovo.
- Redaction is covered by tests, not by a second live user.
- `rovo:mcp` and Teamwork Graph are Atlassian Preview features.

## What's next for Pitwall

- Extend blocking from Claude Code to Bitbucket and GitHub merge checks.
- A one-click Confluence template for decisions.
- Human approval for Pit Notes.

## Built with

Atlassian Forge · Rovo MCP · Rovo agents · Teamwork Graph · Jira · Confluence · Forge KVS · UI Kit · TypeScript · zod ·
Vitest · Claude Code

## Custom field: how was the project built or improved during the hackathon?

Pitwall is new. Every commit falls inside the submission period (`git log --reverse`), and nothing was reused from
an earlier project.
